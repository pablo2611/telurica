// Graba el vídeo tutorial de Alertas con la web real (Playwright).
// Salida: <dir>/video.webm, <dir>/poster.jpg y <dir>/timeline.json (inicio y duración de cada frase narrada).
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
const { chromium } = await import(process.env["TUTORIAL_BROWSER_MODULE"] ?? "playwright");
const origin = process.env["TUTORIAL_ORIGIN"] ?? "http://localhost:3000";
const out = process.env["TUTORIAL_OUT"] ?? "test-results/tutorial";
await mkdir(out, { recursive: true });
// Guion narrado. El flujo de CI añade `ms` (duración de cada frase de voz); sin ella se estima por longitud.
const narration = JSON.parse(await readFile(process.env["TUTORIAL_NARRATION"] ?? new URL("./alert-tutorial-narration.json", import.meta.url), "utf8"));
const step = Object.fromEntries(narration.map((n) => [n.id, n]));

for (let attempt = 0; attempt < 60; attempt++) {
  try { if ((await fetch(origin + "/alertas")).ok) break; } catch { /* servidor arrancando */ }
  await new Promise((r) => setTimeout(r, 500));
}

const size = { width: 1280, height: 720 };
const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
const context = await browser.newContext({ viewport: size, deviceScaleFactor: 1, recordVideo: { dir: out, size }, locale: "es-PA", timezoneId: "America/Panama", colorScheme: "dark" });
await context.grantPermissions(["notifications"], { origin });
const page = await context.newPage();
const started = Date.now();
const chapters = [];
const wait = (ms) => page.waitForTimeout(ms);

// Subtítulo y cursor visibles en el vídeo. Sobreviven a la navegación interna (la web es SPA).
async function overlay() {
  await page.evaluate(() => {
    if (document.getElementById("tour-caption")) return;
    const style = document.createElement("style");
    style.textContent = `
      #tour-caption{position:fixed;left:50%;bottom:28px;transform:translateX(-50%);z-index:2147483646;max-width:min(90vw,980px);padding:14px 22px;border-radius:16px;
        background:rgba(6,16,20,.92);color:#fff;font:600 24px/1.35 system-ui,sans-serif;text-align:center;box-shadow:0 12px 40px rgba(0,0,0,.5);border:1px solid rgba(255,255,255,.18);transition:opacity .25s}
      #tour-caption small{display:block;margin-top:4px;font:500 17px/1.3 system-ui,sans-serif;color:#9eeaf0}
      #tour-cursor{position:fixed;left:640px;top:360px;z-index:2147483647;width:26px;height:26px;margin:-13px 0 0 -13px;border-radius:50%;pointer-events:none;
        background:rgba(255,255,255,.95);border:3px solid #22d3ee;box-shadow:0 0 0 6px rgba(34,211,238,.25);transition:left .7s cubic-bezier(.22,1,.36,1),top .7s cubic-bezier(.22,1,.36,1),transform .15s}
      #tour-cursor.down{transform:scale(.7)}
      .tour-ring{outline:3px solid #22d3ee!important;outline-offset:4px!important;border-radius:12px}`;
    document.head.append(style);
    const caption = document.createElement("div"); caption.id = "tour-caption"; caption.style.opacity = "0";
    const cursor = document.createElement("div"); cursor.id = "tour-cursor";
    document.body.append(caption, cursor);
  });
}

let current = null;
/** Empieza un paso: muestra el subtítulo y anota el instante exacto para la voz y los capítulos. */
async function begin(id) {
  await finish();
  await overlay();
  const n = step[id];
  current = { id, start: (Date.now() - started) / 1000, ms: n.ms ?? Math.max(2200, n.say.length * 62) };
  chapters.push({ id, t: Math.round(current.start * 10) / 10, label: n.chapter, caption: n.caption, say: n.say, ms: current.ms });
  await page.evaluate((t) => {
    const el = document.getElementById("tour-caption");
    el.textContent = t; el.style.opacity = "1";
  }, n.caption);
  await wait(500);
}
/** Espera a que termine la frase narrada del paso (más una pausa breve). */
async function finish() {
  if (!current) return;
  const end = current.start * 1000 + current.ms + 450;
  const left = end - (Date.now() - started);
  if (left > 0) await wait(left);
  current = null;
}

/** Lleva el cursor al elemento, lo resalta y hace clic (o solo lo enfoca). */
async function point(locator, { click = true } = {}) {
  await locator.scrollIntoViewIfNeeded();
  await wait(350);
  const box = await locator.boundingBox();
  if (!box) throw new Error("Elemento del tutorial no visible");
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  await page.evaluate(([cx, cy]) => { const c = document.getElementById("tour-cursor"); c.style.left = `${cx}px`; c.style.top = `${cy}px`; }, [x, y]);
  await locator.evaluate((el) => el.classList.add("tour-ring"));
  await wait(900);
  if (click) {
    await page.evaluate(() => document.getElementById("tour-cursor").classList.add("down"));
    await page.mouse.click(x, y);
    await wait(150);
    await page.evaluate(() => document.getElementById("tour-cursor").classList.remove("down"));
  } else await locator.focus();
  await wait(700);
  await locator.evaluate((el) => el.classList.remove("tour-ring")).catch(() => {});
}

try {
  await page.goto(origin + "/resumen", { waitUntil: "networkidle" }).catch(() => page.goto(origin + "/resumen"));
  await wait(600);
  await begin("intro");

  await begin("open");
  await point(page.getByRole("navigation").getByRole("link", { name: "Alertas", exact: true }).first());
  await page.waitForURL(/\/alertas/);
  await page.locator('[data-tour="master-switch"]').waitFor();

  await begin("master");
  await point(page.locator('[data-tour="master-switch"]'));
  await page.screenshot({ path: `${out}/poster.jpg`, type: "jpeg", quality: 85 });

  await begin("style");
  await point(page.locator('[data-tour="style-campana"]'), { click: false });
  await point(page.locator('[data-tour="style-pulso"]'));

  await begin("volume");
  const volume = page.locator('[data-tour="volume"] input');
  await point(volume, { click: false });
  for (let i = 0; i < 4; i++) { await page.keyboard.press("ArrowRight"); await wait(220); }

  await begin("levels");
  await point(page.locator('[data-tour="level-leve"]'));
  await point(page.locator('[data-tour="level-fuerte"]'));

  await begin("browser");
  await point(page.locator('[data-tour="browser"]').getByRole("switch"));

  await begin("rule");
  await point(page.locator('[data-tour="presets"] button').first());

  await begin("magnitude");
  const rule = page.locator('[data-tour="rule"]').last();
  await point(rule.locator('input[type="range"]'), { click: false });
  for (let i = 0; i < 2; i++) { await page.keyboard.press("ArrowLeft"); await wait(500); }
  await point(rule.locator('[data-tour="rule-preview"]'), { click: false });

  await begin("test");
  await point(page.locator('[data-tour="test"] button'));

  await begin("done");
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "smooth" }));
  await finish();
  await wait(800);
} finally {
  const video = page.video();
  await context.close();
  if (video) await rename(await video.path(), `${out}/video.webm`);
  await writeFile(`${out}/timeline.json`, JSON.stringify(chapters, null, 2) + "\n");
  await browser.close();
  console.log(`Tutorial grabado: ${chapters.length} capítulos, ${((Date.now() - started) / 1000).toFixed(1)} s`);
}
