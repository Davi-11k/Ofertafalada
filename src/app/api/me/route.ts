import { requireAccount, jsonError, loadSettings } from "@/lib/auth";

export const dynamic = "force-dynamic";

/** Conta atual: plano (dono/pro/free), uso do mês e configurações comerciais. */
export async function GET(req: Request) {
  try {
    const account = await requireAccount(req);
    return Response.json({
      email: account.email,
      plan: account.plan,
      limit: account.limit,
      usage: account.usage,
      settings: account.settings,
      expiresAt: account.expiresAt,
      businessesLimit: account.businessesLimit,
      testeUsado: account.testeUsado,
    });
  } catch (e) {
    return jsonError(e);
  }
}

/** Só o dono edita preço/checkout/limites (tabela settings). */
export async function PUT(req: Request) {
  try {
    const account = await requireAccount(req);
    if (account.plan !== "dono") {
      return Response.json(
        { error: "Só o dono do produto pode alterar preço e checkout." },
        { status: 403 },
      );
    }
    const body = (await req.json()) as Record<string, unknown>;
    const current = await loadSettings();
    const price = (v: unknown, fallback: string) => String(v ?? fallback).slice(0, 20);
    const url = (v: unknown, fallback: string) => String(v ?? fallback).slice(0, 500);
    const lim = (v: unknown, fallback: number) =>
      Math.max(1, Math.min(10000, Number(v ?? fallback) || fallback));
    const next = {
      testePrice: price(body.testePrice, current.testePrice),
      proPrice: price(body.proPrice, current.proPrice),
      premiumPrice: price(body.premiumPrice, current.premiumPrice),
      checkoutTesteUrl: url(body.checkoutTesteUrl, current.checkoutTesteUrl),
      checkoutProUrl: url(body.checkoutProUrl, current.checkoutProUrl),
      checkoutPremiumUrl: url(body.checkoutPremiumUrl, current.checkoutPremiumUrl),
      testeLimit: lim(body.testeLimit, current.testeLimit),
      proLimit: lim(body.proLimit, current.proLimit),
      premiumLimit: lim(body.premiumLimit, current.premiumLimit),
    };
    const { supabaseAdmin } = await import("@/lib/supabase-server");
    const { error } = await supabaseAdmin()
      .from("settings")
      .upsert({ key: "commercial", value: next, updated_at: new Date().toISOString() });
    if (error) throw error;
    return Response.json({ settings: next });
  } catch (e) {
    return jsonError(e);
  }
}
