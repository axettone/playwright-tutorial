import { test, expect } from '@playwright/test';

test('Homepage layout non cambia visivamente', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' });

  // Rimuovi elementi variabili (es. banner cookie, animazioni, orario)
  const banner = page.locator('.cookie-banner, .popup');
  if (await banner.isVisible()) await banner.evaluate(el => el.remove());

  // Assicurati che tutto sia visibile
  await page.waitForTimeout(500); // lascia finire transizioni

  // Altra ipotesi
  // await page.addStyleTag({ content: '*{animation:none!important;transition:none!important}' });

  // Altra ipotesi ancora, molto interessante ad es. per siti con news o contenuti dinamici
  // await expect(page).toHaveScreenshot('home.png', { mask: [page.locator('.news-box'), page.locator('.carousel')] });


  // Screenshot e confronto con baseline
  await expect(page).toHaveScreenshot('home.png', {
    fullPage: true,
    maxDiffPixelRatio: 0.01, // tolleranza 1%
  });
});