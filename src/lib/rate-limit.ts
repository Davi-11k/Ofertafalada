import { HttpError, type Account } from "./auth";

/**
 * Rate limit básico por usuário (janela deslizante em memória).
 * Segura abuso/clique repetido que gastaria IA à toa. Em várias instâncias
 * da Vercel ele é por instância — a proteção de verdade do bolso é a cota
 * mensal de vídeos + os tetos mensais de IA abaixo, gravados no banco.
 */
const buckets = new Map<string, number[]>();

export function rateLimit(key: string, max: number, windowMinutes = 1): void {
  const now = Date.now();
  const windowMs = windowMinutes * 60_000;
  const hits = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);
  if (hits.length >= max) {
    throw new HttpError(
      429,
      "Muitas tentativas seguidas. Espere um minutinho e tente de novo.",
    );
  }
  hits.push(now);
  buckets.set(key, hits);
  if (buckets.size > 5000) buckets.clear();
}

/**
 * Tetos mensais de IA por plano (proteção de custo além da cota de vídeos).
 * Dono: sem teto. Teste/PRO/Premium: folga para refazer sem estourar o custo.
 * Sem plano ativo nem chega aqui (requireActivePlan bloqueia antes).
 */
export function checkAiCeiling(account: Account, kind: "flyer" | "narration"): void {
  if (account.plan === "dono") return;
  const ceilings =
    account.plan === "premium"
      ? { flyer: 900, narration: 1800 }
      : account.plan === "pro"
        ? { flyer: 300, narration: 600 }
        : { flyer: 30, narration: 60 }; // teste: 3 vídeos, teto de IA proporcional
  const used = kind === "flyer" ? account.usage.flyerReads : account.usage.narrations;
  if (used >= ceilings[kind]) {
    throw new HttpError(
      429,
      kind === "flyer"
        ? "Você atingiu o limite de leituras de folheto deste mês."
        : "Você atingiu o limite de narrações deste mês.",
    );
  }
}
