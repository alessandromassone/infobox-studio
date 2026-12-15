begin;

create table public.shared_infobox_drafts (
  id uuid primary key,
  editor_hash text not null check (editor_hash ~ '^[0-9a-f]{64}$'),
  revision integer not null check (revision >= 1),
  kind text not null check (kind in ('biography', 'election', 'battle')),
  title text not null check (char_length(title) between 1 and 200),
  document jsonb not null check (jsonb_typeof(document) = 'object'),
  size_bytes integer not null check (size_bytes between 1 and 4194304),
  updated_at timestamptz not null default now()
);

create index shared_infobox_drafts_updated_idx on public.shared_infobox_drafts (updated_at desc, id);

alter table public.shared_infobox_drafts enable row level security;
revoke all on public.shared_infobox_drafts from public, anon, authenticated, service_role;
grant select, insert, update, delete on public.shared_infobox_drafts to service_role;

create function public.save_shared_infobox_draft(
  draft_id uuid, draft_editor_hash text, draft_revision integer,
  draft_kind text, draft_title text, draft_document jsonb
)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  previous public.shared_infobox_drafts%rowtype;
  bytes integer := pg_catalog.octet_length(draft_document::text);
begin
  perform pg_catalog.pg_advisory_xact_lock(228141, 1602);
  select * into previous from public.shared_infobox_drafts where id = draft_id;
  if found then
    if previous.editor_hash <> draft_editor_hash then
      return false;
    end if;
    if previous.revision >= draft_revision then
      return previous.revision = draft_revision and previous.kind = draft_kind
        and previous.title = draft_title and previous.document = draft_document;
    end if;
  end if;

  if bytes > coalesce(previous.size_bytes, 0) and
    (select coalesce(sum(size_bytes), 0) from public.shared_infobox_drafts)
      - coalesce(previous.size_bytes, 0) + bytes > 150 * 1024 * 1024 then
    raise exception 'Shared draft storage is full' using errcode = 'P0001';
  end if;

  insert into public.shared_infobox_drafts (id, editor_hash, revision, kind, title, document, size_bytes)
  values (draft_id, draft_editor_hash, draft_revision, draft_kind, draft_title, draft_document, bytes)
  on conflict (id) do update set revision = excluded.revision, kind = excluded.kind,
    title = excluded.title, document = excluded.document, size_bytes = excluded.size_bytes, updated_at = pg_catalog.now();
  return true;
end;
$$;

revoke all on function public.save_shared_infobox_draft(uuid, text, integer, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.save_shared_infobox_draft(uuid, text, integer, text, text, jsonb) to service_role;

commit;
