# be-selective: Requirements

## Background

[tree-mui](../../../custom-elements/tree-mui/) builds MUI-like components from HTML and CSS. Most components need no script, but a few demo pages carry the same boilerplate to move a selection around a group. be-selective packages that boilerplate as an enhancement, so a page writes one attribute instead of 30 to 60 lines.

The discussion that led here is in [tree-mui/Chats/PackagingBehavior.md](../../../custom-elements/tree-mui/Chats/PackagingBehavior.md). be-selective covers pattern 1 there: single selection in a group. Disclosure, aggregate checkboxes, sorting and pagination are out of scope.

The repo is currently a placeholder. Its package.json describes an older idea (a gatekeeper tied to WICG/webcomponents#809) that is being dropped. npm has only 0.0.0 and 0.0.0-stage, both placeholders, so a fresh start needs no migration.

## How to build it

Follow the house instructions for a new enhancement:

1. [NewEnhancementInstructions.md](../types/NewEnhancementInstructions.md): project layout, package.json, types submodule, emc.mjs, the roundabout class, imports.html, tests.
2. [ImportantEnhancementAddendum.md](../types/ImportantEnhancementAddendum.md): programmatic attachment (`enh.set` / `enh.get()`). Do it from the start.
3. The reference implementations listed there: be-clonable for architecture, do-toggle for the infer pattern.

## What it does

The enhancement goes on the **group** element: a tablist, a nav, a list, a toolbar. Within the group, exactly one item is selected at a time (or none, if the markup starts that way). Choosing an item:

1. Marks it selected and unmarks the others.
2. Shows its panel, if it has one, and hides the others.
3. Fires one `change` event from the group.

### The behavior it replaces

This is the Tabs code from [tree-mui/demo/tabs.html](../../../custom-elements/tree-mui/demo/tabs.html). be-selective must reproduce all of it. The tree-mui Tabs tests ([tests/tabs.spec.mjs](../../../custom-elements/tree-mui/tests/tabs.spec.mjs)) are the acceptance test once tree-mui adopts it.

```js
const focusable = 'a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])';
for (const tabs of document.querySelectorAll('.tm-tabs')) {
    const list = tabs.querySelector('[role=tablist]');
    const all = () => [...list.querySelectorAll('[role=tab]')];
    const panelOf = tab => document.querySelector(`[role=tabpanel][aria-labelledby="${tab.id}"]`);
    function select(tab) {
        if (tab.disabled || tab.getAttribute('aria-selected') === 'true') return;
        for (const t of all()) {
            const on = t === tab;
            t.setAttribute('aria-selected', String(on));
            t.toggleAttribute('focusgroupstart', on);
            const panel = panelOf(t);
            if (!panel) continue;
            if (on) panel.removeAttribute('hidden'); else panel.hidden = 'until-found';
            if (on && !panel.querySelector(focusable)) panel.tabIndex = 0; else panel.removeAttribute('tabindex');
        }
        tab.scrollIntoView({ block: 'nearest', inline: 'nearest', container: 'nearest' });
        tabs.dispatchEvent(new CustomEvent('change', { detail: { tab }, bubbles: true }));
    }
    list.addEventListener('click', e => { const tab = e.target.closest('[role=tab]'); if (tab) select(tab); });
    if (tabs.hasAttribute('data-selection-follows-focus')) {
        list.addEventListener('focusin', e => { if (e.target.matches('[role=tab]')) select(e.target); });
    }
    for (const tab of all()) {
        const panel = panelOf(tab);
        if (!panel) continue;
        panel.addEventListener('beforematch', () => select(tab));
        if (tab.getAttribute('aria-selected') === 'true' && !panel.querySelector(focusable)) panel.tabIndex = 0;
    }
}
```

The tabs markup it runs on:

```html
<div class=tm-tabs id=basic>
    <div role=tablist focusgroup="tablist nomemory" aria-label="basic tabs example">
        <button type=button role=tab id=basic-tab-0 aria-selected=true focusgroupstart>Item One</button>
        <button type=button role=tab id=basic-tab-1 aria-selected=false>Item Two</button>
        <button type=button role=tab id=basic-tab-2 aria-selected=false>Item Three</button>
    </div>
</div>
<div class=tm-tab-panel role=tabpanel aria-labelledby=basic-tab-0>Item One</div>
<div class=tm-tab-panel role=tabpanel aria-labelledby=basic-tab-1 hidden=until-found>Item Two</div>
<div class=tm-tab-panel role=tabpanel aria-labelledby=basic-tab-2 hidden=until-found>Item Three</div>
```

With be-selective, the expected markup is the same with one attribute on the tablist, and no script:

```html
<div role=tablist focusgroup="tablist nomemory" aria-label="basic tabs example" be-selective>
```

### Requirements

| # | Requirement | Notes |
|---|---|---|
| R1 | **Items.** Find the items when an event happens, not once at start, so items added or removed later work | By default, infer them from the group's role (R3). Allow a CSS selector to override |
| R2 | **Triggers.** A click on an item (or inside one, via `closest`) chooses it. Enter and Space come free, because the items are buttons or links | Listen on the group (one listener), not on each item |
| R3 | **Which state to move.** Infer it from the roles. Allow an override | `tablist` with `tab` items: aria-selected="true"/"false". `listbox` with `option`: aria-selected. Items carrying aria-current: aria-current="page" on the chosen item, removed from the others. Items carrying aria-pressed: aria-pressed="true"/"false" |
| R4 | **A property too.** Optionally set a boolean property or attribute on each item as well as the ARIA state | tree-mui's `<tm-list-item-button>` has a `selected` property alongside aria-current. See the List case below |
| R5 | **Disabled items** can't be chosen: the `disabled` property, or aria-disabled="true" | |
| R6 | **No-op on the selected item.** Choosing the item that is already selected changes nothing and fires no event | |
| R7 | **Panels.** An item's panel is the element named by the item's `aria-controls`, or else a `[role=tabpanel][aria-labelledby=<item id>]` in the same root node. The chosen panel loses `hidden`. The others get `hidden=until-found` | Search `getRootNode()`, not `document`, so it works inside shadow roots |
| R8 | **Find in page.** A hidden panel's `beforematch` event chooses its item | This is why panels use `until-found` |
| R9 | **Panel tab stop.** The shown panel gets tabindex=0 when it has nothing focusable inside. The others lose tabindex | The ARIA tabs pattern. Also apply it once at start to the panel that is already shown |
| R10 | **focusgroup.** If the group has a `focusgroup` attribute, move `focusgroupstart` to the chosen item | Where the focus lands when the user tabs back into the group (with `nomemory`) |
| R11 | **Selection follows focus** (option). When on, focus moving to an item (`focusin`) chooses it | MUI's `selectionFollowsFocus`. Off by default |
| R12 | **Scroll into view.** Scroll the chosen item into view within its scroller only: `scrollIntoView({block:'nearest', inline:'nearest', container:'nearest'})` | On by default for tabs. An option to turn it off |
| R13 | **The event.** Fire `change` on the group: a bubbling `CustomEvent` with `detail: {item}` | The current tabs code fires from the `.tm-tabs` wrapper with `detail.tab`. Firing from the tablist still bubbles to the wrapper. The `detail` key needs a decision (see Open questions) |
| R14 | **Programmatic choice.** A way to choose an item from code, going through the same path (R5 to R13), so page code doesn't duplicate the logic | E.g. `el.enh.get(...).select(item)`, or setting a `selected` value (id or index). Follow the addendum's conventions |
| R15 | **Groups that span containers.** The group element can be an ancestor of several lists | tree-mui's List demo has one selection across two `<nav>` lists. Putting be-selective on their common parent must work |

### Don'ts

1. **Don't add roles or ARIA the author didn't declare.** Move states the markup already has. If the roles are missing and there is no override, do nothing (log a console warning at most). A11y rule in tree-mui: first do no harm.
2. **Don't change the initial state at start**, apart from R9's panel tab stop. The page must be correct before the script loads. If nothing is selected, leave it that way (MUI allows `value={false}`).
3. **Don't handle arrow keys.** The browser's `focusgroup` does that (Chrome 150+). Polyfilling focusgroup is a separate question.
4. **Don't style anything.** The CSS (the tabs indicator, the selected list item) keys off the ARIA states.

## Test cases for this repo

Build test pages in this repo with plain markup (no tree-mui elements needed), and cover:

1. **Tabs:** a tablist with three tabs and panels linked by aria-labelledby; a second one linked by aria-controls; a disabled tab; selection follows focus; `beforematch` on a hidden panel; the panel tab stop with and without a focusable child; `focusgroupstart` moving; the change event's detail; and no event when choosing the selected tab.
2. **Nav list:** links with aria-current="page", across two `<nav>`s under one parent (R15).
3. **Toggle group:** buttons with aria-pressed, exclusive.
4. **Dynamic items:** a tab added after start can be chosen.
5. **Shadow DOM:** a tablist and its panels inside a shadow root.
6. **Programmatic choice:** R14.
7. **Accessibility tree:** read Chrome's real tree through CDP (`Accessibility.getFullAXTree`) for the tablist case. Playwright's role engine doesn't know focusgroup, so it can mislead. tree-mui's tabs.spec.mjs has a working example.

### Invariants for property-based tests

These hold after any sequence of clicks, focus moves, `beforematch` events and programmatic choices. They are the spec a property-based test (fast-check, for example) should check after each step, and the model a later Lean proof would cover.

| Invariant | |
|---|---|
| I1 | At most one item is selected. Exactly one if one was selected at start |
| I2 | A disabled item never becomes selected |
| I3 | The selected item's panel (if any) has no `hidden` attribute. Every other item's panel has `hidden=until-found` |
| I4 | Only the selected item has `focusgroupstart` (when the group has focusgroup) |
| I5 | Only the shown panel can have tabindex=0, and only when it has nothing focusable |
| I6 | `change` fires exactly once per actual change of selection, and never otherwise |

Keep the state step pure, in its own module: `(state, event) → state`, plus `state → attribute changes`. The DOM code then just applies the changes. That keeps the property tests simple and leaves the door open to the Lean experiment.

## The List case (tree-mui)

From [tree-mui/demo/list.html](../../../custom-elements/tree-mui/demo/list.html), a second shape be-selective must handle (R4, R15):

```html
<div class=box>
    <tm-list id=selected-list role=navigation aria-label="Selected list item">
        <tm-list-item-button selected aria-current=page id=sel-inbox>…</tm-list-item-button>
        <tm-list-item-button id=sel-drafts>…</tm-list-item-button>
    </tm-list>
    <hr class=divider>
    <tm-list id=selected-list-2 role=navigation aria-label="More folders">
        <tm-list-item-button id=sel-trash>…</tm-list-item-button>
        <tm-list-item-button id=sel-spam>…</tm-list-item-button>
    </tm-list>
</div>
```

The page code it replaces sets `selected` on the chosen item, sets aria-current=page on it, and clears both on the rest. Only the first item carries aria-current at start, so the items can't be inferred from aria-current alone: this case needs the item selector override (R1) and the property option (R4).

## Not in scope

1. **Native radios.** tree-mui's Bottom Navigation uses a radio group, which the browser already makes single-select. Don't use be-selective there.
2. **Multiple selection.** Possibly later (ToggleButtonGroup without `exclusive`, listbox `aria-multiselectable`). Keep the design open to it, but don't build it now.
3. **Adopting it in tree-mui.** That's a follow-up in the tree-mui repo: swap the Tabs and List scripts for the attribute, then run the existing tests unchanged.

## Open questions

1. **Attribute shape.** Separate attributes (`be-selective-items`, `be-selective-state`, `be-selective-follows-focus`, …) through withAttrs, or one JSON or DSL value on `be-selective`? Separate attributes are the simpler start.
2. **Emoji shorthand.** Is there one, and which emoji?
3. **The event detail key.** `detail.item` (generic) or `detail.tab` (what tree-mui's test reads now)? If `item`, the tree-mui test changes by one word when it adopts be-selective.
4. **Where the follows-focus option lives.** tree-mui currently puts `data-selection-follows-focus` on the `.tm-tabs` wrapper. With be-selective it becomes an option on the tablist itself.
5. **Programmatic API shape (R14):** a method, or a settable value (id or index)?

## Bruce's Response

> 1. **Attribute shape.**

Let's start with separate attributes

> 2. **Emoji shorthand.** Is there one, and which emoji?

What do you think of 🤏?  Do you have a better suggestion?

> 3. **The event detail key.** `detail.item` (generic) or `detail.tab` (what tree-mui's test reads now)? If `item`, the tree-mui test changes by one word when it adopts be-selective.

First, I prefer that an event class be defined that extends Event, with a typescript definition, like what is done [here](../../../mount-observer/Events.ts)

I don't think we should worry about tree-mui needing to adjust.  We should design the event api so it makes the most sense and is clearest, and cater specifically to tree-mui.

> 4. **Where the follows-focus option lives.** tree-mui currently puts `data-selection-follows-focus` on the `.tm-tabs` wrapper. With be-selective it becomes an option on the tablist itself.

Sounds good, I guess.

5. **Programmatic API shape (R14):** a method, or a settable value (id or index)?

I prefer a settable value.

Please either respond with further needed clarifications or your implementation notes below.


## Claude's Implementation Notes I

No clarifications were blocking, so be-selective is built, with tests, a demo and a README.

### Your answers, and what I did with them

| Question | Outcome |
|---|---|
| Attribute shape | Separate attributes: `be-selective-items`, `-state`, `-item-prop`, `-follows-focus`, `-no-scroll` |
| Emoji | 🤏, and I'd keep it. It reads as picking one thing out, and none of the sibling repos uses it. The rival was 🔘, but that looks like a native radio button, which is out of scope, and it would be wrong if multiple selection comes later |
| Event | `ItemChangeEvent extends Event`, in [Events.js](../Events.js), with `item` and `previousItem`. It is still named `change` and it bubbles. Its interface is `IItemChangeEvent` in the types repo. It's JavaScript with JSDoc rather than a .ts file, because the enhancement repos have no compile step |
| Follows focus | An option on the group |
| Programmatic API | A settable `selectedItem`: an element, a WeakRef, an id (string) or an index (number) |

You wrote "and cater specifically to tree-mui". I read that as "and **not** cater", given the sentence before it. So there is no `detail.tab`.

### Decisions the requirements left open

1. **`selectedItem` is read from the DOM** and takes effect at once. It isn't a roundabout property, because those react asynchronously and drop all but the last of several quick changes, which would break I6.
2. **Setting `selectedItem` to null does nothing.** I1 says a selection, once made, stays.
3. **A panel shared by several items** stays shown while any one of them is selected.
4. **Ctrl, Shift or Cmd + click on a link** is ignored, because the link opens elsewhere.
5. **aria-current keeps the value the markup uses** (`step`, say), and falls back to `page`.
6. **Scrolling into view is for tablists only.** There is no option to turn it on for other groups.
7. **`beforematch` has one listener, on the root node,** so panels added later work too.

### Testing

| What | Result |
|---|---|
| This repo's tests: all seven test cases, the three programmatic patterns, garbage collection | 24 of 24 pass |
| I1 to I6, property-based: 1,000 runs of the pure model ([selection.js](../selection.js)), 300 of the real thing in Chrome | Pass (included in the 24) |
| tree-mui's tabs.spec.mjs and list.spec.mjs, with be-selective in place of the page scripts | 34 of 34 pass |

The last one was a trial through a temporary server that rewrote the two pages on the way out, and copied `e.item` to `e.detail.tab`. The tree-mui repo is untouched.

### Things to know

1. **roundabout-lib keeps the first instance of each class alive.** The accessors it defines on the class prototype hold on to the first instance, and so its element. In a trial with no be-selective code, the first was never collected (10 of 10) and the second always was (10 of 10). It's one element per enhancement class, not a growing leak. The fix belongs in `convertPropertyToGetterSetter` in roundabout-lib's PropagatorSetup.
2. **Hidden panels are still in Chrome's accessibility tree,** as named but empty tabpanels. That comes from `hidden=until-found`, not from be-selective, and tree-mui's Tabs do it today. I haven't checked what screen readers make of them.
3. **A disabled item whose panel is `hidden=until-found`** can still be revealed by find in page. The item isn't chosen, so two panels end up showing. Use plain `hidden` for that panel at the start, though the next change of selection sets it to `until-found`, as R7 says.
4. **Attach it once the group is in the document,** when doing it from code. Otherwise it can't find the panels until the first click or focus.

### Your call

1. **Enter and Space in a listbox.** R2 says they come free because the items are buttons or links, but `<li role=option>` is neither, so only a click works there (or follows-focus). I left it out and said so in the README. Shall I add a key handler for `role=option` items?
2. **Clicking a pressed toggle button** does nothing (R6). MUI's exclusive ToggleButtonGroup clears the selection instead. Do you want an option for that later?
3. **The types are in the submodule** (types/be-selective/types.d.ts), so they need their own commit in the types repo, before this one.

## Bruce's Response II

Please add support for item 1 above (enter and space) and add your implementation notes below.


## Claude's Implementation Notes II

Enter and Space now choose the focused `role=option` item, in [be-selective.js](../be-selective.js) (`#pressOption`).

### How it works

1. **The key becomes a click.** be-selective calls `click()` on the option, so the choice takes the same path as before (R5 to R13), and any click handler the page has on the option runs too, as it would for a button.
2. **Space no longer scrolls the page** when an option has the focus. That includes a disabled option, which still can't be chosen.
3. **Holding the key down** clicks once.

### When it stays out of the way

| Case | Why |
|---|---|
| The option is a button, a link or a form field | The browser handles its keys already |
| The focus is on something inside the option, such as a text field | The key belongs to that field |
| Ctrl, Alt, Shift or Cmd is held | Those are shortcuts |
| The page's own handler called `preventDefault()` | The page has the last word |
| The item isn't a `role=option` | Tabs and toggle buttons should be buttons, and nav items links |

### Not covered

A listbox that keeps the focus itself and points to the current option with `aria-activedescendant`. The options have to take the focus, as they do with `focusgroup`. The README says so.

### Testing

Three new tests use real key presses: both keys choosing, Space not scrolling, and the cases in the table above except the last. All 27 tests in this repo pass, and so do the 34 tree-mui Tabs and List tests, run the same way as last time. One list test ("text: secondary in body2…") failed once while both suites were running at the same time. It then passed alone and in 12 repeats. It checks text styles in a list that doesn't use be-selective, and reads them without waiting, so I take it to be a timing flake in that test.

Item 2 of "Your call", clearing a toggle group by clicking its pressed button, is unchanged: that click still does nothing.
