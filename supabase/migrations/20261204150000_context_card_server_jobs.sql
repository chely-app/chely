-- Hecho por Claude · 2026-12-04 · El servidor Debian (Qwen) arma y actualiza la ficha de contexto.
-- La función "ficha-servidor" (con service_role) usa esto para elegir el próximo paciente.
-- Solo se consideran los estudios que el PACIENTE puede ver (los que subió él o los publicados),
-- igual que la política RLS studies_patient_select, para que la ficha no incluya borradores del médico.

-- Pacientes cuya ficha no se pudo armar: se reintenta recién después de unas horas.
create table if not exists public.patient_context_card_failures (
  patient_id uuid primary key references public.profiles(id) on delete cascade,
  failures integer not null default 1 check (failures > 0),
  last_reason text check (char_length(last_reason) <= 200),
  failed_at timestamptz not null default now()
);
alter table public.patient_context_card_failures enable row level security;
revoke all on public.patient_context_card_failures from public, anon, authenticated;
grant all on public.patient_context_card_failures to service_role;

-- Próximo paciente al que hay que armar o actualizar la ficha (o null si no hay trabajo).
-- Con ficha: si hay algún estudio visible que todavía no está en ella.
-- Sin ficha: solo si los antecedentes son grandes (con pocos estudios conviene mandarlos completos).
create or replace function public.chely_context_card_next(p_min_chars integer default 30000)
returns uuid language sql stable security definer set search_path = ''
as $$
  with visibles as (
    select s.id, s.patient_id, s.updated_at, least(char_length(s.report_text), 2400) as n
    from public.studies s
    where char_length(btrim(s.report_text)) > 0 and (s.self_uploaded or s.status = 'publicado')
  ), por_paciente as (
    select v.patient_id,
           sum(v.n) as chars,
           max(v.updated_at) as ultimo,
           bool_or(c.patient_id is not null) as tiene_ficha,
           bool_or(c.patient_id is not null and not (c.study_hashes ? v.id::text)) as falta_alguno
    from visibles v
    left join public.patient_context_cards c on c.patient_id = v.patient_id
    group by v.patient_id
  )
  select p.patient_id
  from por_paciente p
  left join public.patient_context_card_failures f on f.patient_id = p.patient_id
  where ((p.tiene_ficha and p.falta_alguno) or (not p.tiene_ficha and p.chars >= p_min_chars))
    and (f.patient_id is null or f.failed_at < now() - interval '6 hours')
  order by p.ultimo
  limit 1
$$;
revoke all on function public.chely_context_card_next(integer) from public, anon, authenticated;
grant execute on function public.chely_context_card_next(integer) to service_role;

comment on table public.patient_context_card_failures is
  'Hecho por Claude: pacientes cuya ficha rechazó el control de números; se reintenta a las 6 horas.';
