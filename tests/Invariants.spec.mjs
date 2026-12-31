import { test, expect } from '@playwright/test';
import * as fc from 'fast-check';
import { step, toChanges } from '../selection.js';

/** The invariants I1 to I6 in Chats/Requirements.md. */

const events = fc.array(fc.record({
    type: fc.constantFrom('click', 'focus', 'beforematch', 'set'),
    index: fc.nat(7),
}), { maxLength: 15 });

test('the model alone', () => {
    const group = fc.array(fc.record({ disabled: fc.boolean(), panel: fc.option(fc.nat(3), { nil: undefined }) }), { maxLength: 6 })
        .chain(items => fc.record({
            items: fc.constant(items),
            start: fc.integer({ min: -1, max: items.length - 1 }),
            panels: fc.array(fc.record({ focusable: fc.boolean() }), { minLength: 4, maxLength: 4 }),
            focusgroup: fc.boolean(),
            followsFocus: fc.boolean(),
        }));
    fc.assert(fc.property(group, events, ({ items, start, ...rest }, evts) => {
        let state = { ...rest, items: items.map((item, i) => ({ ...item, selected: i === start })) };
        const selected = s => s.items.flatMap((item, i) => item.selected ? [i] : []);
        // plain checks:  Playwright's expect is far too slow for a loop this tight
        const check = (ok, what) => { if (!ok) throw new Error(what); };
        for (const e of evts) {
            const next = step(state, e);
            const [was, now] = [selected(state), selected(next)];
            check(now.length <= 1 && (start === -1 || now.length === 1), 'I1');
            check(now[0] === was[0] || !items[now[0]].disabled, 'I2');
            const { items: itemChanges, panels } = toChanges(next);
            const shown = now.length ? items[now[0]].panel : undefined;
            check(panels.every((p, i) => p.shown === (i === shown)), 'I3');
            check(itemChanges.every((c, i) => c.focusgroupstart === (rest.focusgroup ? now.includes(i) : undefined)), 'I4');
            check(panels.every((p, i) => p.tabStop === (i === shown && !rest.panels[i].focusable)), 'I5');
            check((next === state) === (now[0] === was[0]), 'I6'); // a new state means one event
            const takes = items[e.index] && !items[e.index].disabled && (e.type !== 'focus' || rest.followsFocus);
            check(!takes || now[0] === e.index, 'not chosen');
            state = next;
        }
    }), { numRuns: 1000 });
});

test('the real thing, in Chrome', async ({ page }) => {
    await page.goto('./tests/Invariants.html');
    await page.waitForFunction(() => window.play);
    const group = fc.array(fc.record({ disabled: fc.boolean(), panel: fc.boolean(), focusable: fc.boolean() }), { minLength: 1, maxLength: 6 })
        .chain(tabs => fc.record({
            tabs: fc.constant(tabs),
            start: fc.integer({ min: -1, max: tabs.length - 1 }),
            focusgroup: fc.boolean(),
            followsFocus: fc.boolean(),
            events,
        }));
    await fc.assert(fc.asyncProperty(group, async g => {
        expect(await page.evaluate(g => window.play(g), g)).toBeNull();
    }), { numRuns: 300 });
});
