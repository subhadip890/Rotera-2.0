-- Optional: the table for the feedback form. Paste into the Supabase SQL editor.

-- Table: feedback
create table if not exists feedback (
  id uuid default gen_random_uuid() primary key,
  rating integer not null,
  comment text,
  wallet_address text,
  page text,
  created_at timestamptz default now()
);

-- Row Level Security Policies for feedback:
alter table feedback enable row level security;
create policy "Allow public inserts" on feedback for insert with check (true);
create policy "Allow public selects" on feedback for select using (true);
