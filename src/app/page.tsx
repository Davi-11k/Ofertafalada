import Link from "next/link";
import { Mic, Send, Video } from "lucide-react";
import { loadSettings } from "@/lib/auth";
import { NICHES } from "@/lib/oferta";
import { Plans } from "@/components/Plans";

export const dynamic = "force-dynamic";

/** Página inicial: o que é, como funciona e os 3 planos (sem plano gratuito). */
export default async function Home() {
  const settings = await loadSettings();
  return (
    <main>
      <header className="bg-[#075E3B] text-white">
        <div className="mx-auto max-w-6xl px-4 py-5">
          <div className="flex items-center justify-between gap-3">
            <p className="font-display text-2xl">
              Oferta<span className="text-[#FFC400]">Falada</span>
            </p>
            <Link
              href="/login"
              className="rounded-xl bg-[#FFC400] px-4 py-2 font-black text-[#1A1400]"
            >
              Entrar
            </Link>
          </div>
          <div className="py-10 text-center">
            <h1 className="mx-auto max-w-3xl font-display text-4xl leading-tight md:text-5xl">
              Envie o folheto pronto. Receba o vídeo de ofertas{" "}
              <span className="text-[#FFC400]">narrado por locutor de IA</span>.
            </h1>
            <p className="mx-auto mt-4 max-w-2xl text-lg font-semibold text-white/90">
              Vídeo de 10 segundos, pronto para postar todo dia no Status do
              WhatsApp e no Instagram Reels — sem você precisar fazer arte.
            </p>
            <Link
              href="/login"
              className="mt-7 inline-block rounded-2xl bg-[#FFC400] px-7 py-4 text-lg font-black text-[#1A1400]"
            >
              Começar agora
            </Link>
          </div>
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-4 py-10">
        <div className="grid gap-4 md:grid-cols-3">
          {[
            {
              icon: Send,
              title: "1. Envie o folheto",
              text: "O encarte ou cardápio digital que você já manda no WhatsApp dos clientes. Pode mandar várias páginas.",
            },
            {
              icon: Mic,
              title: "2. A IA lê e narra",
              text: "Ofertas, preços e validade lidos automaticamente. Você confere, escolhe o locutor e ouve a prévia.",
            },
            {
              icon: Video,
              title: "3. Baixe e poste",
              text: "Vídeo de 10 segundos com a narração gravada dentro do arquivo, direto no seu celular.",
            },
          ].map((step) => (
            <div key={step.title} className="rounded-3xl bg-[var(--surface)] p-5 shadow-sm">
              <step.icon size={28} className="text-[#075E3B]" />
              <h2 className="mt-3 text-lg font-black">{step.title}</h2>
              <p className="mt-1 font-semibold text-[var(--dim)]">{step.text}</p>
            </div>
          ))}
        </div>

        <h2 className="mt-12 text-center font-display text-3xl">Funciona para o seu ramo</h2>
        <p className="mx-auto mt-3 flex max-w-4xl flex-wrap justify-center gap-2">
          {NICHES.map((n) => (
            <span
              key={n.id}
              className="rounded-full bg-[var(--surface)] px-3 py-1.5 text-sm font-bold shadow-sm"
            >
              {n.emoji} {n.label}
            </span>
          ))}
        </p>

        <h2 className="mt-14 text-center font-display text-3xl">Planos</h2>
        <p className="mt-2 text-center font-semibold text-[var(--dim)]">
          Teste por 24 horas ou assine. Todos os planos têm tudo liberado e
          nenhum vídeo sai com marca d&apos;água.
        </p>
        <div className="mt-6">
          <Plans settings={settings} />
        </div>
        <p className="mt-6 text-center text-sm font-semibold text-[var(--dim)]">
          Pagou? Cadastre-se com o mesmo e-mail da compra que o plano libera
          automaticamente. Já tem conta?{" "}
          <Link href="/login" className="font-black text-[#075E3B] underline">
            Entrar
          </Link>
          .
        </p>
      </section>

      <footer className="border-t border-[var(--border)] py-6 text-center text-sm font-semibold text-[var(--dim)]">
        OfertaFalada — vídeos de ofertas narrados para comércios.
      </footer>
    </main>
  );
}
