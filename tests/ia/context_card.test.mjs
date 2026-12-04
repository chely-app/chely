// Hecho por Claude · 2026-12-04 · Prueba la decisión "ficha o todos los estudios" (sin IA ni red).
// Uso: node tests/ia/context_card.test.mjs <ruta a context_card.js compilado>
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";

const [mod] = process.argv.slice(2);
const { planContext, nextHashes, cleanCard, sha256Hex, unknownNumbers } = await import(pathToFileURL(mod).href);
const ok = (name) => console.log("  OK:", name);

const prev = [
  { id: "a", title: "Análisis 1", study_date: "2026-01-01", report_text: "Glucemia 98" },
  { id: "b", title: "Análisis 2", study_date: "2026-05-01", report_text: "Glucemia 105" },
  { id: "c", title: "Sin leer", study_date: "2026-06-01", report_text: "" },
];
const current = { id: "x", report_text: "Glucemia 112" };
const h = async (t) => sha256Hex(t);

{ const p = await planContext(null, prev, current);
  assert.equal(p.mode, "completo"); assert.equal(p.reason, "sin_ficha");
  assert.deepEqual(p.pending.map(s => s.id), ["a", "b"]); ok("sin ficha: manda todos los estudios con texto"); }

{ const stored = { card: "VALORES: Glucemia 98", study_hashes: { a: await h("Glucemia 98") } };
  const p = await planContext(stored, prev, current);
  assert.equal(p.mode, "ficha"); assert.equal(p.card, stored.card);
  assert.deepEqual(p.pending.map(s => s.id), ["b"]); ok("ficha vigente: manda solo lo que falta (incluye estudios viejos cargados después)");
  const next = nextHashes(p, ["b"], "x");
  assert.deepEqual(Object.keys(next).sort(), ["a", "b", "x"]); assert.equal(next.x, await h("Glucemia 112")); ok("la ficha nueva suma los estudios enviados y el actual"); }

{ const stored = { card: "VALORES: Glucemia 97", study_hashes: { a: await h("Glucemia 97") } };
  const p = await planContext(stored, prev, current);
  assert.equal(p.mode, "completo"); assert.equal(p.reason, "ficha_desactualizada"); ok("texto cambiado: vuelve a mandar todo"); }

{ const stored = { card: "VALORES", study_hashes: { a: await h("Glucemia 98"), z: "borrado" } };
  const p = await planContext(stored, prev, current);
  assert.equal(p.mode, "completo"); ok("estudio borrado o no visible: vuelve a mandar todo"); }

{ const stored = { card: "VALORES", study_hashes: { a: await h("Glucemia 98"), b: await h("Glucemia 105"), x: await h("Glucemia 112") } };
  const p = await planContext(stored, prev, current);
  assert.equal(p.mode, "ficha"); assert.equal(p.cardIncludesCurrent, true); assert.equal(p.pending.length, 0); ok("volver a explicar el mismo estudio usa la ficha");
  const changed = await planContext(stored, prev, { id: "x", report_text: "Glucemia 113" });
  assert.equal(changed.mode, "completo"); ok("si se corrigió el texto del actual, se rearma"); }

{ assert.equal(cleanCard(""), null); assert.equal(cleanCard("x".repeat(12001)), null);
  assert.equal(cleanCard("  VALORES: Glucemia 98 mg/dL  \r\n"), "VALORES: Glucemia 98 mg/dL"); ok("ficha vacía o demasiado larga no se guarda"); }

{ // Hecho por Claude · 2026-12-04 · control de números de fichas del servidor.
  const fuentes = ["Glucemia 112 mg/dL (70 - 100). Hemoglobina 12,9 g/dL. Plaquetas 245.000 /mm3", "2026-10-01"];
  assert.deepEqual(unknownNumbers("Glucemia (mg/dL; 70-100): 2026-10-01 112. Hb 12.9. Plaquetas 245000", fuentes), []); ok("acepta números copiados bien, con coma o punto");
  assert.deepEqual(unknownNumbers("Glucemia: 2026-10-01 121", fuentes), ["121"]); ok("detecta un valor mal copiado (121 en vez de 112)");
  assert.deepEqual(unknownNumbers("Hemoglobina 13,1", fuentes), ["13,1"]); ok("detecta un decimal inventado"); }
console.log("TODAS LAS PRUEBAS DE LA FICHA PASARON");
