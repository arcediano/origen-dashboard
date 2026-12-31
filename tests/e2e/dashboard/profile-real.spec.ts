/**
 * @file profile-real.spec.ts
 * @description Real E2E tests (no mocks) for the /dashboard/profile section, which is a five-step flow:
 *   Tú (personal) → Tu negocio, Dónde estás, Tu tienda (business ?tab=datos|direcciones|tienda) → Documentación (verification).
 *
 * Covers:
 *   - /dashboard/profile — redirects to the first pending step
 *   - /dashboard/profile/personal — step header, loaded data, required-field validation
 *   - /dashboard/profile/business — one step per ?tab, validation per step, «Atrás», legacy ?tab links
 *   - ProfileStepper — «Ver todos los pasos» navigation
 *
 * The tests never save: validation errors block the request, and navigation tests only click «Atrás» / links,
 * so the real account's data is not modified.
 *
 * Activation (requires a real active producer account):
 *   $env:E2E_ACTIVE_PRODUCER_EMAIL='productor@example.es'
 *   $env:E2E_ACTIVE_PRODUCER_PASSWORD='Password1!'
 *   npx playwright test tests/e2e/dashboard/profile-real.spec.ts --project=chromium
 *
 * Without those env vars every test is skipped to prevent accidental failures in CI.
 */

import { expect, test, type Page } from '@playwright/test';
import { getActiveProducerCredentials, loginAsProducer } from '../helpers/auth';

const credentials = getActiveProducerCredentials();

// ─── HELPERS ──────────────────────────────────────────────────────────────────

/** Navigate to a profile page (e.g. `personal`, `business?tab=tienda`) and wait for #main-content to mount. */
async function gotoProfile(page: Page, subPath: string): Promise<void> {
  await page.goto(`/dashboard/profile/${subPath}`, { waitUntil: 'domcontentloaded' });
  await page.locator('#main-content').waitFor({ state: 'attached', timeout: 20_000 }).catch(() => {});
}

/** Wait until the step's data is loaded: the step header and the «Guardar y continuar» bar are on screen. */
async function waitForStepLoaded(page: Page): Promise<void> {
  await expect(page.getByTestId('profile-step-header')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole('button', { name: /^guardar y continuar$/i })).toBeVisible({ timeout: 20_000 });
}

// ─── SUITE ────────────────────────────────────────────────────────────────────

test.describe.serial('Real — /dashboard/profile (perfil por pasos)', () => {
  test.beforeEach(async ({ page }) => {
    test.skip(
      !credentials,
      'Requiere E2E_ACTIVE_PRODUCER_EMAIL y E2E_ACTIVE_PRODUCER_PASSWORD (o E2E_TEST_EMAIL / E2E_TEST_PASSWORD).',
    );
    await loginAsProducer(page, credentials!);
  });

  // ───────────────────────────────────────────────────────────────────────────
  // /dashboard/profile
  // ───────────────────────────────────────────────────────────────────────────

  test.describe('/dashboard/profile', () => {
    test.setTimeout(45_000);

    test('lleva al primer paso pendiente (o al primero si todo está al día)', async ({ page }) => {
      await page.goto('/dashboard/profile', { waitUntil: 'domcontentloaded' });
      await expect(page).toHaveURL(/dashboard\/profile\/(personal|business|verification)/, { timeout: 20_000 });
      await expect(page.getByTestId('profile-step-header').or(page.getByTestId('profile-stepper-compact'))).toBeVisible({
        timeout: 20_000,
      });
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // /dashboard/profile/personal  (paso 1 · Tú)
  // ───────────────────────────────────────────────────────────────────────────

  test.describe('/dashboard/profile/personal', () => {
    test.setTimeout(45_000);

    test('muestra el paso 1 de 5 «Tú» con el progreso del perfil', async ({ page }) => {
      await gotoProfile(page, 'personal');
      await waitForStepLoaded(page);

      const header = page.getByTestId('profile-step-header');
      await expect(header).toContainText(/paso 1 de 5/i);
      await expect(header).toContainText('Tú');
      await expect(page.getByTestId('profile-stepper')).toBeVisible();
      // Es el primer paso: no hay «Atrás».
      await expect(page.getByRole('button', { name: /^atrás$/i })).toHaveCount(0);
    });

    test('carga datos reales del perfil (nombre y email visibles) y no hay modo edición', async ({ page }) => {
      await gotoProfile(page, 'personal');
      await waitForStepLoaded(page);

      const nameInput = page.locator('#name');
      await expect(nameInput).toBeVisible();
      await expect(nameInput).toBeEnabled();
      expect((await nameInput.inputValue()).length, 'El nombre debería estar poblado por la API').toBeGreaterThan(0);

      const emailInput = page.locator('#email');
      await expect(emailInput).toBeVisible();
      // El email nunca se edita.
      await expect(emailInput).toBeDisabled();
      expect(await emailInput.inputValue()).toContain('@');

      await expect(page.getByRole('button', { name: /^editar$/i })).toHaveCount(0);
      await expect(page.getByRole('button', { name: /^cancelar$/i })).toHaveCount(0);
    });

    test('validación de campo obligatorio: nombre vacío', async ({ page }) => {
      await gotoProfile(page, 'personal');
      await waitForStepLoaded(page);

      await page.locator('#name').fill('');
      await page.getByRole('button', { name: /^guardar y continuar$/i }).click();

      await expect(page.getByText(/el nombre es obligatorio/i)).toBeVisible({ timeout: 5_000 });
      await expect(page).toHaveURL(/profile\/personal/);
    });

    test('validación de campo obligatorio: teléfono vacío', async ({ page }) => {
      await gotoProfile(page, 'personal');
      await waitForStepLoaded(page);

      await page.locator('#phone').fill('');
      await page.getByRole('button', { name: /^guardar y continuar$/i }).click();

      await expect(page.getByText(/el telefono es obligatorio/i)).toBeVisible({ timeout: 5_000 });
      await expect(page).toHaveURL(/profile\/personal/);
    });

    test('la página no muestra error de carga en condiciones normales', async ({ page }) => {
      await gotoProfile(page, 'personal');
      await waitForStepLoaded(page);

      const isError = await page.getByText(/error al cargar/i).isVisible().catch(() => false);
      expect(isError, 'No debería haber error de carga con credenciales válidas').toBe(false);
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // /dashboard/profile/business  (pasos 2-4 · Tu negocio, Dónde estás, Tu tienda)
  // ───────────────────────────────────────────────────────────────────────────

  test.describe('/dashboard/profile/business', () => {
    test.setTimeout(45_000);

    test('sin parámetro abre el paso 2 de 5 «Tu negocio» con campos editables', async ({ page }) => {
      await gotoProfile(page, 'business');
      await waitForStepLoaded(page);

      const header = page.getByTestId('profile-step-header');
      await expect(header).toContainText(/paso 2 de 5/i);
      await expect(header).toContainText('Tu negocio');

      await expect(page.locator('#businessName')).toBeVisible();
      await expect(page.locator('#businessName')).toBeEnabled();
      await expect(page.locator('#taxId')).toBeEnabled();
      await expect(page.getByRole('button', { name: /editar informaci[oó]n del negocio/i })).toHaveCount(0);
    });

    test('los enlaces antiguos con ?tab= abren el paso correspondiente', async ({ page }) => {
      await gotoProfile(page, 'business?tab=direcciones');
      await waitForStepLoaded(page);
      await expect(page.getByTestId('profile-step-header')).toContainText(/paso 3 de 5/i);
      await expect(page.getByRole('heading', { name: /direcci[oó]n productiva/i })).toBeVisible();

      await gotoProfile(page, 'business?tab=tienda');
      await waitForStepLoaded(page);
      await expect(page.getByTestId('profile-step-header')).toContainText(/paso 4 de 5/i);
    });

    test('«Atrás» desde «Tu negocio» vuelve a «Tú»', async ({ page }) => {
      await gotoProfile(page, 'business');
      await waitForStepLoaded(page);

      await page.getByRole('button', { name: /^atrás$/i }).click();
      await expect(page).toHaveURL(/profile\/personal/, { timeout: 15_000 });
    });

    test('validación del paso: nombre comercial demasiado corto no guarda ni avanza', async ({ page }) => {
      await gotoProfile(page, 'business');
      await waitForStepLoaded(page);

      await page.locator('#businessName').fill('ab');
      await page.getByRole('button', { name: /^guardar y continuar$/i }).click();

      await expect(page.getByText(/hay campos con errores/i)).toBeVisible({ timeout: 5_000 });
      await expect(page.getByTestId('profile-step-header')).toContainText('Tu negocio');
    });

    test('validación en «Tu tienda»: descripción demasiado corta (<50 caracteres)', async ({ page }) => {
      await gotoProfile(page, 'business?tab=tienda');
      await waitForStepLoaded(page);

      await page.locator('#businessDescription').fill('Corto');
      await page.getByRole('button', { name: /^guardar y continuar$/i }).click();

      await expect(page.getByText(/al menos 50 caracteres/i)).toBeVisible({ timeout: 5_000 });
      await expect(page).toHaveURL(/profile\/business/);
    });

    test('«Tu tienda» carga las categorías del negocio', async ({ page }) => {
      await gotoProfile(page, 'business?tab=tienda');
      await waitForStepLoaded(page);

      await expect(page.getByRole('heading', { name: /^categor[ií]as$/i, level: 3 })).toBeVisible();
    });

    test('la página no muestra error de carga en condiciones normales', async ({ page }) => {
      await gotoProfile(page, 'business');
      await waitForStepLoaded(page);

      const isError = await page.getByText(/error al cargar perfil comercial/i).isVisible().catch(() => false);
      expect(isError, 'No debería haber error de carga con credenciales válidas').toBe(false);
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // ProfileStepper — navegación entre pasos
  // ───────────────────────────────────────────────────────────────────────────

  test.describe('ProfileStepper', () => {
    test.setTimeout(45_000);

    test('«Ver todos los pasos» lista los cinco pasos y enlaza a cada pantalla', async ({ page }) => {
      await gotoProfile(page, 'personal');
      await waitForStepLoaded(page);

      const all = page.getByTestId('profile-all-steps');
      await all.locator('summary').click();
      for (const title of ['Tú', 'Tu negocio', 'Dónde estás', 'Tu tienda', 'Documentación']) {
        await expect(all.getByRole('link', { name: new RegExp(title) })).toBeVisible();
      }

      await all.getByRole('link', { name: /Tu negocio/ }).click();
      await expect(page).toHaveURL(/profile\/business/, { timeout: 15_000 });
      await expect(page.getByTestId('profile-step-header')).toContainText('Tu negocio', { timeout: 15_000 });
    });

    test('Documentación muestra la línea compacta de progreso y enlaza al paso anterior', async ({ page }) => {
      await gotoProfile(page, 'verification');

      const compact = page.getByTestId('profile-stepper-compact');
      await expect(compact).toBeVisible({ timeout: 20_000 });
      await expect(compact).toContainText(/paso 5 de 5/i);

      await compact.getByRole('link', { name: /tu tienda/i }).click();
      await expect(page).toHaveURL(/profile\/business\?tab=tienda/, { timeout: 15_000 });
    });
  });
});
