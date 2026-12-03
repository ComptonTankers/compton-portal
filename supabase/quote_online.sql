-- Quotes: optional prices, online accept & sign, high-resolution photo gallery link
alter table quotes add column if not exists show_prices boolean not null default true;
alter table quotes add column if not exists share_token uuid not null default gen_random_uuid();
alter table quotes add column if not exists gallery jsonb;            -- [{label, url}] signed links, made when the quote PDF is produced
alter table quotes add column if not exists gallery_expires timestamptz;
alter table quotes add column if not exists viewed_at timestamptz;
alter table quotes add column if not exists signed_at timestamptz;
alter table quotes add column if not exists signed_name text;
alter table quotes add column if not exists signed_position text;
alter table quotes add column if not exists signed_po text;
alter table quotes add column if not exists signed_date date;          -- collection / delivery date (sales) or required start date (hire)
alter table quotes add column if not exists signature text;
alter table quotes add column if not exists signed_ua text;
create unique index if not exists quotes_share_token_key on quotes(share_token);

-- what the customer sees on the online quote page
create or replace function public.quote_public(t uuid)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare q quotes;
begin
  select * into q from quotes where share_token = t;
  if not found or q.status not in ('Sent','Accepted') then return null; end if;
  if q.viewed_at is null then update quotes set viewed_at = now() where id = q.id; end if;
  return jsonb_build_object('ref', q.ref, 'version', q.version, 'division', q.division, 'status', q.status, 'customer', q.customer,
    'contact_name', q.contact_name, 'quote_date', q.quote_date, 'valid_until', q.valid_until, 'intro', q.intro, 'terms', q.terms,
    'show_prices', q.show_prices, 'lines', (select coalesce(jsonb_agg(jsonb_build_object('type', l->>'type', 'desc', l->>'desc', 'notes', l->>'notes', 'qty', l->'qty', 'rate', l->'rate', 'per', l->>'per', 'term', l->'term')), '[]'::jsonb) from jsonb_array_elements(coalesce(q.lines, '[]'::jsonb)) l),
    'gallery', case when q.gallery_expires is null or q.gallery_expires > now() then q.gallery else null end,
    'expired', q.valid_until is not null and q.valid_until < current_date,
    'signed_at', q.signed_at, 'signed_name', q.signed_name, 'signed_position', q.signed_position, 'signed_po', q.signed_po, 'signed_date', q.signed_date);
end $$;

-- the customer accepts and signs online
create or replace function public.quote_sign(t uuid, p_name text, p_position text, p_po text, p_date date, p_signature text, p_ua text)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare q quotes;
begin
  select * into q from quotes where share_token = t for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'This link is not valid.'); end if;
  if q.signed_at is not null or q.status = 'Accepted' then return jsonb_build_object('ok', false, 'error', 'This quote has already been accepted.'); end if;
  if q.status <> 'Sent' then return jsonb_build_object('ok', false, 'error', 'This quote can no longer be accepted online. Please call 01525 371 707.'); end if;
  if q.valid_until is not null and q.valid_until < current_date then return jsonb_build_object('ok', false, 'error', 'This quote has expired. Please call 01525 371 707 and we will update it for you.'); end if;
  if coalesce(length(trim(p_name)),0) < 2 or p_signature is null or length(p_signature) < 200 or length(p_signature) > 400000 then return jsonb_build_object('ok', false, 'error', 'Please add your name and signature.'); end if;
  update quotes set status = 'Accepted', accepted_at = now(), accepted_by = left(trim(p_name),120) || ' (signed online)',
    signed_at = now(), signed_name = left(trim(p_name),120), signed_position = left(trim(coalesce(p_position,'')),120), signed_po = left(trim(coalesce(p_po,'')),60),
    signed_date = p_date, signature = p_signature, signed_ua = left(coalesce(p_ua,''),300), updated_at = now()
  where id = q.id;
  if q.pipeline_id is not null then
    update pipeline set stage = 'Agreed', probability = 90, next_action = 'Signed online – ' || case when q.division = 'sales' then 'raise the invoice for ' else 'raise the hire agreement for ' end || q.ref, next_action_date = current_date
    where id = q.pipeline_id;
  end if;
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.quote_public(uuid) from public;
revoke all on function public.quote_sign(uuid, text, text, text, date, text, text) from public;
grant execute on function public.quote_public(uuid) to anon, authenticated;
grant execute on function public.quote_sign(uuid, text, text, text, date, text, text) to anon, authenticated;
