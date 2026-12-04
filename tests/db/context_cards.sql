-- Hecho por Claude · 2026-12-04 · Pruebas de la ficha de contexto (patient_context_cards).
-- Uso: tests/db/run.sh corre tests.sql; esta prueba se corre aparte con el mismo Postgres:
--   tests/db/run.sh context_cards.sql
\set ON_ERROR_STOP on
create or replace function pg_temp.as_user(u uuid) returns void language plpgsql as $$
begin perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, false);
      execute 'set role authenticated'; end $$;
create or replace function pg_temp.as_admin() returns void language plpgsql as $$
begin execute 'reset role'; perform set_config('request.jwt.claims', '{}', false); end $$;
create or replace function pg_temp.expect_error(q text, label text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then raise notice 'OK (rechazado): % -> %', label, sqlerrm; return; end;
  raise exception 'FALLA: se esperaba un error en: %', label;
end $$;
create or replace function pg_temp.check(cond boolean, label text) returns void language plpgsql as $$
begin if not cond then raise exception 'FALLA: %', label; end if; raise notice 'OK: %', label; end $$;

insert into auth.users (id, email, raw_user_meta_data) values
 ('00000000-0000-0000-0000-0000000000a1', 'p1@ej.com', '{"full_name":"Paciente Uno"}'),
 ('00000000-0000-0000-0000-0000000000a2', 'p2@ej.com', '{"full_name":"Paciente Dos"}');
-- El guardia de estudios exige un médico o autocarga; se cargan como service_role (sin rol de usuario).
insert into public.studies (id, patient_id, title, study_date, report_text)
values ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000a1', 'Análisis 1', '2026-01-10', 'Glucemia 98'),
       ('00000000-0000-0000-0000-0000000000f2', '00000000-0000-0000-0000-0000000000a1', 'Análisis 2', '2026-06-10', 'Glucemia 105'),
       ('00000000-0000-0000-0000-0000000000f3', '00000000-0000-0000-0000-0000000000a1', 'Análisis 3', '2026-09-10', 'Glucemia 110');

insert into public.patient_context_cards (patient_id, card, study_hashes)
values ('00000000-0000-0000-0000-0000000000a1', 'VALORES: Glucemia 98; 105',
        '{"00000000-0000-0000-0000-0000000000f1":"h1","00000000-0000-0000-0000-0000000000f2":"h2"}');

select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select pg_temp.expect_error($$select * from public.patient_context_cards$$, 'el paciente no lee la ficha interna');
select pg_temp.expect_error($$insert into public.patient_context_cards (patient_id, card) values (auth.uid(), 'x')$$, 'el paciente no escribe la ficha');
select pg_temp.as_admin();
set role anon;
select pg_temp.expect_error($$select * from public.patient_context_cards$$, 'anónimo no lee fichas');
reset role;

update public.studies set title = 'Análisis 3 (corregido)' where id = '00000000-0000-0000-0000-0000000000f3';
update public.studies set report_text = 'Glucemia 111' where id = '00000000-0000-0000-0000-0000000000f3';
select pg_temp.check((select count(*) from public.patient_context_cards) = 1, 'cambiar un estudio que no está en la ficha la conserva');
update public.studies set title = 'Análisis 1 bis' where id = '00000000-0000-0000-0000-0000000000f1';
select pg_temp.check((select count(*) from public.patient_context_cards) = 1, 'cambiar solo el título conserva la ficha');
update public.studies set report_text = 'Glucemia 99' where id = '00000000-0000-0000-0000-0000000000f1';
select pg_temp.check((select count(*) from public.patient_context_cards) = 0, 'cambiar el texto de un estudio incluido borra la ficha');

insert into public.patient_context_cards (patient_id, card, study_hashes)
values ('00000000-0000-0000-0000-0000000000a1', 'VALORES: Glucemia 99; 105',
        '{"00000000-0000-0000-0000-0000000000f2":"h2"}');
delete from public.studies where id = '00000000-0000-0000-0000-0000000000f2';
select pg_temp.check((select count(*) from public.patient_context_cards) = 0, 'borrar un estudio incluido borra la ficha');

insert into public.patient_context_cards (patient_id, card) values ('00000000-0000-0000-0000-0000000000a2', 'x');
delete from auth.users where id = '00000000-0000-0000-0000-0000000000a2';
select pg_temp.check((select count(*) from public.patient_context_cards) = 0, 'borrar la cuenta borra la ficha');
select pg_temp.expect_error($$insert into public.patient_context_cards (patient_id, card) values ('00000000-0000-0000-0000-0000000000a1', '')$$, 'ficha vacía rechazada');
