import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('dashboard apresenta quatro indicadores, histórico e navegação por planta', async ({ page }, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/dashboard?plantaId=1');
  await expect(page.getByRole('heading', { name: 'Visão geral da operação' })).toBeVisible();
  await expect(page.locator('.kpi-card')).toHaveCount(4);
  await expect(page.getByRole('heading', { name: 'Histórico de snapshots' })).toBeVisible();
  await page.getByLabel('Unidade industrial').selectOption('2');
  await expect(page).toHaveURL(/plantaId=2/);
  await expect(page.locator('.kpi-card')).toHaveCount(4);
  await page.screenshot({ path: testInfo.outputPath('dashboard-desktop.png'), fullPage: true });
  expect(errors).toEqual([]);
});

test('filtrar reuniões, paginar e abrir resumo mantém os dados da consulta', async ({ page }) => {
  await page.goto('/reunioes');
  await page.getByLabel('Unidade industrial').selectOption('1');
  await page.getByLabel('Nível da reunião').selectOption('N1');
  await expect(page).toHaveURL(/nivel=N1/);
  const links = page.getByRole('link', { name: /^Abrir reunião / });
  await expect(links.first()).toBeVisible();
  const firstId = await links.first().getAttribute('href');
  await page.getByRole('button', { name: 'Próxima página' }).click();
  await expect(page).toHaveURL(/pagina=2/);
  await expect(links.first()).not.toHaveAttribute('href', firstId!);
  await links.first().click();
  await expect(page.getByRole('heading', { name: 'Síntese da reunião' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Participantes', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Pilares da reunião' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Indicadores da reunião' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Planos de ação', exact: true })).toBeVisible();
});

test('PIAPS Top 3 e detalhe permitem consultar a trilha e a reunião de origem', async ({ page }) => {
  await page.goto('/piaps?plantaId=1');
  await page.getByLabel('Apenas Top 3').check();
  await expect(page).toHaveURL(/top3=true/);
  await page.getByRole('link', { name: 'Ver detalhes', exact: true }).first().click();
  await expect(page.getByRole('heading', { name: /^PIAP #/ })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Trilha de escalonamento' })).toBeVisible();
  await expect(page.getByText('AÇÃO IMEDIATA', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: /^Reunião #/ }).click();
  await expect(page.getByRole('heading', { name: 'Síntese da reunião' })).toBeVisible();
});

test('eventos de escalonamento abrem a cadeia completa do PIAP', async ({ page }) => {
  await page.goto('/escalonamentos');
  await page.getByLabel('Nível de origem').selectOption('N2');
  await page.getByLabel('Nível de destino').selectOption('N3');
  await page.getByRole('link', { name: 'Ver trilha', exact: true }).first().click();
  await expect(page.getByRole('heading', { name: 'Trilha de escalonamento' })).toBeVisible();
  await expect(page.locator('.timeline li').first()).toBeVisible();
});

test('consulta sem resultados e identificador inexistente têm estados explícitos', async ({ page }) => {
  await page.goto('/reunioes?plantaId=2147483647');
  await expect(page.getByRole('heading', { name: 'Nenhum registro encontrado' })).toBeVisible();
  await page.goto('/reunioes/999999999');
  await expect(page.getByRole('heading', { name: 'Registro não encontrado' })).toBeVisible();
});

test('falha do servidor pode ser recuperada pelo usuário', async ({ page }) => {
  await page.route('**/api/reunioes?*', route => route.fulfill({
    status: 503,
    contentType: 'application/problem+json',
    body: JSON.stringify({ status: 503, title: 'Serviço temporariamente indisponível', detail: 'Tente novamente.' }),
  }));
  await page.goto('/reunioes');
  await expect(page.getByRole('heading', { name: 'Não foi possível carregar os dados' })).toBeVisible();
  await page.unroute('**/api/reunioes?*');
  await page.getByRole('button', { name: 'Tentar novamente', exact: true }).click();
  await expect(page.getByRole('link', { name: /^Abrir reunião / }).first()).toBeVisible();
});

test('dashboard não tem violações sérias ou críticas de acessibilidade', async ({ page }) => {
  await page.goto('/dashboard?plantaId=1');
  await expect(page.locator('.kpi-card')).toHaveCount(4);
  const result = await new AxeBuilder({ page }).analyze();
  const serious = result.violations.filter(item => item.impact === 'serious' || item.impact === 'critical');
  expect(serious.map(item => ({ id: item.id, description: item.description, nodes: item.nodes.map(node => node.target) }))).toEqual([]);
});

test('navegação funciona em tela pequena sem alargar a página', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/dashboard?plantaId=1');
  await expect(page.locator('.kpi-card')).toHaveCount(4);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  expect(overflow).toBe(false);
  await page.getByRole('button', { name: 'Abrir navegação' }).click();
  await page.getByRole('navigation', { name: 'Navegação principal' }).getByRole('link', { name: 'Reuniões', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Reuniões', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: /^Abrir reunião / })).toHaveCount(12);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)).toBe(false);
  await page.screenshot({ path: testInfo.outputPath('reunioes-mobile.png'), fullPage: true });
});
