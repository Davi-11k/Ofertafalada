"use client";

import { Check, Crown, Sparkles, Timer } from "lucide-react";
import type { Plan, Settings } from "@/lib/oferta";

export interface PlanInfo {
  plan: Plan;
  limit: number;
  usage: { videos: number };
  expiresAt: string | null;
  testeUsado?: boolean;
}

function priceLabel(price: string): string {
  const clean = price.replace(/[^\d.,]/g, "");
  return clean ? `R$ ${clean}` : price;
}

export function Plans({
  settings,
  info,
}: {
  settings: Settings;
  info?: PlanInfo | null;
}) {
  const cards = [
    {
      id: "teste24" as const,
      icon: Timer,
      name: "Teste 24 horas",
      price: priceLabel(settings.testePrice),
      period: "pagamento único",
      checkout: settings.checkoutTesteUrl,
      highlight: false,
      disabled: Boolean(info?.testeUsado) && info?.plan !== "teste24",
      disabledLabel: "Você já usou o Teste 24h (uma única vez por conta). Assine o PRO ou o Premium.",
      features: [
        "24 horas de acesso completo",
        `Apenas ${settings.testeLimit} vídeos no período`,
        "1 comércio",
        "Sem marca d'água",
        "Uma única vez por conta",
      ],
    },
    {
      id: "pro" as const,
      icon: Sparkles,
      name: "PRO",
      price: priceLabel(settings.proPrice),
      period: "por mês",
      checkout: settings.checkoutProUrl,
      highlight: true,
      disabled: false,
      disabledLabel: "",
      features: [
        `Até ${settings.proLimit} vídeos por mês`,
        "1 comércio",
        "Tudo liberado: temas, vozes e formatos",
        "Sem marca d'água",
        "Leitura automática do folheto",
      ],
    },
    {
      id: "premium" as const,
      icon: Crown,
      name: "Premium",
      price: priceLabel(settings.premiumPrice),
      period: "por mês",
      checkout: settings.checkoutPremiumUrl,
      highlight: false,
      disabled: false,
      disabledLabel: "",
      features: [
        `Até ${settings.premiumLimit} vídeos por mês`,
        "Até 3 comércios na mesma conta",
        "Tudo liberado: temas, vozes e formatos",
        "Sem marca d'água",
        "Leitura automática do folheto",
      ],
    },
  ];

  return (
    <div className="grid gap-4 md:grid-cols-3">
      {cards.map((card) => {
        const Icon = card.icon;
        const current = info?.plan === card.id;
        return (
          <div
            key={card.id}
            className={`rounded-3xl border-2 bg-[var(--surface)] p-5 shadow-sm ${
              card.highlight ? "border-[#075E3B]" : "border-[var(--border)]"
            }`}
          >
            <div className="flex items-center gap-2">
              <span className="rounded-xl bg-[#075E3B] p-2 text-white">
                <Icon size={20} />
              </span>
              <h3 className="text-lg font-black">{card.name}</h3>
              {card.highlight && (
                <span className="ml-auto rounded-full bg-[#FFC400] px-2 py-0.5 text-xs font-black text-[#1A1400]">
                  MAIS ESCOLHIDO
                </span>
              )}
            </div>
            <p className="mt-3">
              <span className="font-display text-4xl">{card.price}</span>{" "}
              <span className="text-sm font-bold text-[var(--dim)]">{card.period}</span>
            </p>
            <ul className="mt-4 space-y-2 text-sm font-semibold">
              {card.features.map((f) => (
                <li key={f} className="flex gap-2">
                  <Check size={18} className="shrink-0 text-[#075E3B]" /> {f}
                </li>
              ))}
            </ul>
            {current ? (
              <p className="mt-5 rounded-xl bg-[#E6F4EA] px-4 py-3 text-center font-black text-[#075E3B]">
                Seu plano atual
                {info && info.limit > 0
                  ? ` • ${info.usage.videos}/${info.limit} vídeos usados`
                  : ""}
                {info?.expiresAt
                  ? ` • válido até ${new Date(info.expiresAt).toLocaleString("pt-BR")}`
                  : ""}
              </p>
            ) : card.disabled ? (
              <p className="mt-5 rounded-xl bg-[var(--bg)] px-4 py-3 text-center text-sm font-bold text-[var(--dim)]">
                {card.disabledLabel}
              </p>
            ) : card.checkout ? (
              <a
                href={card.checkout}
                target="_blank"
                rel="noreferrer"
                className="mt-5 block rounded-xl bg-[#075E3B] px-4 py-3 text-center font-black text-white"
              >
                Assinar {card.name}
              </a>
            ) : (
              <p className="mt-5 rounded-xl bg-[var(--bg)] px-4 py-3 text-center text-sm font-bold text-[var(--dim)]">
                Checkout em configuração
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
