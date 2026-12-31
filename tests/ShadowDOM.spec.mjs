import { test, expect } from '@playwright/test';

test('a tablist and its panels in a shadow root', async ({ page }) => {
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto('./tests/ShadowDOM.html');
    await page.waitForFunction(() => document.getElementById('host').shadowRoot?.querySelector('[role=tablist]').enh.beSelective?.resolved);
    await page.locator('#t1').click();
    await expect(page.locator('#p0')).toHaveAttribute('hidden', 'until-found');
    await expect(page.locator('#p1')).not.toHaveAttribute('hidden');
    await expect(page.locator('#p1')).toHaveAttribute('tabindex', '0');
    await page.locator('#p0').evaluate(p => p.dispatchEvent(new Event('beforematch')));
    await expect(page.locator('#t0')).toHaveAttribute('aria-selected', 'true');
    expect(await page.locator('#outside').evaluate(e => e.getAttributeNames())).toEqual(['role', 'id', 'aria-labelledby']);
    expect(errors).toEqual([]);
});
