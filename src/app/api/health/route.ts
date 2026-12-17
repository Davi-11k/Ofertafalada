export const dynamic = "force-dynamic";

/** Saúde do site + ajuda a manter o projeto gratuito do Supabase acordado. */
export async function GET() {
  let database = "não configurado";
  try {
    const { supabaseAdmin } = await import("@/lib/supabase-server");
    const { error } = await supabaseAdmin()
      .from("settings")
      .select("key")
      .limit(1);
    database = error ? `erro: ${error.message}` : "ok";
  } catch (e) {
    database = e instanceof Error ? e.message : "erro";
  }
  return Response.json({ ok: database === "ok", database, app: "OfertaFalada" });
}
