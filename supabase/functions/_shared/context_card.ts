// Hecho por Claude · 2026-12-04 · Ficha de contexto por paciente.
// En vez de mandarle a la IA todos los estudios anteriores (hasta 150), se le manda una ficha
// corta con los valores y hallazgos ya resumidos + solo los estudios que todavía no están en la ficha.
// Lógica pura (sin Deno ni SDK) para poder probarla con Node: tests/ia/context_card.test.mjs

export const MAX_CARD_CHARS = 12000; // Igual que el CHECK de la tabla patient_context_cards.

export interface StoredCard {
  card: string;
  study_hashes: Record<string, string>; // id del estudio -> sha256 de su report_text
}
export interface PreviousStudy {
  id: string;
  title: string;
  study_date: string;
  report_text: string | null;
  lab_values?: unknown;
}
export interface ContextPlan {
  mode: "ficha" | "completo";
  /** Motivo legible del modo elegido (solo para registros técnicos, sin datos médicos). */
  reason: "sin_ficha" | "ficha_valida" | "ficha_desactualizada";
  card: string | null;
  /** La ficha ya incluye el informe actual (por ejemplo, al volver a explicarlo). */
  cardIncludesCurrent: boolean;
  /** Estudios anteriores que hay que mandar completos (todos, o solo los que no están en la ficha). */
  pending: PreviousStudy[];
  /** Huellas de la ficha vigente (vacío si no se usa ficha). */
  baseHashes: Record<string, string>;
  /** Huella de cada estudio anterior con texto. */
  previousHashes: Record<string, string>;
  currentHash: string;
}

export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest)).map((x) => x.toString(16).padStart(2, "0")).join("");
}

const hasText = (s: { report_text: string | null }) => Boolean(String(s.report_text || "").trim());

/**
 * Decide si la ficha guardada sirve. Sirve solo si cada estudio que dice incluir
 * sigue existiendo, sigue visible para el paciente y tiene exactamente el mismo texto.
 * Si no sirve, se vuelve al modo anterior (todos los estudios) y se rearma la ficha.
 */
export async function planContext(
  stored: StoredCard | null,
  previous: PreviousStudy[],
  current: { id: string; report_text: string },
): Promise<ContextPlan> {
  const withText = previous.filter(hasText);
  const previousHashes: Record<string, string> = {};
  for (const s of withText) previousHashes[s.id] = await sha256Hex(String(s.report_text));
  const currentHash = await sha256Hex(current.report_text);

  const full = (reason: ContextPlan["reason"]): ContextPlan => ({
    mode: "completo", reason, card: null, cardIncludesCurrent: false,
    pending: withText, baseHashes: {}, previousHashes, currentHash,
  });

  if (!stored || !String(stored.card || "").trim() || !stored.study_hashes || typeof stored.study_hashes !== "object") {
    return full("sin_ficha");
  }
  const ids = Object.keys(stored.study_hashes);
  if (!ids.length) return full("ficha_desactualizada");
  let includesCurrent = false;
  for (const id of ids) {
    const expected = stored.study_hashes[id];
    if (id === current.id) {
      if (expected !== currentHash) return full("ficha_desactualizada");
      includesCurrent = true;
      continue;
    }
    if (previousHashes[id] !== expected) return full("ficha_desactualizada");
  }
  return {
    mode: "ficha", reason: "ficha_valida", card: stored.card, cardIncludesCurrent: includesCurrent,
    pending: withText.filter((s) => !(s.id in stored.study_hashes)),
    baseHashes: { ...stored.study_hashes }, previousHashes, currentHash,
  };
}

/** Huellas de la ficha nueva: la anterior + los estudios que se mandaron completos + el actual. */
export function nextHashes(plan: ContextPlan, usedPendingIds: string[], currentId: string): Record<string, string> {
  const out: Record<string, string> = { ...plan.baseHashes };
  for (const id of usedPendingIds) if (plan.previousHashes[id]) out[id] = plan.previousHashes[id];
  out[currentId] = plan.currentHash;
  return out;
}

/** Ficha devuelta por la IA lista para guardar, o null si no sirve (vacía o demasiado larga). */
export function cleanCard(value: unknown): string | null {
  const text = String(value ?? "").replace(/\r\n/g, "\n").trim();
  if (text.length < 20 || text.length > MAX_CARD_CHARS) return null;
  return text;
}

// Hecho por Claude · 2026-12-04 · Control de números de una ficha armada por el servidor (Qwen).
// Un modelo local puede copiar mal un valor (112 en vez de 121). Cada número de la ficha tiene que
// aparecer en los informes o en las fechas de los estudios incluidos; si no, la ficha se descarta.
const NUMBER = /\d+(?:[.,]\d+)*/g;
function normalizeNumber(raw: string): string[] {
  const out = new Set<string>();
  const add = (s: string) => { const n = Number(s); if (Number.isFinite(n)) out.add(String(n)); };
  add(raw.replace(/,/g, "."));                       // 12,9 → 12.9 · 12.900 → 12.9
  add(raw.replace(/\./g, "").replace(/,/g, "."));    // 12.900 como miles → 12900 · 1.234,5 → 1234.5
  add(raw.replace(/,/g, ""));                        // 12,900 como miles → 12900
  return [...out];
}
export function unknownNumbers(card: string, sources: string[]): string[] {
  const known = new Set<string>();
  for (const src of sources) for (const m of src.match(NUMBER) ?? []) for (const n of normalizeNumber(m)) known.add(n);
  const unknown: string[] = [];
  for (const m of card.match(NUMBER) ?? []) {
    if (!normalizeNumber(m).some((n) => known.has(n))) unknown.push(m);
  }
  return unknown;
}
