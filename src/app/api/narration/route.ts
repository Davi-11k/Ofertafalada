import { createHash } from "node:crypto";
import { requireAccount, requireActivePlan, jsonError, HttpError } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase-server";
import { rateLimit, checkAiCeiling } from "@/lib/rate-limit";
import { synthesizeNarration, VOICE_STYLE_IDS, type VoiceStyle } from "@/lib/ai";
import { normalizeSpokenText, VOICE_STYLES } from "@/lib/oferta";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/**
 * Narração do locutor gravada dentro do vídeo de 10 segundos.
 * - O texto passa SEMPRE pela normalização da fala no servidor: preço limpo
 *   por extenso, sem abreviação de unidade ("R$ 15,99/un" vira só
 *   "quinze e noventa e nove", sem o "u" no final), quilo/litro/dúzia/
 *   por mês por extenso. Vale para qualquer folheto e qualquer nicho.
 * - Cache por roteiro+voz no bucket temporário: repetir não cobra de novo.
 * - A prévia "Ouvir o locutor" toca este mesmo áudio do arquivo final.
 */
export async function POST(req: Request) {
  try {
    const account = await requireAccount(req);
    requireActivePlan(account);
    rateLimit(`narration:${account.userId}`, 12);

    const body = (await req.json()) as { script?: string; style?: string };
    const style = (VOICE_STYLE_IDS as string[]).includes(body.style ?? "")
      ? (body.style as VoiceStyle)
      : "animado";
    // Todos os planos pagos têm tudo liberado; a checagem fica como trava
    // futura caso algum estilo volte a ser exclusivo.
    void VOICE_STYLES;

    const spoken = normalizeSpokenText(String(body.script ?? "").slice(0, 600));
    if (!spoken) {
      throw new HttpError(400, "Escreva o roteiro da locução.");
    }

    const provider = (process.env.TTS_PROVIDER || "gemini").toLowerCase();
    const cacheKey = createHash("sha256")
      .update(`fala-v2\n${provider}\n${style}\n${spoken}`)
      .digest("hex");
    const admin = supabaseAdmin();

    const { data: cached } = await admin
      .from("narration_cache")
      .select("storage_path, content_type")
      .eq("cache_key", cacheKey)
      .maybeSingle();

    if (cached?.storage_path) {
      const { data: signed } = await admin.storage
        .from("temp-audio")
        .createSignedUrl(cached.storage_path, 60 * 60);
      if (signed?.signedUrl) {
        await admin
          .from("narration_cache")
          .update({ last_used_at: new Date().toISOString() })
          .eq("cache_key", cacheKey);
        return Response.json({
          key: cacheKey, url: signed.signedUrl, script: spoken, cached: true,
        });
      }
    }

    checkAiCeiling(account, "narration");
    const audio = await synthesizeNarration(spoken, style);
    const path = `narracao/${cacheKey}.${audio.extension}`;
    const { error: uploadError } = await admin.storage
      .from("temp-audio")
      .upload(path, audio.bytes, { contentType: audio.contentType, upsert: true });
    if (uploadError) throw new HttpError(502, "Gerei a voz, mas não consegui guardá-la. Tente de novo.");

    await admin.from("narration_cache").upsert({
      cache_key: cacheKey,
      script: spoken,
      voice_style: style,
      storage_path: path,
      content_type: audio.contentType,
      last_used_at: new Date().toISOString(),
    });
    await admin.rpc("bump_ai_usage", { p_user_id: account.userId, p_kind: "narration" });

    const { data: signed } = await admin.storage
      .from("temp-audio")
      .createSignedUrl(path, 60 * 60);
    if (!signed?.signedUrl) {
      throw new HttpError(502, "Gerei a voz, mas não consegui entregá-la. Tente de novo.");
    }
    return Response.json({
      key: cacheKey, url: signed.signedUrl, script: spoken, cached: false,
    });
  } catch (e) {
    return jsonError(e);
  }
}
