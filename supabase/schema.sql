C:\Users\Administrator\Desktop\GutMind\gutmindapp\supabase\schema.sql:
-- GutMind schema — 只保留在用的 4 张表（run in Supabase SQL Editor）
-- 废弃表已移除：user_profile, panda, report, referral, wallet, wallet_txn, testimonial
-- （这些表曾服务于已砍掉的功能：熊猫签到、邀请裂变、报告入库、钱包、评价墙）

-- 1) subscription — 订阅状态（付费墙权威来源；stripe_sub 复用存 PayPal 订阅 ID）
create table if not exists public.subscription (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  plan text not null,
  status text not null default 'pending',
  stripe_customer text,
  stripe_sub text,
  trial_ends_at timestamptz,
  current_period_end timestamptz,
  created_at timestamptz not null default now()
);

-- 2) ask_usage — AI 追问每日配额（2 次免费）
create table if not exists public.ask_usage (
  user_id uuid references auth.users(id) on delete cascade,
  ask_date date not null default current_date,
  used int not null default 0,
  primary key (user_id, ask_date)
);

-- 3) lead — 邮箱留资（免费 tips 表单）
create table if not exists public.lead (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  source text not null default 'guide',
  created_at timestamptz not null default now()
);

-- 4) feedback — 报告反馈（comment 编码进 rating 字段，见 api/feedback.js）
create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  report_id uuid,
  rating text not null,
  created_at timestamptz not null default now()
);

-- indexes
create index if not exists idx_subscription_user on public.subscription(user_id);
create index if not exists idx_lead_created on public.lead(created_at desc);

-- row-level security
alter table public.subscription enable row level security;
alter table public.ask_usage enable row level security;

create policy "own subscription" on public.subscription for all using (auth.uid() = user_id);
create policy "own ask usage" on public.ask_usage for all using (auth.uid() = user_id);


-- 5) paywall_order — 一次性买断解锁（$2.99，付款后 12 小时有效）
create table if not exists public.paywall_order (
  id uuid primary key default gen_random_uuid(),
  paypal_order_id text unique not null,
  amount numeric,
  status text not null default 'paid',
  created_at timestamptz not null default now(),
  expires_at timestamptz
);
create index if not exists idx_paywall_order_paypal on public.paywall_order(paypal_order_id);
