import Link from "next/link";
import { ArrowRight, ArrowUpRight, BadgeCheck, Check, Mic, Send, Sparkles, Video } from "lucide-react";
import { loadSettings } from "@/lib/auth";
import { NICHES } from "@/lib/oferta";
import { Plans } from "@/components/Plans";
import { ARTE_OFERTA_FALADA } from "@/lib/arte";
import { NICHO_ARTES } from "@/lib/nichos-arte";

export const dynamic = "force-dynamic";

const FOREST = "#062E25";
const LIME = "#C3F54A";
const LILAC = "#DADAFF";
const CREAM = "#F3EFE5";

function Eyebrow({ children, dark = false }: { children: React.ReactNode; dark?: boolean }) {
  return (
    <p
      className="flex items-center gap-3 text-xs font-bold uppercase tracking-[0.22em]"
      style={{ color: dark ? LIME : "#136B54" }}
    >
      <span className="inline-block h-px w-8" style={{ background: dark ? LIME : "#136B54" }} />
      {children}
    </p>
  );
}

/** Página de vendas: design premium (verde-floresta, limão, lilás, creme) e copy social seller para o dono de comércio local. */
export default async function Home() {
  const settings = await loadSettings();
  return (
    <main style={{ background: FOREST }} className="px-3 pb-3 sm:px-5 sm:pb-5">
      {/* Navegação */}
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-3 py-5">
        <p className="font-display text-2xl font-bold lowercase text-white">
          oferta<span style={{ color: LIME }}>falada</span>
          <span style={{ color: LIME }}>.</span>
        </p>
        <nav className="hidden items-center gap-7 text-sm font-medium md:flex" style={{ color: CREAM }}>
          <a href="#como-funciona">Como funciona</a>
          <a href="#ramos">Para o seu ramo</a>
          <a href="#planos">Planos</a>
        </nav>
        <Link
          href="/login"
          className="flex items-center gap-1.5 rounded-full px-5 py-2.5 text-sm font-bold"
          style={{ background: LIME, color: FOREST }}
        >
          Entrar <ArrowUpRight size={16} />
        </Link>
      </header>

      {/* Hero */}
      <section className="mx-auto max-w-6xl rounded-[36px] px-6 py-14 sm:px-12" style={{ background: LILAC }}>
        <div className="flex justify-center">
          <Eyebrow>Para dono de comércio local</Eyebrow>
        </div>
        <h1
          className="font-display mx-auto mt-6 max-w-4xl text-center text-6xl font-semibold leading-[1.02] sm:text-7xl"
          style={{ color: FOREST }}
        >
          Seu folheto vira vídeo <em className="font-medium" style={{ color: "#136B54" }}>narrado</em> em segundos.
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-center text-xl leading-relaxed sm:text-2xl" style={{ color: "#33544A" }}>
          Você já manda o encarte no WhatsApp dos clientes. Agora ele vira um vídeo de ofertas com locutor
          profissional, pronto para o Status e para o Reels — sem gravar nada, sem contratar designer, sem perder
          tempo.
        </p>

        {/* Espaço reservado para o vídeo VSL */}
        <div
          className="relative mx-auto mt-12 flex aspect-video w-full max-w-3xl flex-col items-center justify-center gap-4 overflow-hidden rounded-[28px] shadow-2xl ring-1 ring-black/10"
          style={{ background: FOREST }}
          aria-label="Espaço reservado para o vídeo de apresentação"
        >
          <span
            className="flex h-20 w-20 items-center justify-center rounded-full shadow-lg"
            style={{ background: LIME, color: FOREST }}
          >
            <Video size={36} />
          </span>
          <p className="font-display text-2xl font-semibold text-white sm:text-3xl">
            Vídeo de <em style={{ color: LIME }}>apresentação</em>
          </p>
          <p className="px-6 text-center font-medium" style={{ color: "#C9D8CE" }}>
            Em breve: veja o OfertaFalada funcionando, do folheto ao vídeo narrado.
          </p>
        </div>

        <div className="mt-12 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/login"
            className="flex items-center gap-2 rounded-full px-8 py-4 text-lg font-bold text-white"
            style={{ background: FOREST }}
          >
            Quero vender mais <ArrowRight size={20} />
          </Link>
          <a
            href="#como-funciona"
            className="rounded-full border-2 px-8 py-4 text-lg font-bold"
            style={{ borderColor: FOREST, color: FOREST }}
          >
            Ver como funciona
          </a>
          <p className="flex w-full items-center justify-center gap-2 pt-2 text-sm font-semibold" style={{ color: "#33544A" }}>
            <BadgeCheck size={18} style={{ color: "#136B54" }} />
            Teste 24 horas por R$ 30 — sem marca d&apos;água, acesso completo.
          </p>
        </div>
      </section>

      {/* Como funciona */}
      <section id="como-funciona" className="mx-auto max-w-6xl px-2 py-16 sm:px-6">
        <div className="flex justify-center">
          <Eyebrow dark>Simples assim</Eyebrow>
        </div>
        <h2 className="font-display mx-auto mt-4 max-w-2xl text-center text-4xl font-semibold leading-tight text-white sm:text-5xl">
          Você envia o folheto. A gente faz o <em style={{ color: LIME }}>resto</em>.
        </h2>
        <div className="mt-12 grid gap-4 md:grid-cols-3">
          {[
            {
              icon: Send,
              color: LIME,
              title: "Envie o folheto pronto",
              text: "O encarte ou cardápio digital que você já manda para os clientes no WhatsApp. Pode enviar várias páginas de uma vez.",
            },
            {
              icon: Sparkles,
              color: LILAC,
              title: "A IA lê e o locutor narra",
              text: "Produtos, preços e validade são lidos automaticamente. Você confere, escolhe a voz do locutor e ouve a prévia antes de gerar.",
            },
            {
              icon: Video,
              color: CREAM,
              title: "Baixe e poste todo dia",
              text: "Vídeo de 10 segundos com a narração gravada dentro do arquivo, direto no seu celular. Status do WhatsApp e Reels, todo dia.",
            },
          ].map((step, i) => (
            <div key={step.title} className="rounded-[24px] bg-white/5 p-7 ring-1 ring-white/10">
              <span
                className="flex h-12 w-12 items-center justify-center rounded-full"
                style={{ background: step.color, color: FOREST }}
              >
                <step.icon size={22} />
              </span>
              <p className="mt-5 text-xs font-bold uppercase tracking-[0.22em]" style={{ color: LIME }}>
                Passo {i + 1}
              </p>
              <h3 className="font-display mt-2 text-2xl font-semibold text-white">{step.title}</h3>
              <p className="mt-2 leading-relaxed" style={{ color: "#C9D8CE" }}>
                {step.text}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Manifesto + números */}
      <section className="mx-auto max-w-6xl rounded-[36px] px-6 py-12 sm:px-12" style={{ background: CREAM }}>
        <div className="grid items-center gap-10 md:grid-cols-2">
          <div>
            <Eyebrow>Feito para quem vende todo dia</Eyebrow>
            <p className="font-display mt-5 text-3xl font-medium leading-snug sm:text-4xl" style={{ color: FOREST }}>
              Seu cliente está no celular 📱 rolando o Status. Quem aparece todo dia com oferta{" "}
              <em style={{ color: "#136B54" }}>narrada e bonita</em> vende primeiro. Quem só manda foto do folheto,
              fica para depois.
            </p>
            <ul className="mt-7 space-y-3 font-semibold" style={{ color: "#33544A" }}>
              {[
                "Sem gravar vídeo nem aparecer na câmera",
                "Preço falado certinho, do jeito que está no folheto",
                "Validade da promoção anunciada no vídeo",
                "Legenda e texto de transmissão prontos para copiar",
              ].map((item) => (
                <li key={item} className="flex gap-2.5">
                  <Check size={20} className="shrink-0" style={{ color: "#136B54" }} /> {item}
                </li>
              ))}
            </ul>
          </div>
          <div className="grid grid-cols-2 gap-4">
            {[
              { n: "10s", label: "de vídeo narrado", bg: LILAC },
              { n: "24", label: "ramos de comércio", bg: "#FFFFFF" },
              { n: "5", label: "vozes de locutor", bg: LIME },
              { n: "6", label: "ofertas por vídeo", bg: "#FFFFFF" },
            ].map((stat) => (
              <div key={stat.label} className="rounded-[24px] p-6" style={{ background: stat.bg }}>
                <p className="font-display text-5xl font-semibold" style={{ color: FOREST }}>
                  {stat.n}
                </p>
                <p className="mt-1 text-sm font-semibold" style={{ color: "#33544A" }}>
                  {stat.label}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Ramos */}
      <section id="ramos" className="mx-auto max-w-6xl px-2 py-16 sm:px-6">
        <div className="flex justify-center">
          <Eyebrow dark>Funciona para o seu ramo</Eyebrow>
        </div>
        <h2 className="font-display mx-auto mt-4 max-w-2xl text-center text-4xl font-semibold leading-tight text-white sm:text-5xl">
          Do mercado à barbearia, o vídeo sai <em style={{ color: LIME }}>pronto</em>.
        </h2>
        <div className="nicho-carousel mt-12 overflow-hidden" aria-label="Nichos atendidos">
          <div className="nicho-track flex w-max gap-4 pr-4">
            {[...NICHES, ...NICHES].map((n, i) => (
              <figure
                key={`${n.id}-${i}`}
                className="relative w-44 shrink-0 overflow-hidden rounded-[24px] ring-1 ring-white/15 sm:w-52"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={NICHO_ARTES[n.id]} alt={n.label} className="aspect-[4/5] w-full object-cover" loading="lazy" />
                <figcaption
                  className="absolute inset-x-0 bottom-0 px-4 pb-3 pt-10 text-base font-bold text-white"
                  style={{ background: "linear-gradient(transparent, rgba(6,46,37,0.92))" }}
                >
                  {n.emoji} {n.label}
                </figcaption>
                <span
                  className="absolute left-3 top-3 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider"
                  style={{ background: LIME, color: FOREST }}
                >
                  vídeo narrado
                </span>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* Planos */}
      <section id="planos" className="mx-auto max-w-6xl rounded-[36px] px-6 py-12 sm:px-12" style={{ background: CREAM }}>
        <div className="flex justify-center">
          <Eyebrow>Planos sem enrolação</Eyebrow>
        </div>
        <h2
          className="font-display mx-auto mt-4 max-w-2xl text-center text-4xl font-semibold leading-tight sm:text-5xl"
          style={{ color: FOREST }}
        >
          Comece hoje, <em style={{ color: "#136B54" }}>poste hoje</em>.
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-center font-medium" style={{ color: "#33544A" }}>
          Teste por 24 horas ou assine. Todos os planos têm tudo liberado e nenhum vídeo sai com marca d&apos;água.
        </p>
        <div className="mt-10">
          <Plans settings={settings} />
        </div>
        <p className="mt-8 text-center text-sm font-semibold" style={{ color: "#33544A" }}>
          Pagou? Cadastre-se com o mesmo e-mail da compra que o plano libera automaticamente. Já tem conta?{" "}
          <Link href="/login" className="font-bold underline" style={{ color: FOREST }}>
            Entrar
          </Link>
          .
        </p>
      </section>

      {/* CTA final */}
      <section className="mx-auto max-w-6xl px-2 py-20 text-center sm:px-6">
        <h2 className="font-display mx-auto max-w-3xl text-5xl font-semibold leading-tight text-white sm:text-6xl">
          Amanhã seu concorrente posta. <em style={{ color: LIME }}>E você?</em>
        </h2>
        <p className="mx-auto mt-5 max-w-xl text-lg" style={{ color: "#C9D8CE" }}>
          Envie o folheto que você já tem e veja sua oferta narrada por um locutor profissional em segundos.
        </p>
        <Link
          href="/login"
          className="mt-9 inline-flex items-center gap-2 rounded-full px-9 py-4 text-lg font-bold"
          style={{ background: LIME, color: FOREST }}
        >
          Começar agora <ArrowRight size={20} />
        </Link>
        <p className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm font-semibold" style={{ color: "#C9D8CE" }}>
          <span className="flex items-center gap-1.5">
            <Check size={16} style={{ color: LIME }} /> Sem marca d&apos;água
          </span>
          <span className="flex items-center gap-1.5">
            <Check size={16} style={{ color: LIME }} /> Direto no celular
          </span>
          <span className="flex items-center gap-1.5">
            <Check size={16} style={{ color: LIME }} /> Cancele quando quiser
          </span>
        </p>
      </section>

      <footer
        className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 border-t border-white/10 px-2 py-7 text-sm sm:px-6"
        style={{ color: "#9DB3A5" }}
      >
        <p className="font-display text-lg font-bold lowercase text-white">
          oferta<span style={{ color: LIME }}>falada</span>
          <span style={{ color: LIME }}>.</span>
        </p>
        <p>Vídeos de ofertas narrados para comércios locais.</p>
      </footer>
    </main>
  );
}
