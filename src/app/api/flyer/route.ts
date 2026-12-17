import { requireAccount, requireActivePlan, jsonError, HttpError } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase-server";
import { rateLimit, checkAiCeiling } from "@/lib/rate-limit";
import { readFlyer, type FlyerImage } from "@/lib/ai";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/**
 * Lê o folheto pronto (até 4 páginas já comprimidas no navegador).
 * As imagens vão direto para a IA e NÃO ficam guardadas: nada de encher
 * o Storage do plano gratuito com folheto de cliente.
 */
const MAX_IMAGE_BASE64 = 2_800_000; // ~2 MB por página comprimida

export async function POST(req: Request) {
  try {
    const account = await requireAccount(req);
    requireActivePlan(account);
    rateLimit(`flyer:${account.userId}`, 6);
    checkAiCeiling(account, "flyer");

    const body = (await req.json()) as {
      images?: { dataBase64?: string; mimeType?: string }[];
      today?: string;
    };
    const images: FlyerImage[] = (body.images ?? []).slice(0, 4).map((img) => {
      const dataBase64 = String(img.dataBase64 ?? "");
      if (dataBase64.length < 100 || dataBase64.length > MAX_IMAGE_BASE64) {
        throw new HttpError(413, "Folheto muito grande. Envie a foto de novo, mais leve.");
      }
      const mimeType =
        img.mimeType === "image/png" ? "image/png"
        : img.mimeType === "image/webp" ? "image/webp"
        : "image/jpeg";
      return { dataBase64, mimeType } as FlyerImage;
    });
    if (!images.length) {
      throw new HttpError(400, "Envie pelo menos uma imagem do folheto.");
    }
    const today =
      body.today && /^\d{4}-\d{2}-\d{2}$/.test(body.today)
        ? body.today
        : new Date().toISOString().slice(0, 10);

    const result = await readFlyer(images, today);

    await supabaseAdmin().rpc("bump_ai_usage", {
      p_user_id: account.userId,
      p_kind: "flyer",
    });
    return Response.json(result);
  } catch (e) {
    return jsonError(e);
  }
}
