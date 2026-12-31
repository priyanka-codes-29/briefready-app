create schema if not exists sql18;

create table if not exists sql18.briefs (
  id text primary key,
  project_title text not null,
  revision text not null default 'v1',
  payload jsonb not null,
  updated_at timestamptz not null default now()
);
