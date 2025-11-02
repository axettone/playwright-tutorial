// features/steps/contact-form.steps.ts
import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { World } from '../support/world';

/**
 * Helper: trova un campo "user-centric".
 * 1) per ruolo + nome visibile (accessibile)
 * 2) fallback per label associata
 */
async function fieldByName(world: World, name: string) {
  const { page } = world;
  const byRole = page.getByRole('textbox', { name, exact: false });
  if (await byRole.count()) return byRole.first();
  return page.getByLabel(name, { exact: false });
}

/**
 * Helper: rimuove overlay/banners che possono bloccare i click.
 * Adatta i selettori al tuo tema/plugin cookie.
 */
async function removeBlockingOverlays(world: World) {
  const { page } = world;
  const overlays = page.locator([
    '.cookie-banner',
    '.eu-cookie',
    '.cc-window',
    '.cc-banner',
    '.gdpr-cookie',
    '.popup',
    '.modal.is-open'
  ].join(','));
  if (await overlays.count()) {
    try { await overlays.evaluateAll((els: Element[]) => els.forEach(el => el.remove())); } catch {}
  }
}

Given<World>('sono sulla pagina {string}', async function (slug: string) {
  await this.page.goto(`/${slug}`, { waitUntil: 'domcontentloaded' });
  await removeBlockingOverlays(this);
});

/**
 * Esempio: "compilo il campo "Il tuo nome" con "Mario Rossi""
 */
When<World>('compilo il campo {string} con {string}', async function (label: string, value: string) {
  const input = await fieldByName(this, label);
  await input.fill(value);
});

/**
 * Esempio: "se presente seleziono la checkbox "Privacy""
 */
When<World>('se presente seleziono la checkbox {string}', async function (name: string) {
  const cb = this.page.getByRole('checkbox', { name, exact: false });
  if (await cb.count()) {
    const first = cb.first();
    if (await first.isVisible()) await first.check();
  }
});

/**
 * Esempio: "premo il pulsante "Invia""
 * Intercettiamo la richiesta CF7 (admin-ajax.php o REST) per evitare spinner appesi.
 */
When<World>('premo il pulsante {string}', async function (btnLabel: string) {
  // Attendi la POST di CF7 (admin-ajax.php oppure REST API /wp-json/contact-form-7/)
  const waitCF7 = this.page.waitForResponse(res => {
    const u = res.url();
    const isPost = res.request().method() === 'POST';
    const isCF7 = isPost && (u.includes('admin-ajax.php') || u.includes('/wp-json/contact-form-7/'));
    return isCF7;
  }, { timeout: 15000 }).catch(() => null);

  await this.page.getByRole('button', { name: btnLabel, exact: false }).click();

  // Non obbligatorio; aiuta a diagnosticare reCAPTCHA/nonce/WAF
  const resp = await waitCF7;
  if (resp) {
    const status = resp.status();
    // Log “soft” in console di test (vedrai nel runner)
    try {
      const bodyText = await resp.text();
      // Puoi mettere breakpoint qui se usi --inspect
      // console.log('[CF7]', status, resp.url(), bodyText);
      // Se JSON, controlla status/mail_sent
      try {
        const json = JSON.parse(bodyText);
        // Alcune versioni: { status: "mail_sent" } oppure { mailSent: true }
        if (json?.status) expect(String(json.status)).toMatch(/mail_sent|ok|success/i);
        if (typeof json?.mailSent !== 'undefined') expect(Boolean(json.mailSent)).toBeTruthy();
      } catch {
        // Se non è JSON, almeno non deve essere errore 4xx/5xx
        expect(status).toBeLessThan(400);
      }
    } catch {
      // Se non riesce a leggere il body, verifica almeno lo status
      expect(status).toBeLessThan(400);
    }
  }
});

/**
 * Esempio: "vedo in pagina un messaggio di successo"
 * CF7 tipicamente mostra .wpcf7-mail-sent-ok o un testo "Grazie / Messaggio inviato".
 */
Then<World>('vedo in pagina un messaggio di successo', async function () {
  const form = this.page.locator('.wpcf7 form');
  await expect(form).toContainText(
    /grazie|messaggio inviato|message sent|mail sent|thank you/i,
    { timeout: 8000 }
  );
});

/**
 * Esempio: "vedo un messaggio di errore vicino all'email"
 * Adatta le stringhe agli errori del tuo tema/lingua.
 */
Then<World>('vedo un messaggio di errore vicino all\'email', async function () {
  const errorByText = this.page.getByText(/email non valida|indirizzo email non valido|invalid email/i);
  const ariaAlert = this.page.getByRole('alert');
  await expect(errorByText.or(ariaAlert)).toBeVisible({ timeout: 5000 });
});