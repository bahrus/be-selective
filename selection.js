// @ts-check
/** @import {GroupState, SelectionEvent, Changes} from './types/be-selective/types' */;

/**
 * The model: no DOM in here, so it can be property tested (and one day proved) by itself.
 */

/**
 * (state, event) → state.  Returns the very same state when nothing changes.
 * @param {GroupState} state
 * @param {SelectionEvent} event
 * @returns {GroupState}
 */
export function step(state, {type, index}){
    const item = state.items[index];
    if(item === undefined || item.disabled || item.selected) return state;
    if(type === 'focus' && !state.followsFocus) return state;
    return {
        ...state,
        items: state.items.map((other, i) => ({...other, selected: i === index}))
    };
}

/**
 * state → what the DOM should say.
 * A panel shared by several items is shown if any one of them is selected.
 * @param {GroupState} state
 * @returns {Changes}
 */
export function toChanges({items, panels, focusgroup}){
    const shown = new Set(items.filter(i => i.selected).map(i => i.panel));
    return {
        items: items.map(({selected}) => focusgroup ? {selected, focusgroupstart: selected} : {selected}),
        panels: panels.map(({focusable}, i) => ({shown: shown.has(i), tabStop: shown.has(i) && !focusable}))
    };
}
