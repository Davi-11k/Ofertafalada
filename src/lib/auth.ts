import { supabaseAdmin, currentMonth } from "./supabase-server";
import { emptySettings, type Plan, type Settings } from "./oferta";

export interface Account {
  userId: string;
  email: string;
  /** dono | teste24 | pro | premium | nenhum (sem plano ativo não cria vídeo) */
  plan: Plan;
  settings: Settings;
  /** Vídeos usados no período do plano + contadores mensais de IA. */
  usage: { videos: number; flyerReads: number; narrations: number };
  /** Vídeos permitidos no período; 0 = ilimitado (dono), -1 = sem plano. */
  limit: number;
  /** Chave do período de cota: 'teste:<id>' ou 'mes:AAAA-MM'. */
  periodKey: string;
  /** Fim da vigência do plano (ISO) ou null para dono/sem plano. */
  expiresAt: string | null;
  /** Quantos comércios a conta pode ter (Premium 3, demais 1, dono livre). */
  businessesLimit: number;
  /** Já usou o Teste 24h? É uma única vez por conta (botão some/desabilita). */
  testeUsado: boolean;
}

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function jsonError(e: unknown): Response {
  if (e instanceof HttpError) {
    return Response.json({ error: e.message }, { status: e.status });
  }
  console.error(e);
  return Response.json(
    { error: "Algo deu errado no servidor. Tente de novo em instantes." },
    { status: 500 },
  );
}

/** Configurações comerciais: banco (editável pelo dono) > variável > padrão. */
export async function loadSettings(): Promise<Settings> {
  const fallback: Settings = {
    ...emptySettings,
    testePrice: process.env.NEXT_PUBLIC_TESTE_PRICE || emptySettings.testePrice,
    proPrice: process.env.NEXT_PUBLIC_PRO_PRICE || emptySettings.proPrice,
    premiumPrice: process.env.NEXT_PUBLIC_PREMIUM_PRICE || emptySettings.premiumPrice,
    checkoutTesteUrl: process.env.NEXT_PUBLIC_CHECKOUT_TESTE_URL || "",
    checkoutProUrl: process.env.NEXT_PUBLIC_CHECKOUT_PRO_URL || "",
    checkoutPremiumUrl: process.env.NEXT_PUBLIC_CHECKOUT_PREMIUM_URL || "",
    testeLimit: Number(process.env.TESTE_VIDEO_LIMIT || emptySettings.testeLimit),
    proLimit: Number(process.env.PRO_MONTHLY_LIMIT || emptySettings.proLimit),
    premiumLimit: Number(process.env.PREMIUM_MONTHLY_LIMIT || emptySettings.premiumLimit),
  };
  try {
    const { data } = await supabaseAdmin()
      .from("settings")
      .select("value")
      .eq("key", "commercial")
      .maybeSingle();
    const v = (data?.value ?? {}) as Partial<Settings>;
    const num = (a: unknown, b: number) => Number(a ?? b) || b;
    return {
      testePrice: v.testePrice || fallback.testePrice,
      proPrice: v.proPrice || fallback.proPrice,
      premiumPrice: v.premiumPrice || fallback.premiumPrice,
      checkoutTesteUrl: v.checkoutTesteUrl || fallback.checkoutTesteUrl,
      checkoutProUrl: v.checkoutProUrl || fallback.checkoutProUrl,
      checkoutPremiumUrl: v.checkoutPremiumUrl || fallback.checkoutPremiumUrl,
      testeLimit: num(v.testeLimit, fallback.testeLimit),
      proLimit: num(v.proLimit, fallback.proLimit),
      premiumLimit: num(v.premiumLimit, fallback.premiumLimit),
    };
  } catch {
    return fallback;
  }
}

/**
 * Identifica o usuário pelo token do Supabase Auth e resolve o plano:
 *   dono    -> e-mail igual ao OWNER_EMAIL (acesso total, sem trava nenhuma)
 *   premium -> assinatura Premium vigente (R$ 150/mês, 300 vídeos, 3 comércios)
 *   pro     -> assinatura PRO vigente (R$ 70/mês, 90 vídeos, 1 comércio)
 *   teste24 -> Teste vigente (R$ 30, 24h, apenas 3 vídeos, 1x por conta)
 *   nenhum  -> sem plano ativo: NÃO cria vídeo, vê a tela de planos.
 * Não existe plano gratuito. Plano vencido bloqueia na hora (expires_at).
 */
export async function requireAccount(req: Request): Promise<Account> {
  const header = req.headers.get("authorization") ?? "";
  const token = header.replace(/^Bearer\s+/i, "").trim();
  if (!token) throw new HttpError(401, "Faça login para continuar.");

  const admin = supabaseAdmin();
  const { data: userData, error } = await admin.auth.getUser(token);
  const user = userData?.user;
  if (error || !user?.email) {
    throw new HttpError(401, "Sua sessão expirou. Faça login de novo.");
  }
  const email = user.email.toLowerCase();
  const settings = await loadSettings();
  const month = currentMonth();

  const { data: aiUsage } = await admin
    .from("usage_monthly")
    .select("flyer_reads, narrations")
    .eq("user_id", user.id)
    .eq("month", month)
    .maybeSingle();

  const base = {
    userId: user.id,
    email,
    settings,
    usage: {
      videos: 0,
      flyerReads: aiUsage?.flyer_reads ?? 0,
      narrations: aiUsage?.narrations ?? 0,
    },
  };

  const ownerEmail = (process.env.OWNER_EMAIL ?? "").trim().toLowerCase();
  if (ownerEmail && email === ownerEmail) {
    return {
      ...base, plan: "dono", limit: 0, periodKey: `mes:${month}`,
      expiresAt: null, businessesLimit: 99, testeUsado: true,
    };
  }

  const { data: subs } = await admin
    .from("subscriptions")
    .select("id, plan, status, starts_at, expires_at")
    .ilike("email", email)
    .order("expires_at", { ascending: false })
    .limit(20);
  const rows = subs ?? [];
  const { data: profileRow } = await admin
    .from("profiles")
    .select("trial_used_at")
    .eq("id", user.id)
    .maybeSingle();
  const testeUsado = Boolean(profileRow?.trial_used_at) || rows.some((s) => s.plan === "teste24");
  const now = Date.now();
  // Vigente: ativa (ou cancelada mas ainda dentro do período pago).
  const vigente = rows.filter(
    (s) =>
      (s.status === "active" || s.status === "canceled") &&
      new Date(s.expires_at).getTime() > now,
  );
  const rank: Record<string, number> = { premium: 3, pro: 2, teste24: 1 };
  vigente.sort((a, b) => (rank[b.plan] ?? 0) - (rank[a.plan] ?? 0));
  const current = vigente[0];

  if (!current) {
    return {
      ...base, plan: "nenhum", limit: -1, periodKey: `mes:${month}`,
      expiresAt: null, businessesLimit: 1, testeUsado,
    };
  }

  const plan = current.plan as Plan;
  const limit =
    plan === "premium" ? settings.premiumLimit
    : plan === "pro" ? settings.proLimit
    : settings.testeLimit;
  const periodKey = plan === "teste24" ? `teste:${current.id}` : `mes:${month}`;

  const { data: periodUsage } = await admin
    .from("usage_periods")
    .select("videos")
    .eq("user_id", user.id)
    .eq("period_key", periodKey)
    .maybeSingle();

  return {
    ...base,
    plan,
    limit,
    periodKey,
    expiresAt: current.expires_at,
    businessesLimit: plan === "premium" ? 3 : 1,
    testeUsado,
    usage: { ...base.usage, videos: periodUsage?.videos ?? 0 },
  };
}

/** Acesso completo (tudo liberado, sem marca d'água): dono ou plano pago vigente. */
export function hasFullAccess(account: Account): boolean {
  return account.plan !== "nenhum";
}

/** Bloqueia quem está sem plano ativo (não existe plano gratuito). */
export function requireActivePlan(account: Account): void {
  if (account.plan === "nenhum") {
    throw new HttpError(
      402,
      "Seu acesso acabou. Assine o PRO ou o Premium para voltar a criar vídeos (o Teste 24h é uma única vez por conta).",
    );
  }
}
