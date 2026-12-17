import { supabaseAdmin } from "@/lib/supabase-server";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Limpeza programada diária (cron da Vercel, ver vercel.json):
 * apaga áudio/folheto temporário velho para o plano gratuito do Supabase
 * (1 GB de arquivos) não encher. Também mantém o projeto acordado —
 * projeto gratuito pausa após ~1 semana sem uso, e este cron usa o banco
 * todo dia. Protegido pelo CRON_SECRET (a Vercel manda no Authorization).
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET ?? "";
  const auth = req.headers.get("authorization") ?? "";
  if (secret && auth !== `Bearer ${secret}`) {
    return Response.json({ error: "não autorizado" }, { status: 401 });
  }
  const ttlDays = Math.max(1, Number(process.env.TEMP_FILE_TTL_DAYS || 2));
  const cutoff = Date.now() - ttlDays * 24 * 60 * 60 * 1000;
  const admin = supabaseAdmin();
  const removed: Record<string, number> = {};

  for (const bucket of ["temp-audio", "temp-flyers"]) {
    let count = 0;
    const { data: folders } = await admin.storage.from(bucket).list("", { limit: 100 });
    for (const folder of folders ?? []) {
      const prefix = folder.id ? "" : folder.name;
      const { data: files } = await admin.storage
        .from(bucket)
        .list(prefix, { limit: 1000 });
      const old = (files ?? [])
        .filter((f) => f.created_at && new Date(f.created_at).getTime() < cutoff)
        .map((f) => (prefix ? `${prefix}/${f.name}` : f.name));
      if (old.length) {
        await admin.storage.from(bucket).remove(old);
        count += old.length;
      }
    }
    removed[bucket] = count;
  }

  // Cache de narração sem uso há 30 dias + eventos de webhook antigos.
  await admin.rpc("cleanup_old_rows", { p_days: 30 });

  return Response.json({ ok: true, removed, ttlDays });
}
