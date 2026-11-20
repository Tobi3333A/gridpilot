-- Ledger table, PLAN.md section 11. Paste this into the Supabase SQL Editor and run it once.
create table ledger (
  id bigint generated always as identity primary key,
  created_at text not null,
  kind text not null,
  actor text not null,
  reason text,
  payload jsonb not null,
  payload_text text not null,   -- exact JSON string that was hashed
  prev_hash text not null,
  hash text not null
);

alter table ledger enable row level security;
-- Hackathon only: anyone can add and read. No updates or deletes allowed.
create policy "anon insert" on ledger for insert to anon with check (true);
create policy "anon select" on ledger for select to anon using (true);
grant select, insert on ledger to anon;
grant usage on sequence ledger_id_seq to anon;
