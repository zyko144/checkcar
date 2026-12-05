-- Phase 12 — Limite anti-abus sur les signalements (20 par utilisateur et par jour).
create function public.enforce_report_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.reports where reporter_id = new.reporter_id and created_at > now() - interval '1 day') >= 20 then
    raise exception 'quota_exceeded' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke execute on function public.enforce_report_limit() from public, anon, authenticated;
create trigger reports_rate_limit before insert on public.reports for each row execute function public.enforce_report_limit();
