begin;

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('biography', 'election', 'battle')),
  title text not null check (char_length(btrim(title)) > 0),
  document jsonb not null check (jsonb_typeof(document) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index projects_owner_updated_idx on public.projects (owner_id, updated_at desc);

create function public.touch_infobox_project()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := pg_catalog.clock_timestamp();
  return new;
end;
$$;

revoke all on function public.touch_infobox_project() from public, anon, authenticated;

create trigger projects_touch_updated_at
before update on public.projects
for each row execute function public.touch_infobox_project();

alter table public.projects enable row level security;
revoke all on public.projects from public, anon, authenticated;
grant select, insert, update, delete on public.projects to authenticated;

create policy "Read own projects" on public.projects
  for select to authenticated using (owner_id = (select auth.uid()));

create policy "Create own projects" on public.projects
  for insert to authenticated with check (owner_id = (select auth.uid()));

create policy "Update own projects" on public.projects
  for update to authenticated using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create policy "Delete own projects" on public.projects
  for delete to authenticated using (owner_id = (select auth.uid()));

commit;
