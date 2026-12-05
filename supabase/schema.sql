-- GutMind schema — run this once in Supabase SQL Editor
-- 10 tables + row-level security

-- 1) user profile
create table if not exists public.user_profile (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique not null,
  provider text not null default 'email',
  created_at timestamptz not null default now()
);

-- 2) panda (cross-device retention core)
create table if not exists public.panda (
  user_id uuid primary key references auth.users(id) on delete cascade,
  streak int not null default 0,
  last_check_in date,
  total_checks int not null default 0,
  bamboo_owned jsonb not null default '[]'::jsonb,
  active_bamboo text,
  updated_at timestamptz not null default now()
);

-- 3) report
create table if not exists public.report (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  stress_level text,
  gut_condition text,
  health_goal text,
  skipped_photo boolean not null default false,
  observation text,
  pattern_name text,
  tcm_logic text,
  summary text,
  tea_name text,
  tea_why text,
  movement_name text,
  movement_how text,
  created_at timestamptz not null default now()
);

-- 4) subscription
create table if not exists public.subscription (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  plan text not null,
  status text not null default 'pending',
  stripe_customer text,
  stripe_sub text,
  paypal_subscription_id text,
  trial_ends_at timestamptz,
  current_period_end timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5) referral
create table if not exists public.referral (
  id uuid primary key default gen_random_uuid(),
  inviter_id uuid references auth.users(id) on delete cascade,
  invitee_email text,
  invitee_id uuid references auth.users(id) on delete set null,
  code text unique not null,
  status text not null default 'pending',
  reward_days int not null default 7,
  created_at timestamptz not null default now()
);

-- 6) ask usage (2 free per day)
create table if not exists public.ask_usage (
  user_id uuid references auth.users(id) on delete cascade,
  ask_date date not null default current_date,
  used int not null default 0,
  primary key (user_id, ask_date)
);

-- 7) lead capture
create table if not exists public.lead (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  source text not null default 'guide',
  created_at timestamptz not null default now()
);

-- 8) private feedback
create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  report_id uuid references public.report(id) on delete set null,
  rating text not null,
  created_at timestamptz not null default now()
);

-- 9) bamboo wallet
create table if not exists public.wallet (
  user_id uuid primary key references auth.users(id) on delete cascade,
  balance_coins int not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists public.wallet_txn (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  amount_coins int not null,
  kind text not null,
  note text,
  created_at timestamptz not null default now()
);

-- 10) public testimonial (phase 2, verified)
create table if not exists public.testimonial (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  text text not null,
  verified boolean not null default false,
  approved boolean not null default false,
  created_at timestamptz not null default now()
);

-- indexes
create index if not exists idx_report_user on public.report(user_id, created_at desc);
create index if not exists idx_referral_inviter on public.referral(inviter_id);
create index if not exists idx_subscription_user on public.subscription(user_id);
create index if not exists idx_lead_created on public.lead(created_at desc);

-- row-level security
alter table public.user_profile enable row level security;
alter table public.panda enable row level security;
alter table public.report enable row level security;
alter table public.subscription enable row level security;
alter table public.referral enable row level security;
alter table public.ask_usage enable row level security;
alter table public.wallet enable row level security;
alter table public.wallet_txn enable row level security;

create policy "own profile" on public.user_profile for all using (auth.uid() = id);
create policy "own panda" on public.panda for all using (auth.uid() = user_id);
create policy "own report" on public.report for all using (auth.uid() = user_id);
create policy "own subscription" on public.subscription for all using (auth.uid() = user_id);
create policy "own referral" on public.referral for all using (auth.uid() = inviter_id);
create policy "own ask usage" on public.ask_usage for all using (auth.uid() = user_id);
create policy "own wallet" on public.wallet for all using (auth.uid() = user_id);
create policy "own wallet txn" on public.wallet_txn for all using (auth.uid() = user_id);

-- =============================================================
-- 付费墙做真：老库升级脚本
-- 如果 subscription 表已经建过，单独在 Supabase SQL Editor 执行下面这两行：
-- =============================================================
alter table public.subscription
  add column if not exists paypal_subscription_id text,
  add column if not exists updated_at timestamptz not null default now();
