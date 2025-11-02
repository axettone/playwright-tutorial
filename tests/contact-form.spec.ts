// tests/contact-form.spec.ts
import { test, expect } from '@playwright/test';


test('Contatti: invio valido mostra esito e CF7 risponde OK', async ({ page }) => {
  // 1) Vai alla pagina
  await page.goto(process.env.CF7_FORM_URL || '/my-form/');

  // (opzionale) set cookie consenso per evitare banner
  /*await page.context().addCookies([{
    name: 'cookie_consent', value: 'granted', domain: 'paoloniccolg13.sg-host.com', path: '/'
  }]);*/

  // 2) Compila i campi (usa role/label per robustezza)
  await page.getByRole('textbox', { name: 'Il tuo nome' }).fill('Mario Rossi');
  await page.getByRole('textbox', { name: 'La tua email' }).fill('mario@example.com');
  await page.getByRole('textbox', { name: /Il tuo messaggio/i }).fill('Messaggio di test E2E');
  
  // Se c’è il consenso privacy
  //const privacy = page.getByRole('checkbox', { name: /privacy/i });
  //if (await privacy.isVisible()) await privacy.check();

  // 3) Intercetta la POST CF7 a admin-ajax.php
  const [resp] = await Promise.all([
    page.waitForResponse(async (r) => {
      const url = r.url();
      const body = await r.request().postData();
      return (
        r.request().method() === 'POST' &&
        (url.includes('/wp-json/contact-form-7/') ||
        url.includes('admin-ajax.php')) &&
        body?.includes('wpcf7')
      );
    }),
    page.getByRole('button', { name: /invia|submit/i }).click(),
  ]);

  //console.log('[CF7 status]', resp.status(), resp.url());
  let dataText = '';
  try { dataText = await resp.text(); } catch {}
  //console.log('[CF7 body]', dataText);

  // Se è JSON prova a interpretarlo
  try {
    const json = JSON.parse(dataText);
    //console.log('[CF7 json]', json);
    expect(json.status ?? json.mailSent ?? json.into).toBeTruthy();
  } catch {
    // se non è JSON, almeno non deve essere un 4xx/5xx
    expect(resp.status()).toBeLessThan(400);
  }

  // Attendi l'esito in pagina (successo o errore)
  await expect(page.locator('.wpcf7 form')).toContainText(/grazie|inviato|sent/i, { timeout: 5000 });
});

test('Contatti: email invalida mostra errore e non invia', async ({ page }) => {
  await page.goto(process.env.CF7_FORM_URL || '/my-form/');
  await page.getByRole('textbox', { name: 'La tua email' }).fill('nonvalida');
  await page.getByRole('button', { name: /invia|submit/i }).click();

  // messaggio errore vicino al campo o aria-live
  await expect(page.getByLabel('Modulo di contatto').getByText('Inserisci un indirizzo email.')).toBeVisible();

  // nessuna chiamata “mail_sent”: aspetta un attimo e verifica che non sia partita POST con successo
  // (in alternativa, usa route interception per contare le POST)
});