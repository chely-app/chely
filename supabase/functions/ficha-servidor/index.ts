// Hecho por Claude · 2026-12-04 · Función "ficha-servidor": el servidor Debian (Qwen) arma y actualiza
// la ficha de contexto de los pacientes, sin costo de API.
//
// Seguridad:
// - Solo responde a quien presente el token del servidor en "x-chely-servidor". En Supabase se guarda
//   SOLO su huella SHA-256 (secreto CHELY_SERVER_TOKEN_SHA256); el token vive únicamente en Debian.
// - Entrega un paciente por pedido, con los estudios que el PACIENTE puede ver (RLS studies_patient_select).
// - Al guardar, recalcula todo desde la base: no confía en las huellas ni en los textos que manda Debian.
//   Cada número de la ficha tiene que estar en los informes incluidos; si no, la ficha se descarta.
// - Nunca escribe texto médico en los registros.
import { json, fail, serviceClient } from "../_shared/http.ts";
import { cleanCard, sha256Hex, unknownNumbers } from "../_shared/context_card.ts";

const MIN_CONTEXT_CHARS = 30000; // Igual que CARD_MIN_CONTEXT_CHARS de la función "ia".
const MAX_STUDIES = 150;         // Igual que MAX_CONTEXT_STUDIES de la función "ia".
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;

function sameText(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function authorized(req: Request): Promise<boolean> {
  const expected = (Deno.env.get("CHELY_SERVER_TOKEN_SHA256") || "").trim().toLowerCase();
  const token = req.headers.get("x-chely-servidor") || "";
  if (!/^[a-f0-9]{64}$/.test(expected) || token.length < 32) return false;
  return sameText(await sha256Hex(token), expected);
}

type Admin = ReturnType<typeof serviceClient>;
interface VisibleStudy { id: string; title: string; study_date: string; report_text: string }

// Estudios con texto que el paciente puede ver, igual que los "antecedentes" de la función "ia".
async function visibleStudies(admin: Admin, patientId: string): Promise<VisibleStudy[]> {
  const { data, error } = await admin.from("studies")
    .select("id,title,study_date,report_text,self_uploaded,status")
    .eq("patient_id", patientId)
    .order("study_date", { ascending: false }).limit(MAX_STUDIES);
  if (error) throw new Error("estudios");
  return (data || [])
    .filter((s) => (s.self_uploaded || s.status === "publicado") && String(s.report_text || "").trim())
    .map((s) => ({ id: s.id, title: s.title, study_date: s.study_date, report_text: String(s.report_text) }));
}

async function registerFailure(admin: Admin, patientId: string, reason: string) {
  const { data } = await admin.from("patient_context_card_failures").select("failures").eq("patient_id", patientId).maybeSingle();
  await admin.from("patient_context_card_failures").upsert({
    patient_id: patientId, failures: (data?.failures || 0) + 1, last_reason: reason.slice(0, 200),
    failed_at: new Date().toISOString(),
  }, { onConflict: "patient_id" });
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return fail("Método no permitido.", 405);
  if (!await authorized(req)) return fail("No autorizado.", 401);
  let body: { action?: string; patient_id?: string; card?: string; study_hashes?: Record<string, string>; base_updated_at?: string | null };
  try { body = await req.json(); } catch { return fail("Pedido inválido."); }
  if (body.action === "ping") return json({ ok: true }); // Para que el instalador compruebe el token.
  const admin = serviceClient();
  try {
    if (body.action === "pendiente") {
      const { data: patientId, error } = await admin.rpc("chely_context_card_next", { p_min_chars: MIN_CONTEXT_CHARS });
      if (error) return fail("No se pudo buscar trabajo.", 503);
      if (!patientId) return json({ trabajo: null });
      const { data: card } = await admin.from("patient_context_cards")
        .select("card,study_hashes,updated_at").eq("patient_id", patientId).maybeSingle();
      const studies = await visibleStudies(admin, patientId);
      const included = new Set(Object.keys(card?.study_hashes || {}));
      const pending = studies.filter((s) => !included.has(s.id)).reverse(); // del más viejo al más nuevo
      const withHashes = await Promise.all(pending.map(async (s) => ({ ...s, hash: await sha256Hex(s.report_text) })));
      console.log("ficha-servidor: trabajo entregado", "estudios_nuevos", withHashes.length, "con_ficha", Boolean(card));
      return json({
        trabajo: {
          patient_id: patientId,
          base: card ? { card: card.card, study_hashes: card.study_hashes, updated_at: card.updated_at } : null,
          estudios: withHashes,
        },
      });
    }

    if (body.action === "guardar") {
      const patientId = String(body.patient_id || "");
      if (!UUID.test(patientId)) return fail("Paciente inválido.");
      const card = cleanCard(body.card);
      if (!card) return fail("Ficha vacía o demasiado larga.");
      const sent = body.study_hashes && typeof body.study_hashes === "object" ? body.study_hashes : {};
      const ids = Object.keys(sent);
      if (!ids.length || ids.some((id) => !UUID.test(id))) return fail("Lista de estudios inválida.");

      // 1) La ficha de base no cambió mientras Debian trabajaba (por ejemplo, la armó Claude).
      const { data: current } = await admin.from("patient_context_cards")
        .select("study_hashes,updated_at").eq("patient_id", patientId).maybeSingle();
      const baseNow = current?.updated_at ?? null;
      const baseThen = body.base_updated_at ?? null;
      if ((baseNow === null) !== (baseThen === null) || (baseNow && baseThen && new Date(baseNow).getTime() !== new Date(baseThen).getTime())) {
        return json({ guardada: false, motivo: "La ficha cambió mientras se armaba. Se vuelve a intentar." }, 409);
      }
      // 2) Debe incluir todo lo que ya tenía la ficha anterior.
      for (const id of Object.keys(current?.study_hashes || {})) {
        if (!(id in sent)) return json({ guardada: false, motivo: "Falta un estudio de la ficha anterior." }, 409);
      }
      // 3) Cada estudio sigue visible y con el mismo texto que leyó Debian (huellas recalculadas acá).
      const studies = await visibleStudies(admin, patientId);
      const byId = new Map(studies.map((s) => [s.id, s]));
      const hashes: Record<string, string> = {};
      for (const id of ids) {
        const s = byId.get(id);
        if (!s) return json({ guardada: false, motivo: "Un estudio ya no está disponible." }, 409);
        const h = await sha256Hex(s.report_text);
        if (h !== sent[id]) return json({ guardada: false, motivo: "Un estudio cambió mientras se armaba la ficha." }, 409);
        hashes[id] = h;
      }
      // 4) Control de números contra los informes y las fechas de los estudios incluidos.
      const sources = ids.map((id) => { const s = byId.get(id)!; return s.report_text + "\n" + s.study_date + "\n" + s.title; });
      const unknown = unknownNumbers(card, sources);
      if (unknown.length) {
        await registerFailure(admin, patientId, "numeros_no_encontrados: " + unknown.length);
        console.error("ficha-servidor: ficha rechazada por números que no figuran en los informes", unknown.length);
        return json({ guardada: false, motivo: "La ficha tiene " + unknown.length + " número(s) que no figuran en los informes." }, 422);
      }
      const { error } = await admin.from("patient_context_cards").upsert({
        patient_id: patientId, card, study_hashes: hashes, model: "qwen3-30b-a3b (Debian)",
        built_by: "debian", updated_at: new Date().toISOString(),
      }, { onConflict: "patient_id" });
      if (error) return fail("No se pudo guardar la ficha.", 503);
      await admin.from("patient_context_card_failures").delete().eq("patient_id", patientId);
      console.log("ficha-servidor: ficha guardada", "estudios", ids.length, "caracteres", card.length);
      return json({ guardada: true, estudios: ids.length });
    }
    return fail("Acción desconocida.");
  } catch {
    console.error("ficha-servidor: error inesperado");
    return fail("Error inesperado.", 500);
  }
});
