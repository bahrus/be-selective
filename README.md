# be-selective

One item of a group is selected, as in tabs, a nav list, a listbox or a row of toggle buttons.  be-selective moves that selection when the user chooses another item, so the page doesn't need a script for it.

(It has nothing to do with the `<select>` element.  And for radio buttons, the browser already does this.)

```html
<div role=tablist focusgroup="tablist nomemory" aria-label="Basic tabs" be-selective>
    <button type=button role=tab id=tab-0 aria-selected=true focusgroupstart>Item One</button>
    <button type=button role=tab id=tab-1 aria-selected=false>Item Two</button>
</div>
<div role=tabpanel aria-labelledby=tab-0>Item One</div>
<div role=tabpanel aria-labelledby=tab-1 hidden=until-found>Item Two</div>
```

Choosing an item:

1. Moves the ARIA state the markup already uses.
2. Shows the item's panel, if it has one, and hides the others with `hidden=until-found`, so find in page still searches them.  A match chooses that panel's item.
3. Gives the shown panel a tab stop, if nothing in it takes focus.
4. Moves `focusgroupstart`, if the group has a `focusgroup` attribute.
5. Scrolls the chosen tab into view (tablists only).
6. Fires one `change` event from the group.

An item's panel is the element its `aria-controls` names, or else the `role=tabpanel` whose `aria-labelledby` is the item's id.

be-selective never adds a role or a state you haven't declared, and it doesn't fix up the initial markup:  the page should be right before the script loads.  Disabled items (`disabled` or `aria-disabled=true`) can't be chosen.  Arrow keys are left to the browser's `focusgroup`.

Enter and Space choose the focused item.  The browser does that for buttons (and, with Enter, for links), and be-selective does it for `role=option` items that are neither (`<li role=option>`), by clicking them.  The options have to take the focus themselves:  a listbox that keeps the focus and uses `aria-activedescendant` isn't covered.

## What it infers

| Markup | Items | State |
|---|---|---|
| `role=tablist` | `[role=tab]` | `aria-selected` |
| `role=listbox` | `[role=option]` | `aria-selected` |
| Something in the group has `aria-selected` | `[aria-selected]` | `aria-selected` |
| Something in the group has `aria-pressed` | `[aria-pressed]` | `aria-pressed` |
| A link in the group has `aria-current` | `a[href]` | `aria-current`, with the value the markup uses, or else `page` |

The group can be an ancestor of several lists, which then share one selection:

```html
<div be-selective>
    <nav aria-label=Mail><a href="/inbox" aria-current=page>Inbox</a> <a href="/drafts">Drafts</a></nav>
    <nav aria-label=More><a href="/trash">Trash</a> <a href="/spam">Spam</a></nav>
</div>
```

## Options

| Attribute | Property | |
|---|---|---|
| `be-selective-items` | `itemSelector` | CSS selector for the items |
| `be-selective-state` | `state` | `aria-selected`, `aria-current` or `aria-pressed`.  Needed if `aria-current` is the state and nothing is current at first |
| `be-selective-item-prop` | `itemProp` | A boolean property to set on each item as well.  If the item has no such property, the attribute is toggled |
| `be-selective-follows-focus` | `followsFocus` | Focus moving to an item chooses it |
| `be-selective-no-scroll` | `noScroll` | Don't scroll the chosen tab into view |
| | `selectedItem` | The selected item.  Set it to choose one from code |

`be-selective-follows-focus` and `be-selective-no-scroll` are boolean attributes:  being there is what counts, whatever the value.

```html
<div be-selective be-selective-items=my-list-item be-selective-item-prop=selected>...</div>
```

There's an emoji shorthand, 🤏, in `be-selective/🤏.json`: `<div role=tablist 🤏 🤏-follows-focus>`.

## The change event

```JS
import {ItemChangeEvent} from 'be-selective/Events.js';

tablist.addEventListener('change', e => {
    if(!(e instanceof ItemChangeEvent)) return; // a form field's own change event
    console.log(e.item, e.previousItem);
});
```

`previousItem` is `null` if nothing was selected before.  The event bubbles.  It fires for a choice made from code as well, but not when the item was already selected.

## Programmatic attachment (no attribute)

The attribute suits server-rendered HTML, where the markup alone says what happens.  If a framework (Lit, React, Vue, Svelte...) creates your elements, you already hold a reference to each one, and attaching from code is the better fit:

1. **A less clunky API.** Instead of `be-selective-item-prop=selected`, set `itemProp = 'selected'`.  And `selectedItem`, which has no attribute, takes the element itself.
2. **No attributes to serialize and parse.**
3. **No DOM monitoring.** The attribute relies on be-hive and mount-observer to watch for it.  `def.js` only registers the config, and doesn't load either.

It's the same enhancement, with the same inference, and you can mix the two in one app.

```JS
import {defBeSelective} from 'be-selective/def.js';
const emc = await defBeSelective(document.body); // or a shadow root's host, for a scoped registry
```

### Declarative -- via `enh.set`

```JS
// equivalent to <div role=tablist be-selective be-selective-follows-focus>
tablist.enh.set.beSelective.followsFocus = true;
tablist.enh.beSelective.selectedItem = secondTab;
```

Only the first property needs `.set`.  `.set` works before or after `defBeSelective` is called.

### Imperative -- via `enh.get()`

```JS
Object.assign(tablist.enh.get(emc), {followsFocus: true, selectedItem: 1});
```

### Choosing an item from code

`selectedItem` accepts the element, a `WeakRef` to it, its id (a string), or its index (a number).  Reading it always gives the element that's selected now, or `null`.  A value that names no item, or a disabled one, changes nothing.  So does `null`:  be-selective moves a selection, it doesn't clear it.

Attach the enhancement once the group is in the document, so that it can find the panels.

See [demo/Programmatic](demo/Programmatic/) for runnable examples.

## Viewing Locally

Any web server that serves static files with server-side includes will do but...

1. Install git
2. Fork/clone this repo
3. Install node.js
4. Open command window to folder where you cloned this repo
5. > git submodule add https://github.com/bahrus/types.git types
6. > git submodule update --init --recursive
7. > npm install
8. > npm run serve
9. Open http://localhost:8000/demo/ in a modern browser

## Running Tests

```
> npm run test
```

