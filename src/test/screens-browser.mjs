// Capturas de revisión visual: todas las rutas en 5 anchos + auditoría de desbordes y controles pequeños.
// Uso en CI: SCREENS_BROWSER_MODULE=/ruta/playwright/index.mjs node src/test/screens-browser.mjs
import { mkdir, writeFile } from "node:fs/promises";
const { chromium } = await import(process.env["SCREENS_BROWSER_MODULE"] ?? "playwright");
const origin = process.env["SCREENS_ORIGIN"] ?? "http://localhost:3000";
const out = "test-results/screens";
await mkdir(out, { recursive: true });
for (let i = 0; i < 60; i++) { try { if ((await fetch(origin + "/resumen")).ok) break; } catch { /* arrancando */ } await new Promise((r) => setTimeout(r, 500)); }

const routes = ["resumen", "monitor", "terrenos", "tectonica", "historial", "analisis", "alertas", "savia", "educacion", "fuentes"];
const widths = [[375, 812], [768, 1024], [1024, 768], [1280, 800], [1440, 900], [1920, 1000]];
const audit = () => {
  const W = innerWidth, over = [], small = [];
  const clipped = (el) => { for (let p = el.parentElement; p; p = p.parentElement) { const s = getComputedStyle(p); if (/(auto|scroll|hidden|clip)/.test(s.overflowX)) return true; } return false; };
  for (const el of document.querySelectorAll("main *, header *, footer *")) {
    const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
    const s = getComputedStyle(el); if (s.visibility === "hidden" || s.display === "none" || s.position === "fixed") continue;
    if ((r.right > W + 1 || r.left < -1) && !clipped(el)) over.push(`${el.tagName.toLowerCase()}.${String(el.className).split(" ").slice(0, 2).join(".")} ${Math.round(r.left)}→${Math.round(r.right)}`);
  }
  if (W < 1024) for (const el of document.querySelectorAll("main button, main select, main input, main [role=tab], header a, nav a, nav button")) {
    const r = el.getBoundingClientRect(); if (!r.width) continue; const s = getComputedStyle(el); if (s.display === "none" || s.visibility === "hidden") continue;
    if (r.height < 32 || r.width < 32) small.push(`${el.tagName.toLowerCase()} ${Math.round(r.width)}x${Math.round(r.height)} "${(el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 24)}"`);
  }
  return { width: W, documentWidth: document.documentElement.scrollWidth, overflow: [...new Set(over)].slice(0, 10), smallTargets: small.slice(0, 10) };
};
const report = [];
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
try {
  for (const [w, h] of widths) {
    const page = await browser.newPage({ viewport: { width: w, height: h }, reducedMotion: "reduce" });
    const errors = []; page.on("pageerror", (e) => errors.push(e.message));
    for (const route of routes) {
      errors.length = 0;
      try {
        await page.goto(`${origin}/${route}`, { waitUntil: "domcontentloaded", timeout: 45000 });
        await page.waitForTimeout(route === "monitor" || route === "terrenos" || route === "resumen" ? 9000 : 3500);
        const a = await page.evaluate(audit);
        await page.screenshot({ path: `${out}/${route}-${w}.png` });
        if (w === 375 || w === 1440) await page.screenshot({ path: `${out}/${route}-${w}-full.png`, fullPage: true });
        report.push({ route, ...a, errors: [...errors] });
      } catch (e) { report.push({ route, width: w, failed: String(e) }); }
    }
    // Estudio de terreno abierto (pestaña Evaluación)
    try {
      await page.goto(`${origin}/terrenos`, { waitUntil: "domcontentloaded" });
      await page.getByRole("tab", { name: "Evaluación", exact: true }).click();
      await page.getByRole("heading", { name: /Estudio ampliado|Estudio reforzado|Estudio estándar|Datos incompletos/ }).first().waitFor({ timeout: 40000 });
      await page.waitForTimeout(2500);
      await page.screenshot({ path: `${out}/terrenos-estudio-${w}.png`, fullPage: true });
    } catch (e) { report.push({ route: "terrenos-estudio", width: w, failed: String(e) }); }
    await page.close();
  }
} finally { await browser.close(); }
await writeFile(`${out}/audit.json`, JSON.stringify(report, null, 2));
const bad = report.filter((r) => r.failed || (r.overflow && r.overflow.length) || (r.errors && r.errors.length));
console.log(JSON.stringify(bad, null, 1));
console.log(`Rutas revisadas: ${report.length}. Con problemas: ${bad.length}.`);
