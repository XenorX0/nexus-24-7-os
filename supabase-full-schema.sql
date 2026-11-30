-- =====================================================================
-- NEXUS 24/7 FULL-STACK PRODUCTION DATABASE SCHEMA (Supabase PostgreSQL)
-- 直接整段複製貼到 Supabase -> SQL Editor -> Run 即可完成建表！
-- =====================================================================

-- 1. 專屬 Email 帳號表 (scrypt 鹽值雜湊密碼 + 永久 Session)
create table if not exists public.nexus_accounts (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  display_name text not null,
  password_salt text not null,
  password_hash text not null,
  session_token text,
  created_at timestamptz not null default now(),
  last_login_at timestamptz not null default now()
);

-- 2. 跨裝置雲端永久同步紀錄表 (對話、長期記憶、待辦、規則、金庫帳本)
create table if not exists public.nexus_cloud_records (
  account_id uuid primary key references public.nexus_accounts(id) on delete cascade,
  email text not null,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- 3. AI 內部金庫真實交易明細表 (供 Webhook 與自動化結算寫入)
create table if not exists public.nexus_vault_transactions (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  tx_type text not null check (tx_type in ('inflow', 'reinvest', 'withdraw')),
  amount_usd numeric(12, 2) not null check (amount_usd > 0),
  source_label text not null,
  held_in_ai_vault boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists idx_nexus_vault_created on public.nexus_vault_transactions (created_at desc);
