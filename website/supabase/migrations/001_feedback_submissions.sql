create table if not exists public.feedback_submissions (
  id uuid primary key default gen_random_uuid(),
  message text not null check (char_length(btrim(message)) between 1 and 2000),
  locale text not null check (locale in ('en', 'zh')),
  extension_version text not null,
  source text not null default 'extension' check (source = 'extension'),
  platform text,
  status text not null default 'new' check (status in ('new', 'reviewed', 'resolved', 'archived')),
  created_at timestamptz not null default now()
);

create index if not exists feedback_submissions_status_created_at_idx
  on public.feedback_submissions (status, created_at desc);

alter table public.feedback_submissions enable row level security;
revoke all on table public.feedback_submissions from anon, authenticated;
grant select, insert, update on table public.feedback_submissions to service_role;
