// Hecho por Claude · 2026-12-04 · Recorrido simple del paciente con Supabase simulado:
// elegir un archivo → «Explicar mi estudio» → explicación, sin pasos intermedios.
// También prueba el caso en que el informe no trae fecha (se pide solo eso).
// Uso: copiar app/ a una carpeta, reemplazar app/vendor/supabase.js por tests/ui/mock-supabase.js,
// servirla (python3 -m http.server 8765) y correr: node tests/ui/paciente_simple.mjs http://localhost:8765/app/ <pdf> <png> <carpeta>
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const [url, pdfPath, pngPath, out] = process.argv.slice(2);
const b = await chromium.launch();
const errors = [];
const ok = s => console.log('  OK:', s);
async function login() {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage(); p.on('pageerror', e => errors.push(e.message));
  await p.route(/fonts\.(googleapis|gstatic)/, r => r.abort());
  await p.goto(url); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.fill('#auth-email', 'paciente@ej.com'); await p.fill('#auth-pass', 'clave1234'); await p.click('button[type=submit]');
  await p.waitForTimeout(800);
  for (const c of await p.$$('input[type=checkbox]')) await c.check().catch(() => {});
  await p.click('button:has-text("Acepto")').catch(() => {}); await p.waitForTimeout(800);
  return p;
}
{ // PDF con fecha en el nombre: un solo toque después de elegirlo. La carga ya está en Inicio.
  const p = await login();
  await p.screenshot({ path: out + '/simple-0-inicio.png', fullPage: true });
  // Tocar la tarjeta abre directamente el selector de archivos del celular.
  const [pdfChooser] = await Promise.all([p.waitForEvent('filechooser'), p.click('text=Elegir un PDF')]);
  await pdfChooser.setFiles(pdfPath);
  await p.waitForSelector('.study-picked >> text=escaneo 18 11.pdf');
  ok('«Elegir un PDF» abre el selector y muestra el archivo elegido');
  await p.click('button:has-text("Explicar mi estudio")');
  await p.waitForSelector('text=sin revisión médica', { timeout: 15000 });
  ok('PDF → «Explicar mi estudio» → explicación, sin pantallas intermedias');
  await p.screenshot({ path: out + '/simple-1-explicado.png', fullPage: true });
}
{ // Foto sin fecha en el informe ni en el nombre: se pide solo la fecha.
  const p = await login();
  const [photoChooser] = await Promise.all([p.waitForEvent('filechooser'), p.click('text=Sacar una foto')]);
  await photoChooser.setFiles(pngPath);
  await p.waitForSelector('.study-picked-img');
  ok('«Sacar una foto» abre cámara/galería y muestra la vista previa');
  await p.screenshot({ path: out + '/simple-1b-vista-previa.png', fullPage: true });
  await p.click('button:has-text("Explicar mi estudio")');
  await p.waitForSelector('text=el informe no dice la fecha', { timeout: 15000 });
  if (!await p.$eval('.study-data-panel', d => d.open)) throw new Error('El panel de datos debería abrirse para elegir la fecha');
  ok('sin fecha: Chely lee el estudio y pide solo la fecha, con el panel abierto');
  await p.screenshot({ path: out + '/simple-2-falta-fecha.png', fullPage: true });
}
if (errors.length) { console.log('ERRORES:', errors); process.exit(1); }
console.log('RECORRIDO SIMPLE OK');
await b.close();
