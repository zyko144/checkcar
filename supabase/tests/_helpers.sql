create schema tests;
grant usage on schema tests to anon, authenticated, service_role;

create function tests.ok(cond boolean, label text) returns void language plpgsql as $$
begin
  if cond is not true then raise exception 'ÉCHEC : %', label; end if;
  raise notice 'ok — %', label;
end $$;

-- Exécute `q` avec les droits courants et vérifie qu'une erreur contenant `expected` est levée
create function tests.throws(q text, expected text, label text) returns void language plpgsql as $$
begin
  execute q;
  raise exception 'ÉCHEC (aucune erreur) : %', label;
exception when others then
  if sqlerrm like 'ÉCHEC%' then raise; end if;
  if position(expected in sqlerrm) = 0 then
    raise exception 'ÉCHEC : % — erreur inattendue : %', label, sqlerrm;
  end if;
  raise notice 'ok — %', label;
end $$;

create function tests.login(uid uuid, aal text default 'aal2') returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', aal)::text, true);
$$;
grant execute on all functions in schema tests to anon, authenticated, service_role;
create table tests.vars (k text primary key, v text);
grant all on tests.vars to anon, authenticated, service_role;
