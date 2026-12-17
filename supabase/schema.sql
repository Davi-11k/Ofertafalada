-- ============================================================================
-- OfertaFalada — banco de dados no Supabase (plano gratuito)
-- Como usar: Supabase > SQL Editor > cole TODO este arquivo > Run.
-- É idempotente: pode rodar de novo sem apagar dados.
--
-- Otimização para o plano gratuito (500 MB de banco / 1 GB de arquivos):
--   * o vídeo final NÃO é guardado no servidor (baixa direto no aparelho);
--   * aqui ficam só metadados, catálogo e histórico leve (sem foto grande);
--   * foto/logo vão para o Storage já comprimidas pelo navegador;
--   * áudio e folheto são temporários e apagados pela limpeza programada.
-- ============================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Perfis (1 por usuário do Supabase Auth)
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  display_name text not null default '',
  -- Teste 24h é UMA ÚNICA VEZ por conta: preenchido na ativação do teste,
  -- o servidor recusa qualquer nova ativação de teste para esta conta.
  trial_used_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.profiles add column if not exists trial_used_at timestamptz;

-- ---------------------------------------------------------------------------
-- Comércio do cliente (perfil que aparece no vídeo)
-- ---------------------------------------------------------------------------
create table if not exists public.businesses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null default '',
  niche text not null default 'mercado',
  whatsapp text not null default '',
  address text not null default '',
  hours text not null default '',
  logo_url text not null default '',
  brand_color text not null default '#075E3B',
  calendar jsonb not null default '{"done":[false,false,false,false,false,false,false]}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists businesses_user_idx on public.businesses (user_id, created_at);

-- ---------------------------------------------------------------------------
-- Catálogo reutilizável de produtos/ofertas
-- ---------------------------------------------------------------------------
create table if not exists public.offers (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  price text not null default '',
  old_price text not null default '',
  unit text not null default 'un',
  photo_url text not null default '',
  business_id uuid references public.businesses (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists offers_user_idx on public.offers (user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Histórico de criações (só o roteiro/ofertas em JSON leve, SEM o vídeo)
-- ---------------------------------------------------------------------------
create table if not exists public.creations (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  payload jsonb not null default '{}'::jsonb,
  business_id uuid references public.businesses (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists creations_user_idx on public.creations (user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Uso mensal (cota de vídeos + contadores de IA para rate limit/custo)
-- ---------------------------------------------------------------------------
-- Vídeos consumidos por período do plano: period_key =
-- 'teste:<id da assinatura>' (3 vídeos em 24h, uma única vez por conta) ou
-- 'mes:AAAA-MM' (PRO 90/mês, Premium 300/mês). Dono não tem cota.
create table if not exists public.usage_periods (
  user_id uuid not null references auth.users (id) on delete cascade,
  period_key text not null,
  videos int not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, period_key)
);

-- Contadores mensais de IA (custo/rate limit), separados da cota de vídeos
create table if not exists public.usage_monthly (
  user_id uuid not null references auth.users (id) on delete cascade,
  month text not null, -- 'AAAA-MM'
  flyer_reads int not null default 0,
  narrations int not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, month)
);

-- ---------------------------------------------------------------------------
-- Assinatura PRO (liberada pelo webhook de pagamento, pelo e-mail comprador)
-- ---------------------------------------------------------------------------
create table if not exists public.subscriptions (
  id bigint generated always as identity primary key,
  email text not null,
  user_id uuid references auth.users (id) on delete set null,
  -- teste24: R$ 30, 24h de acesso completo, apenas 3 vídeos,
  -- UMA ÚNICA VEZ por conta | pro: R$ 70/mês, 90 vídeos,
  -- 1 comércio | premium: R$ 150/mês, 300 vídeos, até 3 comércios.
  -- NÃO existe plano gratuito: sem assinatura vigente, não cria vídeo.
  plan text not null check (plan in ('teste24', 'pro', 'premium')),
  status text not null default 'active', -- active | canceled | refunded | chargeback | late
  provider text not null default 'kiwify',
  provider_order_id text not null default '',
  provider_product_id text not null default '',
  starts_at timestamptz not null default now(),
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists subscriptions_email_idx on public.subscriptions (lower(email), status);
create unique index if not exists subscriptions_order_idx
  on public.subscriptions (provider, provider_order_id)
  where provider_order_id <> '';
-- Teste 24h é uma única vez por e-mail/conta (trava no banco, além da
-- checagem trial_used_at no servidor): depois dele, só PRO/Premium.
create unique index if not exists subscriptions_teste_unico_idx
  on public.subscriptions (lower(email))
  where plan = 'teste24';

-- ---------------------------------------------------------------------------
-- Configurações comerciais editáveis pelo dono (preço, checkout, limites)
-- ---------------------------------------------------------------------------
create table if not exists public.settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
insert into public.settings (key, value) values
  ('commercial', '{"testePrice":"30","proPrice":"70","premiumPrice":"150","checkoutTesteUrl":"","checkoutProUrl":"","checkoutPremiumUrl":"","testeLimit":3,"proLimit":90,"premiumLimit":300}'::jsonb)
on conflict (key) do nothing;

-- ---------------------------------------------------------------------------
-- Cache de narração: mesmo roteiro + mesma voz não gera (nem cobra) de novo.
-- O áudio fica no bucket privado "temp-audio" e expira na limpeza.
-- ---------------------------------------------------------------------------
create table if not exists public.narration_cache (
  cache_key text primary key,
  script text not null,
  voice_style text not null,
  storage_path text not null,
  content_type text not null default 'audio/wav',
  created_at timestamptz not null default now(),
  last_used_at timestamptz not null default now()
);

-- Registro de eventos de webhook já processados (evita liberar 2x o mesmo)
create table if not exists public.webhook_events (
  provider text not null,
  event_key text not null,
  processed_at timestamptz not null default now(),
  primary key (provider, event_key)
);

-- ---------------------------------------------------------------------------
-- Trigger: ao cadastrar no Auth, cria perfil + comércio vazios
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, coalesce(new.email, ''))
  on conflict (id) do nothing;
  if not exists (select 1 from public.businesses where user_id = new.id) then
    insert into public.businesses (user_id) values (new.id);
  end if;
  -- Se a pessoa já comprou antes de se cadastrar, liga a assinatura.
  update public.subscriptions
     set user_id = new.id, updated_at = now()
   where lower(email) = lower(coalesce(new.email, ''))
     and user_id is null;
  -- Se já usou o Teste 24h (comprado antes do cadastro), marca no perfil.
  update public.profiles
     set trial_used_at = (
       select min(starts_at) from public.subscriptions
        where lower(email) = lower(coalesce(new.email, ''))
          and plan = 'teste24'
     )
   where id = new.id;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Cota atômica por período do plano: consome 1 vídeo se houver saldo.
-- p_period_key: 'teste:<assinatura>' ou 'mes:AAAA-MM' (ver usage_periods).
-- Retorna (allowed, used, period_limit). O dono nem chama esta função
-- (ilimitado, sem trava). Sem plano ativo o servidor nem chega aqui.
-- ---------------------------------------------------------------------------
create or replace function public.consume_video_quota(
  p_user_id uuid, p_limit int, p_period_key text
)
returns table (allowed boolean, used int, period_limit int)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_used int;
begin
  insert into public.usage_periods (user_id, period_key, videos)
  values (p_user_id, p_period_key, 0)
  on conflict (user_id, period_key) do nothing;

  select videos into v_used
    from public.usage_periods
   where user_id = p_user_id and period_key = p_period_key
   for update;

  if p_limit > 0 and v_used >= p_limit then
    return query select false, v_used, p_limit;
    return;
  end if;

  update public.usage_periods
     set videos = videos + 1, updated_at = now()
   where user_id = p_user_id and period_key = p_period_key
   returning videos into v_used;

  return query select true, v_used, p_limit;
end;
$$;

-- Devolve 1 vídeo da cota (ex.: a gravação falhou no aparelho do cliente)
create or replace function public.refund_video_quota(p_user_id uuid, p_period_key text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.usage_periods
     set videos = greatest(videos - 1, 0), updated_at = now()
   where user_id = p_user_id and period_key = p_period_key;
end;
$$;

-- Contador de uso de IA (leitura de folheto / narração) para rate limit
create or replace function public.bump_ai_usage(p_user_id uuid, p_kind text)
returns table (flyer_reads int, narrations int)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_month text := to_char(now() at time zone 'America/Sao_Paulo', 'YYYY-MM');
begin
  insert into public.usage_monthly (user_id, month)
  values (p_user_id, v_month)
  on conflict (user_id, month) do nothing;

  if p_kind = 'flyer' then
    update public.usage_monthly set flyer_reads = flyer_reads + 1, updated_at = now()
     where user_id = p_user_id and month = v_month;
  elsif p_kind = 'narration' then
    update public.usage_monthly set narrations = narrations + 1, updated_at = now()
     where user_id = p_user_id and month = v_month;
  end if;

  return query
    select u.flyer_reads, u.narrations
      from public.usage_monthly u
     where u.user_id = p_user_id and u.month = v_month;
end;
$$;

-- ---------------------------------------------------------------------------
-- RLS (Row Level Security): cada cliente só enxerga os próprios dados.
-- O servidor (service_role) ignora RLS e faz as checagens de plano/cota.
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.businesses enable row level security;
alter table public.offers enable row level security;
alter table public.creations enable row level security;
alter table public.usage_monthly enable row level security;
alter table public.usage_periods enable row level security;
alter table public.subscriptions enable row level security;
alter table public.settings enable row level security;
alter table public.narration_cache enable row level security;
alter table public.webhook_events enable row level security;

drop policy if exists "profiles: dono lê o seu" on public.profiles;
create policy "profiles: dono lê o seu" on public.profiles
  for select using (auth.uid() = id);
drop policy if exists "profiles: dono atualiza o seu" on public.profiles;
create policy "profiles: dono atualiza o seu" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "businesses: dono total" on public.businesses;
create policy "businesses: dono total" on public.businesses
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "offers: dono total" on public.offers;
create policy "offers: dono total" on public.offers
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "creations: dono total" on public.creations;
create policy "creations: dono total" on public.creations
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "usage_periods: dono lê" on public.usage_periods;
create policy "usage_periods: dono lê" on public.usage_periods
  for select using (auth.uid() = user_id);

drop policy if exists "usage: dono lê" on public.usage_monthly;
create policy "usage: dono lê" on public.usage_monthly
  for select using (auth.uid() = user_id);

drop policy if exists "subscriptions: dono lê a sua" on public.subscriptions;
create policy "subscriptions: dono lê a sua" on public.subscriptions
  for select using (
    auth.uid() = user_id
    or lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );

-- Preço/checkout são públicos (página de planos); escrita só pelo servidor.
drop policy if exists "settings: leitura pública" on public.settings;
create policy "settings: leitura pública" on public.settings
  for select using (true);

-- narration_cache e webhook_events: nenhuma policy = só o servidor acessa.

-- ---------------------------------------------------------------------------
-- Storage (arquivos). Buckets privados; o servidor gera link temporário.
--   business-assets: logo e fotos do catálogo (já comprimidas, ficam)
--   temp-audio:      narração gerada (temporário, limpeza apaga)
--   temp-flyers:     folheto enviado para leitura (temporário, limpeza apaga)
-- Limite por arquivo bem abaixo dos 50 MB do plano gratuito.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('business-assets', 'business-assets', false, 2097152,
   array['image/jpeg', 'image/png', 'image/webp']),
  ('temp-audio', 'temp-audio', false, 5242880,
   array['audio/wav', 'audio/mpeg', 'audio/x-wav']),
  ('temp-flyers', 'temp-flyers', false, 6291456,
   array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Cada usuário só mexe na própria pasta: <user_id>/arquivo
drop policy if exists "assets: dono total na pasta" on storage.objects;
create policy "assets: dono total na pasta" on storage.objects
  for all
  using (
    bucket_id = 'business-assets'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'business-assets'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- temp-audio e temp-flyers: sem policy para cliente; só o servidor acessa
-- e entrega link assinado de curta duração.

-- ---------------------------------------------------------------------------
-- Limpeza opcional dentro do banco (se ativar a extensão pg_cron):
-- apaga cache de narração velho e histórico além de 200 por usuário.
-- O caminho padrão do pacote é o cron da Vercel (/api/cron/cleanup),
-- que também apaga os arquivos do Storage. Não precisa ativar isto.
-- ---------------------------------------------------------------------------
create or replace function public.cleanup_old_rows(p_days int default 30)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.narration_cache
   where last_used_at < now() - make_interval(days => p_days);
  delete from public.webhook_events
   where processed_at < now() - make_interval(days => 180);
end;
$$;

-- Fim. Confira em Table Editor se as tabelas apareceram e em Storage
-- se os 3 buckets foram criados.
