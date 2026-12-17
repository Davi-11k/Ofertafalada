import { requireAccount, requireActivePlan, jsonError, HttpError } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase-server";
import { rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/**
 * Cota de vídeos do plano, consumida de forma atômica no banco:
 *   Teste 24h: apenas 3 vídeos nas 24h, uma única vez por conta |
 *   PRO: 90/mês | Premium: 300/mês. Dono: ilimitado, sem trava.
 *   Rate limit técnico anti-abuso por hora vale para todos.
 * Sem plano ativo: bloqueado (não existe plano gratuito).
 * POST { action: "consume" } antes de gravar; { action: "refund" } se falhar.
 */
export async function POST(req: Request) {
  try {
    const account = await requireAccount(req);
    requireActivePlan(account);
    rateLimit(`export:${account.userId}`, 20);
    const body = (await req.json().catch(() => ({}))) as { action?: string };

    // Anti-abuso técnico por hora (não é limite anunciado do plano).
    rateLimit(`export-hora:${account.userId}`, 90, 60);
    if (account.plan === "dono") {
      return Response.json({ allowed: true, used: 0, limit: 0, plan: account.plan });
    }

    const admin = supabaseAdmin();
    if (body.action === "refund") {
      await admin.rpc("refund_video_quota", {
        p_user_id: account.userId,
        p_period_key: account.periodKey,
      });
      return Response.json({ ok: true });
    }

    const { data, error } = await admin.rpc("consume_video_quota", {
      p_user_id: account.userId,
      p_limit: account.limit,
      p_period_key: account.periodKey,
    });
    if (error) throw error;
    const row = Array.isArray(data) ? data[0] : data;
    if (!row?.allowed) {
      const message =
        account.plan === "teste24"
          ? `Você usou os ${account.limit} vídeos do Teste 24 horas. Assine o PRO ou o Premium para continuar (o teste é uma única vez por conta).`
          : `Você usou os ${account.limit} vídeos do seu plano neste mês. Faça upgrade ou aguarde o próximo mês.`;
      throw new HttpError(402, message);
    }
    return Response.json({
      allowed: true,
      used: row.used,
      limit: row.period_limit,
      plan: account.plan,
    });
  } catch (e) {
    return jsonError(e);
  }
}
