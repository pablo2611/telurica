import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
const { chromium } = await import(process.env["TERRAIN_BROWSER_MODULE"] ?? "playwright");
const origin = process.env["TERRAIN_ORIGIN"] ?? "http://localhost:3000";
await mkdir("test-results/terrain", { recursive: true });
for (let attempt = 0; attempt < 40; attempt++) {
  try { if ((await fetch(origin + "/terrenos")).ok) break; } catch { /* servidor arrancando */ }
  await new Promise(resolve => setTimeout(resolve, 500));
}
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
try {
  for (const width of [390, 1024, 1600]) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce", acceptDownloads: true });
    const errors = [];
    let aiCalls = 0;
    page.on("pageerror", error => errors.push(error.message));
    page.on("request", request => { if (request.method() === "POST" && request.url().endsWith("/api/chat")) aiCalls++; });
    try {
      await page.goto(origin + "/terrenos", { waitUntil: "domcontentloaded" });
      await page.getByRole("heading", { name: "Explora el lugar antes de construir." }).waitFor();
      assert.equal(await page.getByLabel("Lugar de referencia", { exact: true }).inputValue(), "Ciudad de Panamá");

      // Panel visual: medidor, factores en barras y cifras clave.
      await page.getByRole("heading", { name: /Nivel de estudio|Preparando el pre-diagnóstico/ }).first().waitFor();
      await page.locator(".terrain-factors li:not(.terrain-factor-skeleton)").first().waitFor({ timeout: 30000 });
      assert.ok(await page.locator(".terrain-factors li").count() >= 4);
      assert.equal(await page.locator(".terrain-stat").count(), 4);

      // Gráficas: cada tarjeta dibuja un lienzo de ECharts; las pendientes se miden solas.
      await page.locator('.terrain-viewport[data-map-settled="true"]').waitFor({ timeout: 45000 });
      await page.getByRole("heading", { name: "Actividad por distancia", exact: true }).waitFor();
      await page.locator("#chart-shaking ~ div canvas, .terrain-chart-card canvas").first().waitFor({ timeout: 30000 });
      await page.locator(".terrain-slope-heat > div").nth(8).waitFor({ timeout: 45000 });
      assert.equal(await page.locator(".terrain-slope-heat > div").count(), 9);
      assert.equal(await page.locator(".terrain-viewport").getAttribute("data-map-layer"), "activity", "medir pendientes en segundo plano no cambia la capa del mapa");
      await page.locator(".terrain-charts").screenshot({ path: `test-results/terrain/${width}-charts.png` });

      // Estudios como tarjetas: el detalle se abre al pulsar.
      const study = page.locator(".terrain-studies li").first();
      await study.locator("summary").click();
      assert.ok(await study.locator("details[open] p").first().isVisible());

      // El texto largo queda plegado; Savia no se ejecuta hasta abrirlo.
      assert.equal(await page.locator("#terrain-details[open]").count(), 0);
      assert.equal(aiCalls, 0);
      await page.getByRole("button", { name: "Ver análisis completo" }).click();
      await page.locator("#terrain-details[open]").waitFor();
      await page.locator(".terrain-construction").waitFor();

      const downloadPromise = page.waitForEvent("download");
      await page.getByRole("button", { name: "Datos JSON", exact: true }).click();
      const report = JSON.parse(await readFile(await (await downloadPromise).path(), "utf8"));
      assert.equal(report.status, "incompleta");
      assert.equal(report.province, "Panamá");

      // Coordenadas fuera de Panamá se rechazan con un mensaje.
      await page.getByText("Coordenadas exactas", { exact: true }).click();
      await page.getByLabel("Latitud", { exact: true }).fill("9.93");
      await page.getByLabel("Longitud", { exact: true }).fill("-84.09");
      await page.getByRole("button", { name: "Ubicar coordenadas", exact: true }).click();
      await page.getByRole("alert").getByText("El punto queda fuera", { exact: false }).waitFor();

      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
      assert.deepEqual(errors, []);
      await page.screenshot({ path: `test-results/terrain/${width}-page.png`, fullPage: true });
      console.log(`Terrenos ${width}px: panel visual, gráficas, pendientes automáticas, estudios, detalle plegado y exportación verificados`);
    } catch (error) {
      await page.screenshot({ path: `test-results/terrain/${width}-failure.png`, fullPage: true }).catch(() => {});
      throw error;
    } finally { await page.close(); }
  }
} finally { await browser.close(); }
