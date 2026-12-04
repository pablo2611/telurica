import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
const { chromium } = await import(process.env["TERRAIN_BROWSER_MODULE"] ?? "playwright");
const origin = process.env["TERRAIN_ORIGIN"] ?? "http://localhost:3000";
await mkdir("test-results/terrain", { recursive: true });
for (let attempt = 0; attempt < 40; attempt++) {
  try { if ((await fetch(origin + "/terrenos")).ok) break; } catch { /* server starting */ }
  await new Promise(resolve => setTimeout(resolve, 500));
}
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
try {
  for (const width of [390, 1024, 1366]) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce", acceptDownloads: true });
    const errors = [];
    let aiCalls = 0;
    const satelliteLevels = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("request", request => { const tile = request.url().match(/World_Imagery\/MapServer\/tile\/(\d+)\//); if (tile) satelliteLevels.push(Number(tile[1])); if (request.method() === "POST" && request.url().endsWith("/api/chat")) aiCalls++; });
    await page.goto(origin + "/terrenos", { waitUntil: "domcontentloaded" });
    await page.getByRole("heading", { name: "Antes de construir, conoce el lugar." }).waitFor();
    await page.getByRole("button", { name: "Boquete Montaña", exact: true }).click();
    await page.getByRole("heading", { name: "Chiriquí", exact: true }).waitFor();
    await page.locator(".terrain-readout").nth(1).locator("strong").filter({ hasText: /^[0-9.]+°$/ }).waitFor({ timeout: 25000 });
    await page.getByText("Vista desde arriba · norte arriba", { exact: true }).waitFor();
    const viewport = page.locator(".terrain-viewport");
    await page.locator('.terrain-viewport[data-map-settled="true"]').waitFor({ timeout: 45000 });
    assert.equal(await viewport.getAttribute("data-camera-pitch"), "0");
    assert.equal(await viewport.getAttribute("data-camera-bearing"), "0");
    await viewport.screenshot({ path: `test-results/terrain/${width}-rural.png` });
    await page.getByRole("button", { name: "Cercanía a fallas", exact: true }).click();
    await page.locator(".terrain-map-section > .terrain-legend li").filter({ hasText: "Línea discontinua" }).waitFor();
    await page.getByRole("button", { name: "Inclinación del suelo", exact: true }).click();
    await page.locator(".terrain-slope-matrix > div").nth(8).waitFor({ timeout: 45000 });
    assert.equal(await page.locator(".terrain-slope-matrix > div").count(), 9);
    await page.getByRole("button", { name: "Sin colores", exact: true }).click();
    assert.equal(await page.locator(".terrain-map-section > .terrain-legend").count(), 0);
    assert.equal(await viewport.locator(".terrain-legend, .terrain-map-actions, .terrain-cell-detail").count(), 0);
    await page.getByLabel("Latitud", { exact: true }).fill("9.93");
    await page.getByLabel("Longitud", { exact: true }).fill("-84.09");
    await page.getByRole("button", { name: "Ubicar coordenadas", exact: true }).click();
    await page.getByRole("alert").getByText("El punto queda fuera", { exact: false }).waitFor();
    await page.getByRole("button", { name: "Ciudad de Panamá Ciudad", exact: true }).click();
    await page.getByRole("heading", { name: "Panamá", exact: true }).waitFor();
    assert.equal(await page.getByRole("button", { name: "Huellas de edificios", exact: true }).getAttribute("aria-pressed"), "true");
    await page.getByRole("button", { name: "Acercar al punto", exact: true }).click();
    await page.waitForFunction(() => document.querySelector(".terrain-viewport")?.getAttribute("data-camera-zoom") === "16");
    assert.equal(await viewport.getAttribute("data-camera-pitch"), "0");
    assert.equal(await viewport.getAttribute("data-camera-bearing"), "0");
    await page.getByRole("button", { name: "Calles", exact: true }).click();
    await page.getByRole("button", { name: "Satélite", exact: true }).click();
    await page.locator('.terrain-viewport[data-map-settled="true"]').waitFor({ timeout: 45000 });
    assert.ok(satelliteLevels.every(level => level <= 16));
    await viewport.screenshot({ path: `test-results/terrain/${width}-city.png` });
    await page.emulateMedia({ media: "print" });
    assert.equal(await page.locator(".terrain-workspace").isVisible(), false);
    assert.equal(await page.locator(".terrain-report").isVisible(), true);
    await page.emulateMedia({ media: "screen" });
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Datos JSON", exact: true }).click();
    const download = await downloadPromise;
    const report = JSON.parse(await readFile(await download.path(), "utf8"));
    assert.equal(report.status, "incompleta");
    assert.equal(report.location.longitude, -79.518);
    assert.equal(report.province, "Panamá");
    assert.ok(report.pending.length >= 4);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    await page.getByText("Ver ficha técnica, estudios y fuentes", { exact: true }).click();
    await page.getByRole("link", { name: "Preparar una consulta con Savia", exact: true }).click();
    assert.match(await page.getByLabel("Tu pregunta sobre Panamá", { exact: true }).inputValue(), /estudios necesarios antes de construir/);
    assert.equal(aiCalls, 0);
    assert.deepEqual(errors, []);
    console.log(`Terrenos ${width}px: vista cenital fija, indicadores, leyendas, nueve pendientes, contornos, coordenadas, exportación, consulta voluntaria de IA y ausencia de desbordamiento verificados`);
    await page.close();
  }
} finally { await browser.close(); }
