// @ts-check
/** @import {IItemChangeEvent} from './types/be-selective/types' */;

export const changeEventName = 'change';

/**
 * Fired from the group, once per actual change of selection.
 * It bubbles, like the browser's own change event.  Where the two can mix
 * (a form field inside the group), `instanceof ItemChangeEvent` tells them apart.
 * @implements {IItemChangeEvent}
 */
export class ItemChangeEvent extends Event {
    static eventName = changeEventName;

    /**
     * @param {Element} item - the item now selected
     * @param {Element | null} previousItem - the item selected before, if there was one
     */
    constructor(item, previousItem){
        super(ItemChangeEvent.eventName, {bubbles: true});
        this.item = item;
        this.previousItem = previousItem;
    }
}
