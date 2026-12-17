"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabaseBrowser } from "@/lib/supabase-browser";

const inputCls =
  "w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-3 text-base outline-none focus:border-[#075E3B]";

/** Login e cadastro do cliente (Supabase Auth, e-mail + senha). */
export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"entrar" | "cadastrar">("entrar");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    supabaseBrowser()
      .auth.getSession()
      .then(({ data }) => {
        if (data.session) router.replace("/studio");
      })
      .catch(() => undefined);
  }, [router]);

  async function entrarComGoogle() {
    setBusy(true);
    setError("");
    try {
      const { error } = await supabaseBrowser().auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: `${window.location.origin}/auth/callback` },
      });
      if (error) throw error;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao entrar com o Google.");
      setBusy(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const supabase = supabaseBrowser();
      if (mode === "entrar") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        router.replace("/studio");
      } else {
        const { data, error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;
        if (data.session) {
          router.replace("/studio");
        } else {
          setNotice(
            "Conta criada! Confirme o e-mail que enviamos para você e depois entre aqui. Use o mesmo e-mail da compra para o plano liberar sozinho.",
          );
          setMode("entrar");
        }
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Erro ao entrar.";
      setError(
        /invalid login credentials/i.test(message)
          ? "E-mail ou senha incorretos. Confira e tente de novo."
          : /already registered/i.test(message)
            ? "Esse e-mail já tem conta. Toque em Entrar."
            : /password/i.test(message)
              ? "A senha precisa ter pelo menos 6 caracteres."
              : message,
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-10">
      <Link href="/" className="text-center font-display text-3xl">
        Oferta<span className="text-[#075E3B]">Falada</span>
      </Link>
      <div className="mt-6 rounded-3xl bg-[var(--surface)] p-6 shadow-sm">
        <div className="grid grid-cols-2 gap-2">
          {(["entrar", "cadastrar"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`rounded-xl px-4 py-2.5 font-black ${
                mode === m ? "bg-[#075E3B] text-white" : "bg-[var(--bg)]"
              }`}
            >
              {m === "entrar" ? "Entrar" : "Criar conta"}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => void entrarComGoogle()}
          disabled={busy}
          className="mt-5 flex w-full items-center justify-center gap-3 rounded-xl border-2 border-[var(--border)] bg-white px-4 py-3.5 text-lg font-black text-[#1f1f1f] shadow-sm disabled:opacity-60"
        >
          <svg width="22" height="22" viewBox="0 0 48 48" aria-hidden="true">
            <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.7-.4-3.9z"/>
            <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/>
            <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-4.8C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/>
            <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.3-2.3 4.3-4.1 5.6l6.2 4.8C36.9 39.2 44 34 44 24c0-1.3-.1-2.7-.4-3.9z"/>
          </svg>
          Continuar com o Google
        </button>
        <div className="mt-5 flex items-center gap-3 text-sm font-bold text-[var(--dim)]">
          <span className="h-px flex-1 bg-[var(--border)]" /> ou com e-mail e senha <span className="h-px flex-1 bg-[var(--border)]" />
        </div>
        <form onSubmit={submit} className="mt-5 space-y-3">
          <label className="block">
            <span className="mb-1 block text-sm font-bold">E-mail</span>
            <input
              className={inputCls}
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="voce@seucomercio.com.br"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-bold">Senha</span>
            <input
              className={inputCls}
              type="password"
              required
              minLength={6}
              autoComplete={mode === "entrar" ? "current-password" : "new-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Mínimo 6 caracteres"
            />
          </label>
          {error && (
            <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-bold text-red-700">{error}</p>
          )}
          {notice && (
            <p className="rounded-xl bg-[#E6F4EA] px-3 py-2 text-sm font-bold text-[#075E3B]">{notice}</p>
          )}
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-[#075E3B] px-4 py-3.5 text-lg font-black text-white disabled:opacity-60"
          >
            {busy ? "Aguarde…" : mode === "entrar" ? "Entrar no estúdio" : "Criar minha conta"}
          </button>
        </form>
        <p className="mt-4 text-center text-sm font-semibold text-[var(--dim)]">
          Comprou um plano? Cadastre-se com o <strong>mesmo e-mail da compra</strong>{" "}
          que ele libera automaticamente. Ainda não comprou?{" "}
          <Link href="/" className="font-black text-[#075E3B] underline">
            Ver planos
          </Link>
          .
        </p>
      </div>
    </main>
  );
}
