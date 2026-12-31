import { test, expect } from '@playwright/test';

test.describe.configure({ mode: 'parallel' });

test.beforeEach(async ({ page }) => {
    page.errors = [];
    page.warnings = [];
    page.on('pageerror', e => page.errors.push(e.message));
    page.on('console', m => {
        if (m.type() === 'error') page.errors.push(m.text());
        if (m.type() === 'warning') page.warnings.push(m.text());
    });
    await page.goto('./tests/Groups.html');
    await page.waitForFunction(() => [...document.querySelectorAll('[be-selective]')].every(e => e.enh?.beSelective?.resolved)
        && document.getElementById('listbox').enh?.['🤏']?.resolved);
});

test.afterEach(async ({ page }) => {
    expect(page.errors).toEqual([]);
});

const changes = page => page.evaluate(() => window.changes);
const attrs = (page, selector, name) => page.locator(selector).evaluateAll((els, n) => els.map(e => e.getAttribute(n)), name);

test('at start nothing changes but the shown panel\'s tab stop', async ({ page }) => {
    expect(await attrs(page, '#basic [role=tab]', 'aria-selected')).toEqual(['true', 'false', 'false', 'false', 'false']);
    expect(await attrs(page, '[id^=bp]', 'hidden')).toEqual([null, 'until-found', 'until-found', 'until-found']);
    expect(await attrs(page, '[id^=bp]', 'tabindex')).toEqual(['0', null, null, null]);
    expect(await attrs(page, '#listbox [role=option]', 'aria-selected')).toEqual(['false', 'false']);
    expect(await changes(page)).toEqual([]);
});

test('tabs: a click inside a tab moves the state, the panel, the tab stop and focusgroupstart, with one event', async ({ page }) => {
    await page.locator('#b1-label').click();
    expect(await attrs(page, '#basic [role=tab]', 'aria-selected')).toEqual(['false', 'true', 'false', 'false', 'false']);
    expect(await attrs(page, '#basic [role=tab]', 'focusgroupstart')).toEqual([null, '', null, null, null]);
    expect(await attrs(page, '[id^=bp]', 'hidden')).toEqual(['until-found', null, 'until-found', 'until-found']);
    // panel two has a link in it, so it needs no tab stop of its own
    expect(await attrs(page, '[id^=bp]', 'tabindex')).toEqual([null, null, null, null]);
    await page.locator('#b2').click();
    expect(await attrs(page, '[id^=bp]', 'tabindex')).toEqual([null, null, '0', null]);
    expect(await changes(page)).toEqual([
        { group: 'basic', item: 'b1', previousItem: 'b0', type: 'ItemChangeEvent' },
        { group: 'basic', item: 'b2', previousItem: 'b1', type: 'ItemChangeEvent' },
    ]);
});

test('tabs: the event bubbles to a wrapper', async ({ page }) => {
    const id = await page.evaluate(() => new Promise(r => {
        document.getElementById('wrapper').addEventListener('change', e => r(e.item.id), { once: true });
        document.getElementById('b2').click();
    }));
    expect(id).toBe('b2');
});

test('the selected tab, and disabled ones, can\'t be chosen', async ({ page }) => {
    await page.locator('#b0').click();
    await page.locator('#b3').click({ force: true });
    await page.locator('#b4').click({ force: true });
    await page.evaluate(() => { for (const id of ['b3', 'b4']) document.getElementById('basic').enh.beSelective.selectedItem = id; });
    expect(await attrs(page, '#basic [role=tab]', 'aria-selected')).toEqual(['true', 'false', 'false', 'false', 'false']);
    expect(await changes(page)).toEqual([]);
});

test('keyboard: Enter chooses the focused tab, and coming back lands on it', async ({ page }) => {
    await page.locator('#b0').focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('#b1')).toBeFocused();
    await expect(page.locator('#b0')).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('Enter');
    await expect(page.locator('#b1')).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Shift+Tab');
    await expect(page.locator('#b1')).toBeFocused();
});

test('aria-controls; selection follows focus; a shared panel stays shown', async ({ page }) => {
    await page.locator('#c1').focus();
    expect(await attrs(page, '#controls [role=tab]', 'aria-selected')).toEqual(['false', 'true', 'false']);
    expect(await attrs(page, '[id^=cp]', 'hidden')).toEqual(['until-found', null]);
    await page.locator('#c2').focus();
    expect(await attrs(page, '#controls [role=tab]', 'aria-selected')).toEqual(['false', 'false', 'true']);
    expect(await attrs(page, '[id^=cp]', 'hidden')).toEqual(['until-found', null]);
    // no focusgroup, so no focusgroupstart
    expect(await attrs(page, '#controls [role=tab]', 'focusgroupstart')).toEqual([null, null, null]);
    expect((await changes(page)).length).toBe(2);
});

test('find in page: the browser\'s own beforematch, and one that doesn\'t bubble', async ({ page }) => {
    // going to a fragment inside a hidden=until-found panel reveals it, as find in page does
    await page.evaluate(() => { location.hash = 'needle'; });
    await expect(page.locator('#b2')).toHaveAttribute('aria-selected', 'true');
    expect(await attrs(page, '[id^=bp]', 'hidden')).toEqual(['until-found', 'until-found', null, 'until-found']);
    await page.locator('#bp1').evaluate(p => p.dispatchEvent(new Event('beforematch')));
    await expect(page.locator('#b1')).toHaveAttribute('aria-selected', 'true');
    expect((await changes(page)).length).toBe(2);
});

test('nav links: aria-current moves across two navs; ctrl+click leaves it alone', async ({ page }) => {
    await page.locator('#n3').click();
    expect(await attrs(page, '#navs a', 'aria-current')).toEqual([null, null, null, 'page']);
    await page.locator('#n1').evaluate(a => {
        a.addEventListener('click', e => e.preventDefault());
        a.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true }));
    });
    expect(await attrs(page, '#navs a', 'aria-current')).toEqual([null, null, null, 'page']);
});

test('toggle buttons: exclusive', async ({ page }) => {
    await page.locator('#t2').click();
    await page.locator('#t2').click();
    expect(await attrs(page, '#toggles button', 'aria-pressed')).toEqual(['false', 'false', 'true']);
    expect((await changes(page)).length).toBe(1);
});

test('the List case: an item selector across two lists, and a property', async ({ page }) => {
    await page.locator('#l2').click();
    expect(await attrs(page, 'x-item', 'aria-current')).toEqual([null, null, 'page']);
    expect(await page.locator('x-item').evaluateAll(els => els.map(e => e.selected))).toEqual([false, false, true]);
});

test('item-prop falls back to the attribute; aria-current keeps the markup\'s token', async ({ page }) => {
    await page.evaluate(() => { document.getElementById('steps').enh.beSelective.itemProp = 'chosen'; });
    await page.locator('#s1').click();
    expect(await attrs(page, '#steps button', 'aria-current')).toEqual([null, 'step']);
    expect(await attrs(page, '#steps button', 'chosen')).toEqual([null, '']);
});

test('listbox, by the emoji, with nothing selected at start', async ({ page }) => {
    await page.locator('#o1').click();
    expect(await attrs(page, '#listbox [role=option]', 'aria-selected')).toEqual(['false', 'true']);
    expect(await changes(page)).toEqual([{ group: 'listbox', item: 'o1', previousItem: null, type: 'ItemChangeEvent' }]);
});

test('listbox: Enter and Space choose the focused option, as a click would', async ({ page }) => {
    await page.evaluate(() => {
        window.clicks = [];
        document.addEventListener('click', e => clicks.push(e.target.id));
        document.getElementById('o1').focus();
        scrollTo(0, 0);
    });
    await page.keyboard.press('Space');
    expect(await attrs(page, '#listbox [role=option]', 'aria-selected')).toEqual(['false', 'true']);
    await page.locator('#o0').evaluate(o => o.focus({ preventScroll: true }));
    await page.keyboard.press('Control+Enter');
    expect(await attrs(page, '#listbox [role=option]', 'aria-selected')).toEqual(['false', 'true']);
    await page.keyboard.down('Enter');
    await page.keyboard.down('Enter'); // held down:  repeats
    await page.keyboard.up('Enter');
    expect(await attrs(page, '#listbox [role=option]', 'aria-selected')).toEqual(['true', 'false']);
    expect((await changes(page)).map(c => c.item)).toEqual(['o1', 'o0']);
    expect(await page.evaluate(() => clicks)).toEqual(['o1', 'o0']);
});

test('listbox: Space on an option doesn\'t scroll the page', async ({ page }) => {
    // the control:  on the page itself, it does
    await page.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; scrollTo(0, 0); });
    await page.locator('#o1').evaluate(o => o.focus({ preventScroll: true }));
    await page.keyboard.press('Space');
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => scrollY)).toBe(0);
    await page.evaluate(() => document.activeElement.blur());
    await page.keyboard.press('Space');
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
});

test('listbox: keys in a field inside an option, on a disabled option, on a button, or already handled', async ({ page }) => {
    const selected = () => page.locator('#options [aria-selected=true]').getAttribute('id');
    await page.locator('#m1-field').focus();
    await page.keyboard.type('a b');
    await page.keyboard.press('Enter');
    await expect(page.locator('#m1-field')).toHaveValue('a b');
    await page.locator('#m2').focus();
    await page.keyboard.press('Enter');
    expect(await selected()).toBe('m0');
    // the page's own handler has the last word
    await page.locator('#m1').evaluate(o => { o.addEventListener('keydown', e => e.preventDefault(), { once: true }); o.focus(); });
    await page.keyboard.press('Enter');
    expect(await selected()).toBe('m0');
    await page.keyboard.press('Enter');
    expect(await selected()).toBe('m1');
    // a button's click is the browser's, and there's only one
    await page.locator('#m3').evaluate(o => { window.clicks = 0; o.addEventListener('click', () => clicks++); o.focus(); });
    await page.keyboard.press('Enter');
    expect(await selected()).toBe('m3');
    expect(await page.evaluate(() => clicks)).toBe(1);
});

test('no roles and no override: left alone, with one warning', async ({ page }) => {
    const before = await page.locator('#undeclared').innerHTML();
    await page.locator('#u0').click();
    await page.locator('#u1').click();
    expect(await page.locator('#undeclared').innerHTML()).toBe(before);
    expect(await changes(page)).toEqual([]);
    expect(page.warnings.filter(w => w.includes('be-selective:')).length).toBe(1);
});

test('a tab and panel added later, and the selected item removed', async ({ page }) => {
    await page.evaluate(() => {
        document.getElementById('basic').insertAdjacentHTML('beforeend', '<button type=button role=tab id=b5 aria-selected=false>New</button>');
        document.getElementById('bp3').insertAdjacentHTML('afterend', '<div role=tabpanel id=bp5 aria-labelledby=b5 hidden=until-found>New</div>');
    });
    await page.locator('#bp5').evaluate(p => p.dispatchEvent(new Event('beforematch')));
    await expect(page.locator('#b5')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#bp0')).toHaveAttribute('hidden', 'until-found');
    // with the current link gone, nothing is left to infer aria-current from
    await page.locator('#n0').evaluate(a => a.remove());
    await page.locator('#n1').click();
    await expect(page.locator('#n1')).toHaveAttribute('aria-current', 'page');
});

test('scrolls the chosen tab into view, unless told not to', async ({ page }) => {
    for (const id of ['sc1', 'ns1']) await page.locator(`#${id}`).evaluate(t => t.click());
    expect(await page.locator('#scroller').evaluate(e => e.scrollLeft)).toBeGreaterThan(0);
    expect(await page.locator('#no-scroller').evaluate(e => e.scrollLeft)).toBe(0);
});

test('selectedItem: by id, index, element and WeakRef; reads back at once; anything else is ignored', async ({ page }) => {
    const seen = await page.evaluate(() => {
        const s = document.getElementById('basic').enh.beSelective;
        const out = [];
        for (const v of ['b1', 0, document.getElementById('b2'), new WeakRef(document.getElementById('b0')), 'nope', 99, -1, null, document.body]) {
            s.selectedItem = v;
            out.push(s.selectedItem.id);
        }
        return out;
    });
    expect(seen).toEqual(['b1', 'b0', 'b2', 'b0', 'b0', 'b0', 'b0', 'b0', 'b0']);
    // every one of several quick changes counts
    expect((await changes(page)).map(c => c.item)).toEqual(['b1', 'b0', 'b2', 'b0']);
    await page.locator('#b1').click();
    expect(await page.evaluate(() => document.getElementById('basic').enh.beSelective.selectedItem.id)).toBe('b1');
});

test('Chrome\'s accessibility tree: a named tablist of tabs, and the selection moves', async ({ page }) => {
    const cdp = await page.context().newCDPSession(page);
    const read = async () => {
        const live = (await cdp.send('Accessibility.getFullAXTree')).nodes.filter(n => !n.ignored);
        const list = live.find(n => n.role?.value === 'tablist' && n.name?.value === 'basic tabs');
        return {
            tabs: live.filter(n => list.childIds.includes(n.nodeId))
                .map(n => [n.role.value, n.name.value, n.properties?.find(p => p.name === 'selected')?.value.value ?? false]),
            // a hidden=until-found panel is still a node in the tree, but its content isn't
            text: live.filter(n => n.role?.value === 'StaticText').map(n => n.name?.value)
        };
    };
    const tree = (...on) => ['One', 'Two', 'Three', 'Disabled', 'ARIA disabled'].map((n, i) => ['tab', n, on.includes(i)]);
    const before = await read();
    expect(before.tabs).toEqual(tree(0));
    expect(before.text).toContain('Basic panel one');
    expect(before.text).not.toContain('Panel three');
    await page.locator('#b2').click();
    const after = await read();
    expect(after.tabs).toEqual(tree(2));
    expect(after.text).toContain('Panel three');
    expect(after.text).not.toContain('Basic panel one');
});
