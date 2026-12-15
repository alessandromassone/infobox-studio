begin;

create table public.connector_drafts (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  draft jsonb not null check (jsonb_typeof(draft) = 'object' and octet_length(draft::text) <= 524288),
  expires_at timestamptz not null default (now() + interval '24 hours')
);

create index connector_drafts_expires_idx on public.connector_drafts (expires_at);

alter table public.connector_drafts enable row level security;
revoke all on public.connector_drafts from public, anon, authenticated, service_role;
grant select, insert, delete on public.connector_drafts to service_role;

create function public.create_connector_draft(draft_hash text, draft_payload jsonb)
returns timestamptz
language plpgsql
set search_path = ''
as $$
declare
  expiry timestamptz;
begin
  -- Serialize the quota check and insert, including concurrent invocations.
  perform pg_catalog.pg_advisory_xact_lock(228141, 1601);
  delete from public.connector_drafts where expires_at <= now();
  if (select count(*) from public.connector_drafts) >= 500 then
    raise exception 'Connector draft capacity reached' using errcode = 'P0001';
  end if;
  insert into public.connector_drafts (token_hash, draft)
    values (draft_hash, draft_payload)
    returning expires_at into expiry;
  return expiry;
end;
$$;

revoke all on function public.create_connector_draft(text, jsonb) from public, anon, authenticated;
grant execute on function public.create_connector_draft(text, jsonb) to service_role;

commit;
