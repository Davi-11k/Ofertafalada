import { requireAccount, jsonError, HttpError } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase-server";

export const dynamic = "force-dynamic";

/**
 * Histórico de criações: guarda só ofertas/roteiro/modelo em JSON leve.
 * O vídeo final NÃO fica no servidor (baixa direto no aparelho) — é isso
 * que faz o plano gratuito do Supabase durar.
 */
const MAX_PAYLOAD_BYTES = 300_000;

export async function GET(req: Request) {
  try {
    const account = await requireAccount(req);
    const { data } = await supabaseAdmin()
      .from("creations")
      .select("id, title, payload, business_id, created_at")
      .eq("user_id", account.userId)
      .order("created_at", { ascending: false })
      .limit(100);
    return Response.json({
      creations: (data ?? []).map((r) => ({
        id: r.id,
        title: r.title,
        payload: r.payload,
        businessId: r.business_id ?? "",
        createdAt: r.created_at,
      })),
    });
  } catch (e) {
    return jsonError(e);
  }
}

export async function POST(req: Request) {
  try {
    const account = await requireAccount(req);
    const body = (await req.json()) as {
      title?: string;
      payload?: unknown;
      businessId?: string;
      duplicateId?: number;
    };
    const admin = supabaseAdmin();

    if (body.duplicateId) {
      const { data: src } = await admin
        .from("creations")
        .select("title, payload, business_id")
        .eq("id", body.duplicateId)
        .eq("user_id", account.userId)
        .maybeSingle();
      if (!src) throw new HttpError(404, "Criação não encontrada.");
      const { data, error } = await admin
        .from("creations")
        .insert({
          user_id: account.userId,
          title: `${src.title} (cópia)`.slice(0, 160),
          payload: src.payload,
          business_id: src.business_id,
        })
        .select("id")
        .single();
      if (error) throw error;
      return Response.json({ id: data.id });
    }

    const title = String(body.title ?? "").trim().slice(0, 160);
    if (!title) throw new HttpError(400, "Dê um título para a criação.");
    const payloadJson = JSON.stringify(body.payload ?? {});
    if (payloadJson.length > MAX_PAYLOAD_BYTES) {
      throw new HttpError(
        413,
        "Criação grande demais para o histórico. Salve sem as fotos do folheto.",
      );
    }
    const { data, error } = await admin
      .from("creations")
      .insert({
        user_id: account.userId,
        title,
        payload: body.payload ?? {},
        business_id: body.businessId || null,
      })
      .select("id")
      .single();
    if (error) throw error;

    // Histórico enxuto: mantém as 100 mais recentes por usuário.
    const { data: old } = await admin
      .from("creations")
      .select("id")
      .eq("user_id", account.userId)
      .order("created_at", { ascending: false })
      .range(100, 500);
    if (old?.length) {
      await admin.from("creations").delete().in("id", old.map((r) => r.id));
    }
    return Response.json({ id: data.id });
  } catch (e) {
    return jsonError(e);
  }
}

export async function DELETE(req: Request) {
  try {
    const account = await requireAccount(req);
    const id = Number(new URL(req.url).searchParams.get("id"));
    if (!id) throw new HttpError(400, "Criação inválida.");
    const { error } = await supabaseAdmin()
      .from("creations")
      .delete()
      .eq("id", id)
      .eq("user_id", account.userId);
    if (error) throw error;
    return Response.json({ ok: true });
  } catch (e) {
    return jsonError(e);
  }
}
