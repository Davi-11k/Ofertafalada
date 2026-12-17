import { requireAccount, jsonError, HttpError, type Account } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase-server";
import { uploadDataUrlImage, signedAssetUrl, deleteAsset } from "@/lib/storage";
import { emptyProfile, type Profile } from "@/lib/oferta";

export const dynamic = "force-dynamic";

/**
 * Comércios da conta: Teste/PRO têm 1, Premium até 3, dono sem limite.
 * GET devolve a lista + o comércio selecionado (?businessId=) com calendário.
 */
async function listBusinesses(account: Account) {
  const { data } = await supabaseAdmin()
    .from("businesses")
    .select("*")
    .eq("user_id", account.userId)
    .order("created_at", { ascending: true });
  return data ?? [];
}

function toProfile(row: Record<string, unknown> | undefined, logo: string): Profile {
  return {
    ...emptyProfile,
    name: String(row?.name ?? ""),
    niche: String(row?.niche ?? emptyProfile.niche),
    whatsapp: String(row?.whatsapp ?? ""),
    address: String(row?.address ?? ""),
    hours: String(row?.hours ?? ""),
    logo,
    brandColor: String(row?.brand_color ?? emptyProfile.brandColor),
  };
}

export async function GET(req: Request) {
  try {
    const account = await requireAccount(req);
    const wanted = new URL(req.url).searchParams.get("businessId") ?? "";
    const rows = await listBusinesses(account);
    const row = rows.find((r) => r.id === wanted) ?? rows[0];
    const calendar = (row?.calendar ?? { done: Array(7).fill(false) }) as { done?: boolean[] };
    return Response.json({
      businesses: rows.map((r) => ({ id: r.id, name: r.name || "Meu comércio" })),
      businessId: row?.id ?? "",
      profile: toProfile(row, await signedAssetUrl(row?.logo_url ?? "")),
      calendarDone: calendar.done ?? Array(7).fill(false),
    });
  } catch (e) {
    return jsonError(e);
  }
}

/** Cria outro comércio (Premium até 3; dono sem limite). */
export async function POST(req: Request) {
  try {
    const account = await requireAccount(req);
    const rows = await listBusinesses(account);
    if (rows.length >= account.businessesLimit) {
      throw new HttpError(
        403,
        account.plan === "premium"
          ? "O Premium permite até 3 comércios e você já está no limite."
          : "Seu plano permite 1 comércio. No Premium você cadastra até 3.",
      );
    }
    const { data, error } = await supabaseAdmin()
      .from("businesses")
      .insert({ user_id: account.userId })
      .select("id")
      .single();
    if (error) throw error;
    return Response.json({ businessId: data.id });
  } catch (e) {
    return jsonError(e);
  }
}

export async function PUT(req: Request) {
  try {
    const account = await requireAccount(req);
    const body = (await req.json()) as {
      businessId?: string;
      profile?: Partial<Profile>;
      calendarDone?: boolean[];
    };
    const admin = supabaseAdmin();
    const rows = await listBusinesses(account);
    const existing = rows.find((r) => r.id === body.businessId) ?? rows[0];
    if (!existing) throw new HttpError(404, "Comércio não encontrado.");

    let logoPath: string = existing.logo_url ?? "";
    const logo = body.profile?.logo ?? "";
    if (logo.startsWith("data:")) {
      const newPath = await uploadDataUrlImage(account.userId, "logo", logo);
      await deleteAsset(logoPath);
      logoPath = newPath;
    } else if (logo === "" && body.profile && "logo" in body.profile) {
      await deleteAsset(logoPath);
      logoPath = "";
    }

    const p = body.profile ?? {};
    const { error } = await admin
      .from("businesses")
      .update({
        name: String(p.name ?? "").slice(0, 120),
        niche: String(p.niche ?? "mercado").slice(0, 40),
        whatsapp: String(p.whatsapp ?? "").slice(0, 40),
        address: String(p.address ?? "").slice(0, 200),
        hours: String(p.hours ?? "").slice(0, 120),
        logo_url: logoPath,
        brand_color: String(p.brandColor ?? "#075E3B").slice(0, 9),
        calendar: {
          done: Array.isArray(body.calendarDone)
            ? body.calendarDone.slice(0, 7).map(Boolean)
            : Array(7).fill(false),
        },
        updated_at: new Date().toISOString(),
      })
      .eq("id", existing.id)
      .eq("user_id", account.userId);
    if (error) throw error;
    return Response.json({ ok: true, logo: await signedAssetUrl(logoPath) });
  } catch (e) {
    return jsonError(e);
  }
}

/** Exclui um comércio (não deixa excluir o último). */
export async function DELETE(req: Request) {
  try {
    const account = await requireAccount(req);
    const businessId = new URL(req.url).searchParams.get("businessId") ?? "";
    const rows = await listBusinesses(account);
    if (rows.length <= 1) {
      throw new HttpError(400, "Você precisa manter pelo menos um comércio.");
    }
    const row = rows.find((r) => r.id === businessId);
    if (!row) throw new HttpError(404, "Comércio não encontrado.");
    await deleteAsset(row.logo_url ?? "");
    const { error } = await supabaseAdmin()
      .from("businesses")
      .delete()
      .eq("id", row.id)
      .eq("user_id", account.userId);
    if (error) throw error;
    return Response.json({ ok: true });
  } catch (e) {
    return jsonError(e);
  }
}
