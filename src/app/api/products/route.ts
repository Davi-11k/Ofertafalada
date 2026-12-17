import { requireAccount, jsonError, HttpError } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase-server";
import { uploadDataUrlImage, signedAssetUrl, deleteAsset } from "@/lib/storage";

export const dynamic = "force-dynamic";

interface ProductInput {
  name: string;
  price?: string;
  oldPrice?: string;
  unit?: string;
  photo?: string;
  businessId?: string;
}

/** Catálogo reutilizável do cliente (foto comprimida no Storage). */
export async function GET(req: Request) {
  try {
    const account = await requireAccount(req);
    const { data } = await supabaseAdmin()
      .from("offers")
      .select("*")
      .eq("user_id", account.userId)
      .order("created_at", { ascending: false })
      .limit(500);
    const products = await Promise.all(
      (data ?? []).map(async (r) => ({
        id: r.id,
        name: r.name,
        price: r.price,
        oldPrice: r.old_price,
        unit: r.unit,
        photo: await signedAssetUrl(r.photo_url ?? ""),
        businessId: r.business_id ?? "",
        createdAt: r.created_at,
      })),
    );
    return Response.json({ products });
  } catch (e) {
    return jsonError(e);
  }
}

export async function POST(req: Request) {
  try {
    const account = await requireAccount(req);
    const body = (await req.json()) as { items?: ProductInput[] } & ProductInput;
    const items = (body.items ?? [body]).slice(0, 300);
    if (!items.length || items.some((i) => !i.name?.trim())) {
      throw new HttpError(400, "Digite o nome do produto.");
    }
    const rows = [];
    for (const item of items) {
      let photoPath = "";
      if (item.photo?.startsWith("data:")) {
        photoPath = await uploadDataUrlImage(account.userId, "catalogo", item.photo);
      }
      rows.push({
        user_id: account.userId,
        name: item.name.trim().slice(0, 120),
        price: String(item.price ?? "").slice(0, 30),
        old_price: String(item.oldPrice ?? "").slice(0, 30),
        unit: String(item.unit ?? "un").slice(0, 20),
        photo_url: photoPath,
        business_id: item.businessId || null,
      });
    }
    const { error } = await supabaseAdmin().from("offers").insert(rows);
    if (error) throw error;
    return Response.json({ added: rows.length });
  } catch (e) {
    return jsonError(e);
  }
}

export async function DELETE(req: Request) {
  try {
    const account = await requireAccount(req);
    const id = new URL(req.url).searchParams.get("id");
    const admin = supabaseAdmin();
    if (id === "all") {
      const { data } = await admin
        .from("offers")
        .select("photo_url")
        .eq("user_id", account.userId);
      for (const row of data ?? []) await deleteAsset(row.photo_url ?? "");
      const { error } = await admin.from("offers").delete().eq("user_id", account.userId);
      if (error) throw error;
      return Response.json({ ok: true });
    }
    const numericId = Number(id);
    if (!numericId) throw new HttpError(400, "Produto inválido.");
    const { data } = await admin
      .from("offers")
      .select("photo_url")
      .eq("id", numericId)
      .eq("user_id", account.userId)
      .maybeSingle();
    await deleteAsset(data?.photo_url ?? "");
    const { error } = await admin
      .from("offers")
      .delete()
      .eq("id", numericId)
      .eq("user_id", account.userId);
    if (error) throw error;
    return Response.json({ ok: true });
  } catch (e) {
    return jsonError(e);
  }
}
