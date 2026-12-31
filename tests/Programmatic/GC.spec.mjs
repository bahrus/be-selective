import { test, expect } from '@playwright/test';

test.use({ launchOptions: { args: ['--js-flags=--expose-gc'] } });

test('neither a removed group nor a removed item is kept alive', async ({ page }) => {
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto('./tests/Programmatic/GC.html');
    await page.waitForFunction(() => window.ready);
    const alive = await page.evaluate(async () => {
        refs.item.deref().remove();
        refs.group.deref().remove();
        for (let i = 0; i < 20 && (refs.item.deref() || refs.group.deref()); i++) {
            await new Promise(r => setTimeout(r, 50));
            gc();
        }
        return { item: !!refs.item.deref(), group: !!refs.group.deref() };
    });
    expect(alive).toEqual({ item: false, group: false });
    // the root's listener finds its group gone, and the other group still works
    await page.evaluate(() => document.body.dispatchEvent(new Event('beforematch', { bubbles: true })));
    await page.locator('[role=tab]').last().click();
    await expect(page.locator('[role=tab]').last()).toHaveAttribute('aria-selected', 'true');
    expect(errors).toEqual([]);
});
