-- Typed Ask MoMo questions (user decision 2026-12-23): the most-asked ones
-- become "Try asking" chips. Only the question text and language are kept,
-- never the device, the answer or anything with a digit, "@", a link or "+".
-- Rows older than 30 days are removed when new ones are saved.
create table public.ask_questions (
  id bigint generated always as identity primary key,
  locale text not null,
  question text not null check (char_length(question) between 8 and 120),
  asked_at timestamptz not null default now()
);
create index ask_questions_locale_asked_at on public.ask_questions (locale, asked_at desc);
alter table public.ask_questions enable row level security;
