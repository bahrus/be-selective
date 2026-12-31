//@ts-check

/** @import {EMC} from './types/mount-observer/types' */;
/** @import {AllProps, Actions} from './types/be-selective/types' */
/** @import {RAConfig} from './types/roundabout/types' */

/**
 * @type {EMC<any, AllProps, Element, RAConfig<AllProps, Actions> >}
 */
export const emc = {
    enhConfig: {
        enhKey: 'beSelective',
        spawn: 'be-selective/be-selective.js',
        withAttrs: {
            base: 'be-selective',
            itemSelector: '${base}-items',
            state: '${base}-state',
            itemProp: '${base}-item-prop',
            followsFocus: '${base}-follows-focus',
            _followsFocus: { instanceOf: 'Boolean' },
            noScroll: '${base}-no-scroll',
            _noScroll: { instanceOf: 'Boolean' }
        }
    },
    customData: {
        weakRef: {
            properties: ['enhancedElement']
        },
        // resolved: lets callers listen for 'resolved' on the instance's propagator.
        // The options: no action references them, so they must be monitored explicitly,
        // or a value set right after enh.get() is overwritten by the (absent) attribute's.
        propagate: ['resolved', 'itemSelector', 'state', 'itemProp', 'followsFocus', 'noScroll'],
        actions: {
            // The options aren't listed:  they're read when an event happens,
            // so changing one later needs no re-hydration.
            hydrate: {
                ifKeyIn: ['initialized'],
                ifAllOf: ['enhancedElement', 'initialized']
            }
        }
    }
};

export function render(){
    return JSON.stringify(emc, null, 4);
}

console.log(render());
