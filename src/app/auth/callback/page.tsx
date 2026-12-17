"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase-browser";

/** Retorno do login com Google: troca o código pela sessão e entra no estúdio. */
export default function AuthCallbackPage() {
  const router = useRouter();
  useEffect(() => {
    (async () => {
      const supabase = supabaseBrowser();
      const code = new URLSearchParams(window.location.search).get("code");
      if (code) await supabase.auth.exchangeCodeForSession(code).catch(() => undefined);
      const { data } = await supabase.auth.getSession();
      router.replace(data.session ? "/studio" : "/login");
    })().catch(() => router.replace("/login"));
  }, [router]);
  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <p className="font-display text-2xl">Entrando no OfertaFalada…</p>
    </main>
  );
}
