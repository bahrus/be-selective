import { test, expect } from '@playwright/test';

for (const name of ['DeclarativeInSequence', 'DeclarativeOutOfSequence', 'Imperative']) {
    test(name, async ({ page }) => {
        const errors = [], requests = [];
        page.on('pageerror', e => errors.push(e.message));
        page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
        page.on('request', r => requests.push(r.url()));
        await page.goto(`./tests/Programmatic/${name}.html`);
        // set before the enhancement was ready, and applied once it was
        await expect(page.locator('#t1')).toHaveAttribute('aria-selected', 'true');
        await expect(page.locator('#t0')).toHaveAttribute('aria-selected', 'false');
        await expect(page.locator('[aria-labelledby=t0]')).toHaveAttribute('hidden', 'until-found');
        await page.locator('#t2').focus(); // followsFocus
        await expect(page.locator('#t2')).toHaveAttribute('aria-selected', 'true');
        expect(await page.evaluate(() => document.getElementById('tabs').enh.beSelective.selectedItem.id)).toBe('t2');
        expect(errors).toEqual([]);
        // def.js registers the config directly:  no DOM monitoring is loaded
        expect(requests.filter(u => u.includes('mount-observer'))).toEqual([]);
    });
}
