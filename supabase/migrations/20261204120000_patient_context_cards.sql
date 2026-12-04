-- Hecho por Claude · 2026-12-04 · Ficha de contexto por paciente para abaratar las explicaciones.
-- La IA recibe esta ficha (resumen de valores y hallazgos de estudios anteriores) en lugar de
-- releer todos los estudios del paciente. Es interna: no la lee el paciente ni el médico.
-- Solo la usa la función "ia" con service_role. Se borra si se borra o cambia un estudio incluido.
create table if not exists public.patient_context_cards (
  patient_id uuid primary key references public.profiles(id) on delete cascade,
  card text not null check (char_length(card) between 1 and 12000),
  -- Estudios ya resumidos en la ficha: { "<study_id>": "<sha256 del report_text>" }
  study_hashes jsonb not null default '{}'::jsonb check (jsonb_typeof(study_hashes) = 'object'),
  model text,
  -- Quién la armó: 'claude' (al explicar) o, más adelante, 'debian' (reconstrucción local).
  built_by text not null default 'claude' check (built_by in ('claude','debian')),
  updated_at timestamptz not null default now()
);
alter table public.patient_context_cards enable row level security;
-- Sin políticas: ningún usuario la lee directamente; solo service_role.
revoke all on public.patient_context_cards from public, anon, authenticated;
grant all on public.patient_context_cards to service_role;

-- Privacidad: si se borra un estudio, o cambia su texto, la ficha que lo incluía se elimina
-- en el acto, para no conservar datos de un estudio borrado. Se rearma en la próxima explicación.
create or replace function public.chely_drop_context_card_on_study_change()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
  if TG_OP = 'DELETE' then
    delete from public.patient_context_cards
      where patient_id = old.patient_id and study_hashes ? old.id::text;
    return old;
  end if;
  if old.report_text is distinct from new.report_text or old.patient_id is distinct from new.patient_id then
    delete from public.patient_context_cards
      where patient_id = old.patient_id and study_hashes ? old.id::text;
  end if;
  return new;
end;
$$;
revoke all on function public.chely_drop_context_card_on_study_change() from public, anon, authenticated;
drop trigger if exists chely_studies_drop_context_card on public.studies;
create trigger chely_studies_drop_context_card
  after delete or update of report_text, patient_id on public.studies
  for each row execute function public.chely_drop_context_card_on_study_change();

comment on table public.patient_context_cards is
  'Hecho por Claude: ficha interna de contexto clínico por paciente (valores con fecha y hallazgos) para que la IA no relea todos los estudios. Solo service_role.';
