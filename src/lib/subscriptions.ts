import { supabaseAdmin } from "./supabase-server";

export type PaidPlan = "teste24" | "pro" | "premium";

/** Duração de cada plano a partir da ativação/renovação. */
const PLAN_DAYS: Record<PaidPlan, number> = {
  teste24: 1, // 24 horas
  pro: 31,
  premium: 31,
};

export interface PaymentEvent {
  provider: string;
  eventKey: string; // pedido + tipo do evento (idempotência)
  kind: "approved" | "renewed" | "canceled" | "refunded" | "chargeback" | "late" | "ignored";
  email: string;
  plan: PaidPlan | null;
  orderId: string;
  productId: string;
}

/**
 * Aplica um evento de pagamento na tabela subscriptions.
 * - aprovado/renovado: libera o plano (Teste é UMA ÚNICA VEZ por conta:
 *   nova compra de teste de quem já usou é recusada e registrada);
 * - cancelado: mantém até o fim do período já pago;
 * - reembolso/chargeback: revoga na hora;
 * - atrasado: marca late (o acesso cai quando expires_at passar).
 * Retorna uma frase do que fez (vai para o log/resposta do webhook).
 */
export async function applyPaymentEvent(event: PaymentEvent): Promise<string> {
  const admin = supabaseAdmin();
  const email = event.email.trim().toLowerCase();
  if (!email) return "ignorado: sem e-mail do comprador";
  if (event.kind === "ignored") return "ignorado: evento sem efeito no plano";

  // Idempotência: o mesmo evento nunca é aplicado duas vezes.
  const { error: dupError } = await admin
    .from("webhook_events")
    .insert({ provider: event.provider, event_key: event.eventKey });
  if (dupError) return "ignorado: evento já processado";

  if (event.kind === "approved" || event.kind === "renewed") {
    if (!event.plan) {
      return "ignorado: produto não mapeado para nenhum plano (confira KIWIFY_PRODUCT_*_IDS)";
    }
    return activatePlan(event, email);
  }

  const status =
    event.kind === "canceled" ? "canceled"
    : event.kind === "refunded" ? "refunded"
    : event.kind === "chargeback" ? "chargeback"
    : "late";
  const patch: Record<string, unknown> = {
    status,
    updated_at: new Date().toISOString(),
  };
  if (status === "refunded" || status === "chargeback") {
    patch.expires_at = new Date().toISOString(); // revoga na hora
  }
  let query = admin.from("subscriptions").update(patch).ilike("email", email);
  if (event.plan) query = query.eq("plan", event.plan);
  const { data, error } = await query.select("id");
  if (error) throw error;
  return `${status}: ${data?.length ?? 0} assinatura(s) atualizada(s) para ${email}`;
}

async function activatePlan(event: PaymentEvent, email: string): Promise<string> {
  const admin = supabaseAdmin();
  const plan = event.plan as PaidPlan;
  const now = new Date();

  // Liga ao usuário já cadastrado com esse e-mail, se existir.
  const { data: profile } = await admin
    .from("profiles")
    .select("id, trial_used_at")
    .ilike("email", email)
    .maybeSingle();

  // Teste 24h: uma única vez por conta. Quem já usou não ativa de novo —
  // o evento fica registrado em webhook_events e nada é liberado.
  if (plan === "teste24") {
    const { data: previous } = await admin
      .from("subscriptions")
      .select("id")
      .ilike("email", email)
      .eq("plan", "teste24")
      .limit(1);
    if (profile?.trial_used_at || previous?.length) {
      return `teste24 recusado: ${email} já usou o Teste 24 horas (uma única vez por conta); só PRO/Premium`;
    }
  }

  // Renovação de PRO/Premium soma ao vencimento que ainda resta (+31 dias).
  // Teste não renova: é uma única vez por conta (checagem acima).
  let startsAt = now;
  let expiresAt = new Date(now.getTime() + PLAN_DAYS[plan] * 24 * 60 * 60 * 1000);
  if (plan !== "teste24") {
    const { data: current } = await admin
      .from("subscriptions")
      .select("id, expires_at")
      .ilike("email", email)
      .eq("plan", plan)
      .in("status", ["active", "canceled"])
      .order("expires_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (current && new Date(current.expires_at).getTime() > now.getTime()) {
      startsAt = new Date(current.expires_at);
      expiresAt = new Date(startsAt.getTime() + PLAN_DAYS[plan] * 24 * 60 * 60 * 1000);
      const { error } = await admin
        .from("subscriptions")
        .update({
          status: "active",
          expires_at: expiresAt.toISOString(),
          provider_order_id: event.orderId || undefined,
          updated_at: now.toISOString(),
        })
        .eq("id", current.id);
      if (error) throw error;
      return `${plan} renovado para ${email} até ${expiresAt.toISOString()}`;
    }
  }

  const { error } = await admin.from("subscriptions").insert({
    email,
    user_id: profile?.id ?? null,
    plan,
    status: "active",
    provider: event.provider,
    provider_order_id: event.orderId,
    provider_product_id: event.productId,
    starts_at: startsAt.toISOString(),
    expires_at: expiresAt.toISOString(),
  });
  if (error) {
    if (plan === "teste24" && /duplicate|unique/i.test(error.message)) {
      return `teste24 recusado: ${email} já usou o Teste 24 horas (uma única vez por conta); só PRO/Premium`;
    }
    throw error;
  }
  if (plan === "teste24" && profile?.id) {
    await admin
      .from("profiles")
      .update({ trial_used_at: startsAt.toISOString() })
      .eq("id", profile.id)
      .is("trial_used_at", null);
  }
  return `${plan} ativado para ${email} até ${expiresAt.toISOString()}`;
}

/** Qual plano um produto/oferta da Kiwify representa (variáveis de ambiente). */
export function planForProductId(productId: string): PaidPlan | null {
  if (!productId) return null;
  const lists: [PaidPlan, string | undefined][] = [
    ["teste24", process.env.KIWIFY_PRODUCT_TESTE24_IDS],
    ["pro", process.env.KIWIFY_PRODUCT_PRO_IDS],
    ["premium", process.env.KIWIFY_PRODUCT_PREMIUM_IDS],
  ];
  for (const [plan, raw] of lists) {
    const ids = (raw ?? "").split(",").map((s) => s.trim()).filter(Boolean);
    if (ids.includes(productId)) return plan;
  }
  return null;
}
