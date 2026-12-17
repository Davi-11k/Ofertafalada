import { applyPaymentEvent, type PaidPlan, type PaymentEvent } from "@/lib/subscriptions";

export const dynamic = "force-dynamic";

/**
 * Webhook genérico para outras plataformas de pagamento (Hotmart, Eduzz,
 * Asaas, Stripe via automação etc.). Protegido pelo segredo
 * GENERIC_WEBHOOK_SECRET no cabeçalho "x-webhook-secret".
 *
 * Corpo esperado (JSON):
 * {
 *   "event": "approved" | "renewed" | "canceled" | "refunded" |
 *            "chargeback" | "late",
 *   "email": "comprador@exemplo.com",
 *   "plan": "teste24" | "pro" | "premium",
 *   "orderId": "id-do-pedido-na-plataforma"
 * }
 */
export async function POST(req: Request) {
  const secret = process.env.GENERIC_WEBHOOK_SECRET ?? "";
  if (!secret || req.headers.get("x-webhook-secret") !== secret) {
    return Response.json({ error: "não autorizado" }, { status: 401 });
  }
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "JSON inválido" }, { status: 400 });
  }
  const kinds = ["approved", "renewed", "canceled", "refunded", "chargeback", "late"];
  const plans: PaidPlan[] = ["teste24", "pro", "premium"];
  const event: PaymentEvent = {
    provider: "generic",
    eventKey: `${String(body.orderId ?? body.email ?? "")}:${String(body.event ?? "")}`,
    kind: kinds.includes(String(body.event))
      ? (body.event as PaymentEvent["kind"])
      : "ignored",
    email: String(body.email ?? ""),
    plan: plans.includes(body.plan as PaidPlan) ? (body.plan as PaidPlan) : null,
    orderId: String(body.orderId ?? ""),
    productId: "",
  };
  try {
    const result = await applyPaymentEvent(event);
    return Response.json({ ok: true, result });
  } catch (e) {
    console.error("[webhook genérico]", e);
    return Response.json({ error: "falha ao processar" }, { status: 500 });
  }
}
