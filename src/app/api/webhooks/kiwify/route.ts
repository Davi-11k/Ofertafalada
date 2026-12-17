import { createHmac, timingSafeEqual } from "node:crypto";
import { applyPaymentEvent, planForProductId, type PaymentEvent } from "@/lib/subscriptions";

export const dynamic = "force-dynamic";

/**
 * Webhook da Kiwify (Apps > Webhooks): libera/revoga o plano pelo e-mail
 * do comprador. O produto comprado define o plano:
 *   KIWIFY_PRODUCT_TESTE24_IDS -> Teste 24h (R$ 30, 3 vídeos, 1x por conta)
 *   KIWIFY_PRODUCT_PRO_IDS     -> PRO (R$ 70/mês)
 *   KIWIFY_PRODUCT_PREMIUM_IDS -> Premium (R$ 150/mês)
 * Assinatura: a Kiwify manda ?signature= HMAC-SHA1 do corpo com o token
 * do webhook (KIWIFY_WEBHOOK_TOKEN). Sem token configurado, aceita sem
 * verificar (só para testar) — configure antes de vender.
 */
export async function POST(req: Request) {
  const rawBody = await req.text();
  const token = process.env.KIWIFY_WEBHOOK_TOKEN ?? "";
  if (token) {
    const signature = new URL(req.url).searchParams.get("signature") ?? "";
    const expected = createHmac("sha1", token).update(rawBody).digest("hex");
    const ok =
      signature.length === expected.length &&
      timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
    if (!ok) {
      return Response.json({ error: "assinatura inválida" }, { status: 401 });
    }
  }

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(rawBody) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "JSON inválido" }, { status: 400 });
  }

  const event = parseKiwify(payload);
  try {
    const result = await applyPaymentEvent(event);
    console.log("[kiwify webhook]", result);
    return Response.json({ ok: true, result });
  } catch (e) {
    console.error("[kiwify webhook]", e);
    return Response.json({ error: "falha ao processar" }, { status: 500 });
  }
}

function str(v: unknown): string {
  return typeof v === "string" ? v : v == null ? "" : String(v);
}

function parseKiwify(p: Record<string, unknown>): PaymentEvent {
  const product = (p.Product ?? p.product ?? {}) as Record<string, unknown>;
  const customer = (p.Customer ?? p.customer ?? {}) as Record<string, unknown>;
  const productId =
    str(product.product_id) || str(p.product_id) || str(product.id) ||
    str(p.offer_id) || str(product.offer_id);
  const orderId = str(p.order_id) || str(p.id);
  const type = str(p.webhook_event_type) || str(p.event);
  const status = str(p.order_status) || str(p.status);
  const email = str(customer.email) || str(p.email) || str(p.customer_email);

  let kind: PaymentEvent["kind"] = "ignored";
  if (type === "order_approved" || status === "paid" || status === "approved") kind = "approved";
  else if (type === "subscription_renewed") kind = "renewed";
  else if (type === "subscription_canceled" || type === "subscription_cancelled") kind = "canceled";
  else if (type === "order_refunded" || status === "refunded") kind = "refunded";
  else if (type === "chargeback" || status === "chargedback") kind = "chargeback";
  else if (type === "subscription_late" || status === "late") kind = "late";
  // pix_created, billet_created, order_refused, abandoned_cart: ignorados.

  return {
    provider: "kiwify",
    eventKey: `${orderId || email}:${type || status}`,
    kind,
    email,
    plan: planForProductId(productId),
    orderId,
    productId,
  };
}
