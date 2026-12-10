-- Chairside backend (Supabase project "chairside", ap-south-1)
-- Reference copy of what is applied. The browser only ever calls two functions:
--   rpc/submit_lead  (contact form)   rpc/track_visit (anonymous visit count)
-- Tables have RLS on with no policies: the public key cannot read or write them directly.
-- Read leads in the dashboard: Table editor -> view "leads_inbox" (new ones first, with a WhatsApp link).
-- Visit counts: view "visit_summary".

create table if not exists public.leads (
  id bigint generated always as identity primary key,
  created_at timestamptz default now(),
  clinic_name text, contact_name text, whatsapp text, city text, chairs text, message text,
  consent boolean,
  status text default 'new' check (status in ('new','contacted','call_booked','quote_sent','won','lost','spam')),
  notes text, contacted_at timestamptz, source text default 'website', updated_at timestamptz default now()
);
create table if not exists public.page_visits (
  day date default ((now() at time zone 'Asia/Karachi'))::date,
  path text, visits integer default 0, primary key (day, path)
);
alter table public.leads enable row level security;
alter table public.page_visits enable row level security;

create index if not exists leads_created_idx on public.leads (created_at desc);
create index if not exists leads_status_idx on public.leads (status, created_at desc);
create index if not exists leads_phone_idx on public.leads
  ((right(regexp_replace(whatsapp, '\D', '', 'g'), 10)), created_at desc);

create or replace function public.touch_updated_at() returns trigger language plpgsql set search_path to '' as
$$ begin new.updated_at := now(); return new; end; $$;
drop trigger if exists leads_touch on public.leads;
create trigger leads_touch before update on public.leads for each row execute function public.touch_updated_at();

create or replace function public.submit_lead(p_clinic text, p_contact text, p_whatsapp text, p_city text, p_chairs text, p_message text, p_consent boolean)
returns void language plpgsql security definer set search_path to '' as $$
declare
  v_clinic text := trim(coalesce(p_clinic,''));
  v_contact text := trim(coalesce(p_contact,''));
  v_wa text := trim(coalesce(p_whatsapp,''));
  v_digits text := regexp_replace(coalesce(p_whatsapp,''), '\D', '', 'g');
begin
  if p_consent is not true then raise exception 'consent_required' using errcode = '22023'; end if;
  if char_length(v_clinic) not between 2 and 120 or char_length(v_contact) not between 2 and 80 then
    raise exception 'invalid_name' using errcode = '22023'; end if;
  if char_length(v_digits) not between 10 and 15 or char_length(v_wa) > 25 then
    raise exception 'invalid_phone' using errcode = '22023'; end if;
  if p_chairs is not null and p_chairs <> '' and p_chairs not in ('1','2-3','4-5','6+') then
    raise exception 'invalid_chairs' using errcode = '22023'; end if;
  if char_length(coalesce(p_city,'')) > 60 or char_length(coalesce(p_message,'')) > 1500 then
    raise exception 'too_long' using errcode = '22023'; end if;
  if (select count(*) from public.leads where created_at > now() - interval '10 minutes') >= 40 then
    raise exception 'busy' using errcode = '53300'; end if;
  if exists (select 1 from public.leads
             where right(regexp_replace(whatsapp, '\D', '', 'g'), 10) = right(v_digits, 10) and created_at > now() - interval '24 hours') then
    return; end if;
  insert into public.leads (clinic_name, contact_name, whatsapp, city, chairs, message, consent)
  values (v_clinic, v_contact, v_wa, nullif(trim(coalesce(p_city,'')),''), nullif(p_chairs,''), nullif(trim(coalesce(p_message,'')),''), true);
end; $$;

create or replace function public.track_visit(p_path text)
returns void language plpgsql security definer set search_path to '' as $$
begin
  if p_path is null or p_path !~ '^/[a-z0-9/-]{0,40}$' then return; end if;
  if (select count(*) from public.page_visits where day = (now() at time zone 'Asia/Karachi')::date) >= 50
     and not exists (select 1 from public.page_visits where day = (now() at time zone 'Asia/Karachi')::date and path = p_path) then
    return; end if;
  insert into public.page_visits (path, visits) values (p_path, 1)
  on conflict (day, path) do update set visits = public.page_visits.visits + 1;
end; $$;

create or replace view public.leads_inbox with (security_invoker = true) as
  select id, (created_at at time zone 'Asia/Karachi') as received_pkt, status, clinic_name, contact_name, whatsapp,
         ('https://wa.me/' || regexp_replace(whatsapp, '\D', '', 'g')) as whatsapp_link,
         city, chairs, message, notes, contacted_at
  from public.leads order by (status = 'new') desc, created_at desc;
create or replace view public.visit_summary with (security_invoker = true) as
  select day, path, visits from public.page_visits order by day desc, visits desc;

revoke all on public.leads, public.page_visits, public.leads_inbox, public.visit_summary from public, anon, authenticated;
revoke execute on function public.touch_updated_at() from public, anon, authenticated;
revoke execute on function public.submit_lead(text,text,text,text,text,text,boolean) from public;
revoke execute on function public.track_visit(text) from public;
grant execute on function public.submit_lead(text,text,text,text,text,text,boolean) to anon;
grant execute on function public.track_visit(text) to anon;
