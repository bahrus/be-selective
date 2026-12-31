// @ts-check
/** @import {Actions, PAP, AllProps, AP, GroupState, ItemRef, SelectionEvent, SelectionState} from './types/be-selective/types' */;
/** @import {RoundaboutOptions} from './types/roundabout/types' */;
/** @import {ElementEnhancementGateway, SpawnContext} from './types/assign-gingerly/types' */;
/** @import {EMC} from './types/mount-observer/types' */;
/** @import {RAConfig} from './types/roundabout/types' */;
import {step, toChanges} from './selection.js';
import {ItemChangeEvent} from './Events.js';

const focusable = 'a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])';

/** Left to the browser, which has its own handling of Enter and Space for these. */
const clickedByKeys = 'a[href], button, input, select, textarea, summary';

/** @type {SelectionState[]} */
const states = ['aria-selected', 'aria-pressed', 'aria-current'];

/** Where the items are, when only the state is known. */
const itemsByState = {
    'aria-selected': '[aria-selected]',
    'aria-pressed': '[aria-pressed]',
    // the items that aren't current don't carry the attribute, so go by the links
    'aria-current': 'a[href]'
};

/** Roles that settle both the items and the state. */
const itemsByRole = /** @type {{[role: string]: string}} */ ({
    tablist: '[role=tab]',
    listbox: '[role=option]'
});

/**
 * What the group looks like in the DOM right now.
 * @typedef {{state: SelectionState, items: Element[], panels: Element[], model: GroupState}} Snapshot
 */

/**
 * @implements {Actions}
 */
class BeSelective {

    /**
     * @this {AllProps & Actions}
     * @param {Element & ElementEnhancementGateway} enhancedElement
     * @param {SpawnContext} ctx
     * @param {PAP} initVals
     */
    constructor(enhancedElement, ctx, initVals){
        this.init(this, enhancedElement, ctx, initVals);
    }

    /**
     * @param {AllProps} self
     * @param {Element & ElementEnhancementGateway} enhancedElement
     * @param {SpawnContext} ctx
     * @param {PAP} [initVals]
     */
    async init(self, enhancedElement, ctx, initVals){
        // ctx.emc is only populated when spawned via an attribute (be-hive / mount-observer).
        // Programmatic attachment (enh.get / enh.set) only passes ctx.config -- see def.js.
        const {customData} = /** @type {EMC<any, AllProps, Element, RAConfig<AllProps, Actions>>} */ (ctx.emc || ctx.config);
        // selectedItem is this class's own accessor, not one of roundabout's properties
        const {selectedItem, ...rest} = initVals ?? {};
        if(selectedItem !== undefined) self.selectedItem = selectedItem;
        /**
         * @type {RoundaboutOptions}
         */
        const raOptions = {
            ...customData,
            vm: self,
            initialPropVals: {
                enhancedElement,
                ...customData?.defaultPropVals,
                ...rest
            }
        };
        await (await import('roundabout-lib/roundabout.js')).roundabout(raOptions);
        self.initialized = true;
    }

    #ready = false;

    /**
     * A selectedItem set before the enhancement was ready.
     * @type {WeakRef<Element> | string | number | undefined}
     */
    #pending;

    /**
     * The state last found, for when the selected item has been removed and
     * nothing is left to infer it from.
     * @type {SelectionState | undefined}
     */
    #state;

    /** The aria-current token to use:  whichever one the markup uses, else page. */
    #token = 'page';

    #warned = false;

    /** @type {WeakRef<Node> | undefined} */
    #root;

    /** @type {AbortController | undefined} */
    #rootListener;

    /**
     * Read from the DOM, so it can't disagree with the page.  Deliberately not
     * one of roundabout's properties:  those react asynchronously, and drop all
     * but the last of several quick changes.
     * @returns {Element | null}
     */
    get selectedItem(){
        if(!this.#ready) return null;
        const snapshot = this.#read();
        return snapshot?.items[snapshot.model.items.findIndex(i => i.selected)] ?? null;
    }

    /** @param {ItemRef | null | undefined} value */
    set selectedItem(value){
        if(value === undefined || value === null) return;
        if(!this.#ready){
            this.#pending = value instanceof Element ? new WeakRef(value) : value;
            return;
        }
        this.#choose('set', items => {
            if(typeof value === 'number') return value;
            if(typeof value === 'string') return items.findIndex(i => i.id === value);
            const item = value instanceof WeakRef ? value.deref() : value;
            return item === undefined ? -1 : items.indexOf(item);
        });
    }

    /**
     * @param {AP} self
     */
    hydrate(self){
        const {enhancedElement} = self;
        enhancedElement.addEventListener('click', e => {
            // these open the link somewhere else; this page's selection stays
            const {ctrlKey, metaKey, shiftKey, target} = /** @type {MouseEvent} */ (e);
            if((ctrlKey || metaKey || shiftKey) && /** @type {Element} */ (target).closest('a[href]')) return;
            this.#choose('click', items => indexAt(items, target));
        });
        enhancedElement.addEventListener('focusin', e => {
            this.#choose('focus', items => indexAt(items, e.target));
        });
        enhancedElement.addEventListener('keydown', e => this.#pressOption(/** @type {KeyboardEvent} */ (e)));
        this.#ready = true;
        this.#listenForMatches(enhancedElement);
        const snapshot = this.#read();
        if(snapshot !== undefined){
            // the one change made at start:  the shown panel's tab stop
            const {panels, model} = snapshot;
            toChanges(model).panels.forEach(({tabStop}, i) => {
                if(tabStop) panels[i].setAttribute('tabindex', '0');
            });
        }
        const pending = this.#pending;
        this.#pending = undefined;
        if(pending !== undefined) self.selectedItem = pending;
        return /** @type {PAP} */ ({resolved: true});
    }

    /**
     * Enter and Space on a listbox's option.  The browser clicks a button
     * for these keys, but not an <li role=option>, so do the same for it.
     * @param {KeyboardEvent} e
     */
    #pressOption(e){
        const {key, defaultPrevented, ctrlKey, metaKey, altKey, shiftKey, isComposing, repeat} = e;
        if((key !== 'Enter' && key !== ' ') || defaultPrevented || isComposing) return;
        if(ctrlKey || metaKey || altKey || shiftKey) return;
        // only when the focus is on the option itself, not on something inside it (or in its shadow root)
        const option = e.composedPath()[0];
        if(!(option instanceof HTMLElement) || option.getAttribute('role') !== 'option') return;
        if(option.matches(clickedByKeys) || !this.#read()?.items.includes(option)) return;
        e.preventDefault(); // Space would scroll the page
        if(!repeat) option.click();
    }

    /**
     * Find in page is about to reveal a hidden panel:  choose its item.
     * One capturing listener on the root, so panels added later are covered.
     * The root outlives the group, so it mustn't keep the group alive.
     * @param {Element} group
     */
    #listenForMatches(group){
        const root = group.getRootNode();
        if(this.#root?.deref() === root) return;
        this.#rootListener?.abort();
        const ac = this.#rootListener = new AbortController();
        this.#root = new WeakRef(root);
        const weakThis = new WeakRef(this);
        const weakGroup = new WeakRef(group);
        root.addEventListener('beforematch', e => {
            const group = weakGroup.deref();
            if(group === undefined) return ac.abort();
            if(group.getRootNode() !== root) return;
            const self = weakThis.deref();
            if(self !== undefined) self.#choose('beforematch', (items, panelOf) => items.findIndex(i => panelOf(i) === e.target));
        }, {capture: true, signal: ac.signal});
    }

    /**
     * The one path every choice takes.
     * @param {SelectionEvent['type']} type
     * @param {(items: Element[], panelOf: (item: Element) => Element | null) => number} find
     */
    #choose(type, find){
        const self = /** @type {AP} */ (/** @type {unknown} */ (this));
        const {enhancedElement: group, itemProp, noScroll} = self;
        this.#listenForMatches(group); // the group may have moved since
        const snapshot = this.#read();
        if(snapshot === undefined) return;
        const {state, items, panels, model} = snapshot;
        const index = find(items, item => findPanel(item, group));
        const next = step(model, {type, index});
        if(next === model) return;
        const changes = toChanges(next);
        items.forEach((item, i) => {
            const {selected, focusgroupstart} = changes.items[i];
            if(state !== 'aria-current') item.setAttribute(state, String(selected));
            else if(selected) item.setAttribute(state, this.#token);
            else item.removeAttribute(state);
            if(itemProp){
                // no such property (or a custom element not upgraded yet):  the attribute
                if(itemProp in item) /** @type {any} */ (item)[itemProp] = selected;
                else item.toggleAttribute(itemProp, selected);
            }
            if(focusgroupstart !== undefined) item.toggleAttribute('focusgroupstart', focusgroupstart);
        });
        panels.forEach((panel, i) => {
            const {shown, tabStop} = changes.panels[i];
            if(shown) panel.removeAttribute('hidden');
            else panel.setAttribute('hidden', 'until-found');
            if(tabStop) panel.setAttribute('tabindex', '0');
            else panel.removeAttribute('tabindex');
        });
        const item = items[index];
        if(!noScroll && group.getAttribute('role') === 'tablist'){
            // `container` keeps it from scrolling the page as well
            item.scrollIntoView(/** @type {ScrollIntoViewOptions} */ ({block: 'nearest', inline: 'nearest', container: 'nearest'}));
        }
        const previousItem = items[model.items.findIndex(i => i.selected)] ?? null;
        group.dispatchEvent(new ItemChangeEvent(item, previousItem));
    }

    /**
     * @returns {Snapshot | undefined} undefined if there's no telling what to select
     */
    #read(){
        const {enhancedElement: group, itemSelector, state: stateOption, followsFocus} = /** @type {AP} */ (/** @type {unknown} */ (this));
        const role = group.getAttribute('role') ?? '';
        const roleSelector = itemsByRole[role];
        /** @type {Element[] | undefined} */
        let items = itemSelector ? [...group.querySelectorAll(itemSelector)] : undefined;
        /** @type {SelectionState | undefined} */
        let state = stateOption ?? (roleSelector ? 'aria-selected' : undefined);
        state ??= items
            ? states.find(s => items?.some(i => i.hasAttribute(s)))
            : states.find(s => group.querySelector(s === 'aria-current' ? 'a[href][aria-current]' : `[${s}]`));
        state ??= this.#state;
        if(state === undefined || !states.includes(state)){
            if(!this.#warned) console.warn('be-selective: can\'t tell which items or state to use. Declare the roles / ARIA states, or set be-selective-items and be-selective-state.', group);
            this.#warned = true;
            return undefined;
        }
        this.#state = state;
        if(items === undefined){
            items = [...group.querySelectorAll(roleSelector ?? itemsByState[state])];
            // leave the items of a group nested in this one alone
            if(roleSelector) items = items.filter(i => i.parentElement?.closest(`[role=${role}]`) === group);
        }
        /** @type {Element[]} */
        const panels = [];
        const itemStates = items.map(item => {
            const value = item.getAttribute(state);
            const selected = state === 'aria-current' ? !!value && value !== 'false' : value === 'true';
            if(selected && state === 'aria-current') this.#token = /** @type {string} */ (value);
            const panelEl = findPanel(item, group);
            /** @type {number | undefined} */
            let panel;
            if(panelEl !== null){
                panel = panels.indexOf(panelEl);
                if(panel === -1) panel = panels.push(panelEl) - 1;
            }
            return {selected, disabled: isDisabled(item), panel};
        });
        return {
            state, items, panels,
            model: {
                items: itemStates,
                panels: panels.map(p => ({focusable: p.querySelector(focusable) !== null})),
                focusgroup: group.hasAttribute('focusgroup'),
                followsFocus: !!followsFocus
            }
        };
    }
}

/**
 * The innermost item the event happened in.
 * @param {Element[]} items
 * @param {EventTarget | null} target
 */
function indexAt(items, target){
    for(let el = /** @type {Element | null} */ (target); el; el = el.parentElement){
        const index = items.indexOf(el);
        if(index !== -1) return index;
    }
    return -1;
}

/** @param {Element} item */
function isDisabled(item){
    return /** @type {any} */ (item).disabled === true
        || item.matches(':disabled')
        || item.getAttribute('aria-disabled') === 'true';
}

/**
 * @param {Element} item
 * @param {Element} group
 * @returns {Element | null}
 */
function findPanel(item, group){
    const root = /** @type {ParentNode} */ (/** @type {unknown} */ (group.getRootNode()));
    const controls = item.getAttribute('aria-controls')?.trim().split(/\s+/)[0];
    return (controls ? root.querySelector(`#${CSS.escape(controls)}`) : null)
        ?? (item.id ? root.querySelector(`[role=tabpanel][aria-labelledby="${CSS.escape(item.id)}"]`) : null);
}

export {BeSelective};
