// Graba el vídeo tutorial de Alertas con la web real (Playwright).
// Salida: <dir>/video.webm, <dir>/poster.jpg y <dir>/chapters.json (segundo de inicio de cada paso).
import { mkdir, rename, writeFile } from "node:fs/promises";
const { chromium } = await import(process.env["TUTORIAL_BROWSER_MODULE"] ?? "playwright");
const origin = process.env["TUTORIAL_ORIGIN"] ?? "http://localhost:3000";
const out = process.env["TUTORIAL_OUT"] ?? "test-results/tutorial";
await mkdir(out, { recursive: true });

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

async function say(title, detail = "", chapter = null) {
  await overlay();
  // El primer capítulo empieza en 0:00 (incluye la carga inicial de la página).
  if (chapter) chapters.push({ t: chapters.length ? Math.round((Date.now() - started) / 100) / 10 : 0, label: chapter });
  await page.evaluate(([t, d]) => {
    const el = document.getElementById("tour-caption");
    el.innerHTML = ""; el.append(t);
    if (d) { const s = document.createElement("small"); s.textContent = d; el.append(s); }
    el.style.opacity = "1";
  }, [title, detail]);
  await wait(1600);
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
  await wait(800);
  await say("Cómo configurar las alertas de Telúrica", "Un minuto, paso a paso", "Introducción");
  await say("1. Abre «Alertas» en el menú de arriba", "", "Abrir Alertas");
  await point(page.getByRole("navigation").getByRole("link", { name: "Alertas", exact: true }).first());
  await page.waitForURL(/\/alertas/);
  await page.locator('[data-tour="master-switch"]').waitFor();
  await wait(600);

  await say("2. Activa las alertas con el interruptor principal", "Funcionan mientras la web está abierta, aunque sea en otra pestaña", "Activar alertas");
  await point(page.locator('[data-tour="master-switch"]'));
  await wait(800);
  await page.screenshot({ path: `${out}/poster.jpg`, type: "jpeg", quality: 82 });

  await say("3. Elige el tipo de sonido", "Campana, Pulso o Sirena: al elegirlo, suena una muestra", "Elegir el sonido");
  await point(page.locator('[data-tour="style-pulso"]'));
  await say("Ajusta el volumen", "Usa la barra o las flechas del teclado");
  const volume = page.locator('[data-tour="volume"] input');
  await point(volume, { click: false });
  for (let i = 0; i < 4; i++) { await page.keyboard.press("ArrowRight"); await wait(180); }
  await wait(500);

  await say("4. Escucha cómo suena cada nivel", "Leve, moderado o fuerte: sube con la magnitud del sismo", "Niveles de sonido");
  await point(page.locator('[data-tour="level-fuerte"]'));
  await wait(1200);

  await say("5. Permite la notificación del sistema", "El navegador te pedirá permiso la primera vez", "Notificación del sistema");
  await point(page.locator('[data-tour="browser"]').getByRole("switch"));
  await wait(900);

  await say("6. Elige de qué sismos quieres aviso", "Añade una regla con un toque", "Crear una regla");
  await point(page.locator('[data-tour="presets"] button').first());
  await wait(900);
  const rule = page.locator('[data-tour="rule"]').last();
  await say("7. Ajusta la magnitud mínima", "La vista previa te dice cuántas veces habría avisado la última semana", "Ajustar la magnitud");
  const mag = rule.locator('input[type="range"]');
  await point(mag, { click: false });
  for (let i = 0; i < 2; i++) { await page.keyboard.press("ArrowLeft"); await wait(500); }
  await point(rule.locator('[data-tour="rule-preview"]'), { click: false });
  await wait(1200);

  await say("8. Pulsa «Probar alerta» para comprobar que todo funciona", "Verás el aviso, oirás el sonido y llegará la notificación", "Probar la alerta");
  await point(page.locator('[data-tour="test"] button'));
  await wait(2600);

  await say("¡Listo! Deja Telúrica abierta y te avisaremos", "Recuerda: no es un aviso oficial. Para evacuación, sigue a SINAPROC", "Listo");
  await wait(2200);
} finally {
  const video = page.video();
  await context.close();
  if (video) await rename(await video.path(), `${out}/video.webm`);
  await writeFile(`${out}/chapters.json`, JSON.stringify(chapters, null, 2) + "\n");
  await browser.close();
  console.log(`Tutorial grabado: ${chapters.length} capítulos, ${((Date.now() - started) / 1000).toFixed(1)} s`);
}
