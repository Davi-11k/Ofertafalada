import { supabaseAdmin } from "./supabase-server";
import { HttpError } from "./auth";

/**
 * Arquivos no Supabase Storage (plano gratuito: 1 GB no total).
 * O navegador já comprime foto/logo antes de enviar; aqui só validamos
 * tamanho/tipo e guardamos na pasta do próprio usuário.
 */

const MAX_IMAGE_BYTES = 600_000; // ~600 KB por foto já comprimida

export async function uploadDataUrlImage(
  userId: string,
  folder: string,
  dataUrl: string,
): Promise<string> {
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!match) throw new HttpError(400, "Imagem inválida. Envie uma foto JPG ou PNG.");
  const contentType = match[1]!;
  const bytes = Buffer.from(match[2]!, "base64");
  if (bytes.length > MAX_IMAGE_BYTES) {
    throw new HttpError(413, "Foto muito grande. Tente uma foto menor.");
  }
  const ext = contentType === "image/png" ? "png" : contentType === "image/webp" ? "webp" : "jpg";
  const path = `${userId}/${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await supabaseAdmin()
    .storage.from("business-assets")
    .upload(path, bytes, { contentType, upsert: false });
  if (error) throw new HttpError(502, `Não consegui guardar a foto: ${error.message}`);
  return path;
}

/** Link temporário (7 dias) para exibir a imagem; "" se não houver caminho. */
export async function signedAssetUrl(path: string): Promise<string> {
  if (!path) return "";
  if (path.startsWith("http")) return path;
  const { data } = await supabaseAdmin()
    .storage.from("business-assets")
    .createSignedUrl(path, 60 * 60 * 24 * 7);
  return data?.signedUrl ?? "";
}

export async function deleteAsset(path: string): Promise<void> {
  if (!path || path.startsWith("http")) return;
  await supabaseAdmin().storage.from("business-assets").remove([path]);
}
