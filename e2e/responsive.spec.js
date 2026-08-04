import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const viewports = [
  { name: 'mobile-360', width: 360, height: 800 },
  { name: 'mobile-390', width: 390, height: 844 },
  { name: 'tablet-768', width: 768, height: 1024 },
  { name: 'laptop-1024', width: 1024, height: 768 },
  { name: 'desktop-1280', width: 1280, height: 800 },
  { name: 'desktop-1440', width: 1440, height: 900 }
];

const login = async (page, identity, password) => {
  await page.goto('/login');
  await page.getByLabel('Usuario, correo o DNI').fill(identity);
  await page.getByLabel('Contraseña').fill(password);
  await Promise.all([
    page.waitForURL(identity === 'alumno.demo' ? '**/alumno' : '**/admin'),
    page.getByRole('button', { name: 'Ingresar de forma segura' }).click()
  ]);
};

for (const viewport of viewports) {
  test(`dashboard administrativo responde en ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    const errors = [];
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    await login(page, 'admin@galeno.local', 'Galeno2026!');
    await expect(page.getByRole('heading', { name: 'Hola, Administrador' })).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(overflow).toBe(false);
    expect(errors).toEqual([]);
    await page.screenshot({
      path: `artifacts/screenshots/admin-${viewport.name}.png`,
      fullPage: true
    });
  });
}

test('portal del alumno es accesible en móvil', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page, 'alumno.demo', 'Alumno2026!');
  await expect(page.getByRole('heading', { name: 'Hola, Andrea' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Navegación móvil' })).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  expect(overflow).toBe(false);
  await page.screenshot({ path: 'artifacts/screenshots/alumno-mobile-390.png', fullPage: true });
});

test('login permite desplazamiento en pantallas de poca altura', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 500 });
  await page.goto('/login');
  const accessPanel = page.locator('main > section:last-child');
  const dimensions = await accessPanel.evaluate((element) => ({
    scrollHeight: element.scrollHeight,
    clientHeight: element.clientHeight
  }));
  expect(dimensions.scrollHeight).toBeGreaterThan(dimensions.clientHeight);
  await accessPanel.evaluate((element) => {
    element.scrollTop = element.scrollHeight;
  });
  expect(await accessPanel.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
});

test('sidebar administrativo móvil abre, bloquea el fondo y cierra correctamente', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page, 'admin@galeno.local', 'Galeno2026!');
  const sidebar = page.locator('#sidebar');
  const toggle = page.locator('#sidebarToggle');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(sidebar).not.toHaveClass(/-translate-x-full/);
  expect(await page.locator('body').evaluate((element) => element.classList.contains('overflow-hidden'))).toBe(true);
  await page.locator('#sidebarClose').click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(sidebar).toHaveClass(/-translate-x-full/);
  expect(await page.locator('body').evaluate((element) => element.classList.contains('overflow-hidden'))).toBe(false);
});

test('sidebar compacto aprovecha una pantalla de 14 pulgadas', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await login(page, 'admin@galeno.local', 'Galeno2026!');
  const sidebar = page.locator('#sidebar');
  expect(await sidebar.evaluate((element) => Math.round(element.getBoundingClientRect().width))).toBe(252);
  await expect(sidebar.getByText('Administrador Galeno', { exact: true })).toHaveCount(0);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  expect(overflow).toBe(false);
  await page.screenshot({ path: 'artifacts/screenshots/admin-sidebar-14-inch.png', fullPage: true });
});

test('asistente de simulacro presenta seis pasos en escritorio', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, 'admin@galeno.local', 'Galeno2026!');
  await page.goto('/admin/simulacros/nuevo');
  await expect(page.getByRole('heading', { name: '1. Información general' })).toBeVisible();
  await expect(page.locator('[data-step-indicator="5"]')).toBeVisible();
  await expect(page.locator('[data-step-indicator="5"]')).toContainText('Publicación');
  await page.screenshot({ path: 'artifacts/screenshots/simulacro-wizard-1440.png', fullPage: true });
});

test('módulos académicos, plantillas y detalle del simulacro están conectados', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, 'admin@galeno.local', 'Galeno2026!');
  await page.goto('/admin/asignaturas');
  await expect(page.getByRole('heading', { name: 'Jerarquía curricular centralizada' })).toBeVisible();
  await page.goto('/admin/plantillas');
  await expect(page.getByRole('heading', { name: 'Examen General UNA Puno 2026 — Área de Ingenierías' })).toBeVisible();
  await page.goto('/admin/simulacros');
  await page.getByRole('link', { name: 'Ver detalle' }).first().click();
  await expect(page.getByRole('heading', { name: 'Distribución validada' })).toBeVisible();
  await page.screenshot({ path: 'artifacts/screenshots/simulacro-detail-1440.png', fullPage: true });
});

test('login y dashboards no presentan violaciones WCAG A/AA detectables', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/login');
  const loginScan = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(loginScan.violations).toEqual([]);
  await login(page, 'admin@galeno.local', 'Galeno2026!');
  const adminScan = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(adminScan.violations).toEqual([]);
});
