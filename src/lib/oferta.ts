export interface Offer {
  id: string;
  name: string;
  price: string;
  oldPrice: string;
  unit: string;
  photo: string;
  photoMode: "cover" | "cutout";
  callout: string;
}

export interface Profile {
  name: string;
  niche: string;
  whatsapp: string;
  address: string;
  hours: string;
  logo: string;
  brandColor: string;
}

/** Configurações comerciais editáveis pelo dono (tabela settings). */
export interface Settings {
  testePrice: string;
  proPrice: string;
  premiumPrice: string;
  checkoutTesteUrl: string;
  checkoutProUrl: string;
  checkoutPremiumUrl: string;
  testeLimit: number;
  proLimit: number;
  premiumLimit: number;
}

/**
 * Plano real da conta, resolvido no servidor a partir do login.
 * Não existe plano gratuito: sem plano ativo, o cliente não cria vídeo.
 */
export type Plan = "dono" | "teste24" | "pro" | "premium" | "nenhum";

export const PLAN_LABEL: Record<Plan, string> = {
  dono: "Modo dono",
  teste24: "Teste 24 horas",
  pro: "PRO",
  premium: "Premium",
  nenhum: "Sem plano ativo",
};

export interface Design {
  theme: string;
  campaign: string;
  seal: string;
  headline: string;
  format: "9:16" | "1:1" | "4:5" | "16:9";
  duration: number; // fixo: 10 segundos (VIDEO_SECONDS)
  voiceStyle: string;
  scriptStyle: "animado" | "direto" | "premium";
  validity: string;
  urgency: string;
  validityStart: string; // AAAA-MM-DD ou ""
  validityEnd: string; // AAAA-MM-DD ou ""
  conditions: string;
}

export const emptyProfile: Profile = {
  name: "", niche: "mercado", whatsapp: "", address: "", hours: "", logo: "", brandColor: "#075E3B",
};
export const emptySettings: Settings = {
  testePrice: "30", proPrice: "70", premiumPrice: "150",
  checkoutTesteUrl: "", checkoutProUrl: "", checkoutPremiumUrl: "",
  testeLimit: 3, proLimit: 90, premiumLimit: 300,
};
/** Duração padrão e fixa do vídeo: 10 segundos, com a narração completa dentro. */
export const VIDEO_SECONDS = 10;

export const emptyDesign: Design = {
  theme: "verde", campaign: "dia", seal: "SÓ HOJE", headline: "OFERTA DO DIA",
  format: "9:16", duration: VIDEO_SECONDS, voiceStyle: "animado", scriptStyle: "animado",
  validity: "", urgency: "", validityStart: "", validityEnd: "", conditions: "",
};

const WEEKDAYS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
export function fmtDateBR(iso: string): string {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return "";
  return `${m[3]}/${m[2]}`;
}
export function fmtDateSpoken(iso: string): string {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return "";
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return `${WEEKDAYS[d.getDay()]}, dia ${Number(m[3])}`;
}
export function validityLabel(start: string, end: string): string {
  if (start && end && start !== end) return `Válido de ${fmtDateBR(start)} até ${fmtDateBR(end)}`;
  if (end) return `Válido só até ${fmtDateBR(end)}`;
  if (start) return `Válido a partir de ${fmtDateBR(start)}`;
  return "";
}
export function validitySpoken(start: string, end: string): string {
  if (start && end && start !== end) return `Ofertas válidas de ${fmtDateSpoken(start)} até ${fmtDateSpoken(end)}`;
  if (end) return `Mas corre, é só até ${fmtDateSpoken(end)}`;
  return "";
}
export function validityExpired(end: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(end)) return false;
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  return end < today;
}

export function newOffer(partial?: Partial<Offer>): Offer {
  return {
    id: Math.random().toString(36).slice(2, 9),
    name: "", price: "", oldPrice: "", unit: "un", photo: "", photoMode: "cover", callout: "",
    ...partial,
  };
}

export interface Niche {
  id: string; label: string; emoji: string; color: string;
  hook: string; cta: string; hashtags: string; ideas: string[];
}

const ideas = (a: string[]) => a;
export const NICHES: Niche[] = [
  { id: "mercado", label: "Mercado", emoji: "🛒", color: "#0B7A43", hook: "Preço baixo de verdade, pertinho da sua casa!", cta: "Corre que é só enquanto durar o estoque!", hashtags: "#mercado #ofertas #promoção #preçobaixo #bairro", ideas: ideas(["Oferta do dia: item básico com desconto", "Combo da semana (arroz + feijão + óleo)", "Hortifruti fresquinho chegou", "Queima de estoque do mês", "Fim de semana de ofertas", "Produto novo na prateleira", "Encarte da semana completo"]) },
  { id: "acougue", label: "Açougue", emoji: "🥩", color: "#B32318", hook: "Carne fresca, cortada na hora, com preço de amigo!", cta: "Garanta o churrasco do fim de semana!", hashtags: "#açougue #carnefresca #churrasco #oferta", ideas: ideas(["Corte do dia em promoção", "Kit churrasco completo", "Carne moída fresquinha", "Frango inteiro no precinho", "Combo família", "Especial de sábado", "Linguiça artesanal da casa"]) },
  { id: "churrasquinho", label: "Churrasquinho", emoji: "🍢", color: "#D35400", hook: "Brasa acesa e espetinho suculento te esperando!", cta: "Peça agora e receba quentinho!", hashtags: "#churrasquinho #espetinho #brasa #delivery", ideas: ideas(["Espetinho do dia", "Combo 5 espetinhos + refri", "Novidade no cardápio", "Promoção da noite", "Sextou com brasa acesa", "Combo família", "Acompanhamento grátis hoje"]) },
  { id: "quentinha", label: "Quentinha / Marmitex", emoji: "🍱", color: "#C0392B", hook: "Comida caseira, bem servida e com preço que cabe no bolso!", cta: "Peça a sua antes que acabe!", hashtags: "#marmitex #quentinha #comidacaseira #almoço", ideas: ideas(["Cardápio do dia", "Prato especial da casa", "Combo semana toda", "Feijoada de sexta", "Marmita fitness", "Promoção para empresas", "Sobremesa grátis hoje"]) },
  { id: "gas", label: "Gás e Água", emoji: "🔥", color: "#1D6FB8", hook: "Acabou o gás? A gente entrega rapidinho na sua porta!", cta: "Ligou, chegou! Peça agora pelo WhatsApp!", hashtags: "#gás #água #entregarapida #delivery", ideas: ideas(["Botijão P13 em oferta", "Água mineral 20L no precinho", "Entrega rápida no bairro", "Combo gás + água", "Plantão de fim de semana", "Troca programada", "Desconto para condomínios"]) },
  { id: "barbearia", label: "Barbearia", emoji: "💈", color: "#23272E", hook: "Corte na régua e barba alinhada, do jeito que você gosta!", cta: "Agende seu horário pelo WhatsApp!", hashtags: "#barbearia #cortedecabelo #barba #estilo", ideas: ideas(["Corte + barba em promoção", "Horários vagos de hoje", "Novo serviço na casa", "Dia do pai e filho", "Combo mensal", "Sextou na régua", "Produtos para barba"]) },
  { id: "consorcio", label: "Consórcios", emoji: "🏠", color: "#0E4D92", hook: "Seu sonho da casa ou do carro novo, sem juros abusivos!", cta: "Simule agora, sem compromisso!", hashtags: "#consórcio #casapropria #carronovo #investimento", ideas: ideas(["Carta de crédito em destaque", "Simulação gratuita", "Grupo novo abrindo", "Consórcio de imóveis", "Consórcio de veículos", "Depoimento de contemplado", "Parcela que cabe no bolso"]) },
  { id: "padaria", label: "Padaria", emoji: "🥖", color: "#B7791F", hook: "Pão quentinho saindo do forno o dia todo!", cta: "Passe aqui ou peça pelo WhatsApp!", hashtags: "#padaria #pãoquentinho #cafedamanha", ideas: ideas(["Pão francês da manhã", "Bolo do dia", "Kit café da manhã", "Salgados fresquinhos", "Encomendas para festa", "Promoção da tarde", "Novidade no balcão"]) },
  { id: "farmacia", label: "Farmácia", emoji: "💊", color: "#0E7C86", hook: "Cuidando da sua saúde com preço justo e atendimento humano!", cta: "Peça pelo WhatsApp e receba em casa!", hashtags: "#farmácia #saúde #bemestar #ofertas", ideas: ideas(["Vitamina em promoção", "Fralda no precinho", "Aferição de pressão grátis", "Kit higiene completo", "Entrega rápida", "Dia do genérico", "Cuidados com a pele"]) },
  { id: "pet", label: "Pet Shop", emoji: "🐾", color: "#7B4FA6", hook: "Seu pet merece o melhor, e seu bolso agradece!", cta: "Banho e tosa com horário marcado!", hashtags: "#petshop #cachorro #gato #banhoetosa", ideas: ideas(["Ração em promoção", "Banho + tosa combo", "Brinquedo novo chegou", "Dia do pet idoso", "Vacina e vermífugo", "Acessórios em oferta", "Hotelzinho para o fim de semana"]) },
  { id: "roupas", label: "Loja de Roupas", emoji: "👕", color: "#C2185B", hook: "Look novo sem estourar o orçamento!", cta: "Chama no WhatsApp e garanta o seu tamanho!", hashtags: "#moda #lookdodia #promoção #roupas", ideas: ideas(["Peça da vitrine", "Liquidação da estação", "Novidades da semana", "Combo 2 peças", "Look completo", "Últimas peças", "Coleção nova chegou"]) },
  { id: "salao", label: "Salão de Beleza", emoji: "💇", color: "#AD1457", hook: "Realce sua beleza com quem entende do assunto!", cta: "Agende seu horário, vagas limitadas!", hashtags: "#salãodebeleza #cabelo #beleza #autocuidado", ideas: ideas(["Escova + hidratação", "Coloração em promoção", "Unhas da semana", "Pacote noiva/madrinha", "Dia da hidratação", "Horários vagos", "Produto profissional em oferta"]) },
  { id: "oficina", label: "Oficina / Auto", emoji: "🔧", color: "#37474F", hook: "Seu carro em boas mãos, com orçamento honesto!", cta: "Agende a revisão pelo WhatsApp!", hashtags: "#oficina #mecânica #revisão #carro", ideas: ideas(["Troca de óleo em promoção", "Revisão completa", "Freios com desconto", "Alinhamento e balanceamento", "Check-up gratuito", "Bateria no precinho", "Ar-condicionado gelando"]) },
  { id: "pizzaria", label: "Pizzaria", emoji: "🍕", color: "#C62828", hook: "Pizza quentinha, massa leve e recheio de verdade!", cta: "Peça agora e receba em casa!", hashtags: "#pizza #pizzaria #delivery #jantar", ideas: ideas(["Sabor do dia", "Combo família", "Borda recheada grátis", "Terça da pizza em dobro", "Novidade no cardápio", "Pizza doce de sobremesa", "Entrega grátis no bairro"]) },
  { id: "lanchonete", label: "Lanchonete / Burger", emoji: "🍔", color: "#E65100", hook: "Lanche caprichado, do tamanho da sua fome!", cta: "Peça pelo WhatsApp, entrega rápida!", hashtags: "#lanche #burger #delivery #fome", ideas: ideas(["Burger do dia", "Combo com batata e refri", "Smash em promoção", "Novidade no cardápio", "Sextou com lanche", "Combo para dois", "Milk-shake novo"]) },
  { id: "hortifruti", label: "Hortifruti / Sacolão", emoji: "🥦", color: "#2E7D32", hook: "Fruta e verdura fresquinha, direto do produtor!", cta: "Monte sua cesta pelo WhatsApp!", hashtags: "#hortifruti #sacolão #frutas #saudável", ideas: ideas(["Fruta da estação", "Cesta da semana", "Verdura fresquinha", "Promoção de banana", "Kit salada", "Chegou mercadoria nova", "Preço de feira todo dia"]) },
  { id: "construcao", label: "Material de Construção", emoji: "🧱", color: "#6D4C41", hook: "Tudo para sua obra, com entrega rápida e preço justo!", cta: "Peça o orçamento pelo WhatsApp!", hashtags: "#construção #obra #reforma #material", ideas: ideas(["Cimento em oferta", "Tinta da semana", "Kit ferramentas", "Piso em promoção", "Entrega na obra", "Orçamento sem compromisso", "Queima de estoque"]) },
  { id: "papelaria", label: "Papelaria / Presentes", emoji: "🎁", color: "#5E35B1", hook: "Presente certo para qualquer ocasião, sem gastar muito!", cta: "Chama no WhatsApp que a gente separa!", hashtags: "#papelaria #presentes #voltaasaulas", ideas: ideas(["Kit escolar completo", "Presente do dia", "Novidades fofas", "Promoção de cadernos", "Embalagem grátis", "Data comemorativa chegando", "Últimas unidades"]) },
  { id: "eletronicos", label: "Eletrônicos / Celular", emoji: "📱", color: "#1565C0", hook: "Tecnologia com garantia e preço que você procura!", cta: "Chama no WhatsApp e confira!", hashtags: "#celular #eletrônicos #oferta #tecnologia", ideas: ideas(["Celular em destaque", "Fone sem fio em oferta", "Capinha + película combo", "Troca de tela", "Caixa de som potente", "Parcelamento facilitado", "Últimas peças"]) },
  { id: "academia", label: "Academia / Fitness", emoji: "🏋️", color: "#212121", hook: "Comece hoje a cuidar de você, sem desculpa!", cta: "Aula experimental grátis, chama no WhatsApp!", hashtags: "#academia #fitness #saúde #treino", ideas: ideas(["Plano mensal em promoção", "Aula experimental grátis", "Desafio da semana", "Personal em oferta", "Novo horário de aula", "Matrícula grátis hoje", "Suplemento no precinho"]) },
  { id: "imobiliaria", label: "Imobiliária", emoji: "🔑", color: "#00695C", hook: "O imóvel que você procura pode estar aqui!", cta: "Agende uma visita pelo WhatsApp!", hashtags: "#imóveis #aluguel #casapropria #imobiliária", ideas: ideas(["Imóvel em destaque", "Aluguel no precinho", "Lançamento no bairro", "Casa com quintal", "Apartamento perto do centro", "Visita neste sábado", "Financiamento facilitado"]) },
  { id: "sorveteria", label: "Sorveteria / Açaí", emoji: "🍦", color: "#8E24AA", hook: "Geladinho, cremoso e do jeitinho que você ama!", cta: "Peça o seu pelo WhatsApp!", hashtags: "#açaí #sorvete #gelado #delivery", ideas: ideas(["Açaí do dia", "Combo copo + adicionais", "Sabor novo chegou", "Promoção da tarde", "Milk-shake em oferta", "Tamanho família", "Adicional grátis hoje"]) },
  { id: "floricultura", label: "Floricultura", emoji: "💐", color: "#D81B60", hook: "Flores fresquinhas para dizer o que palavras não dizem!", cta: "Encomende pelo WhatsApp, entregamos hoje!", hashtags: "#flores #buquê #presente #floricultura", ideas: ideas(["Buquê do dia", "Arranjo em promoção", "Data especial chegando", "Flores para empresas", "Cesta de café + flores", "Entrega no mesmo dia", "Novidade na loja"]) },
  { id: "outro", label: "Outro comércio", emoji: "🏪", color: "#075E3B", hook: "Qualidade e preço justo, pertinho de você!", cta: "Chama no WhatsApp e aproveite!", hashtags: "#oferta #promoção #comérciolocal", ideas: ideas(["Oferta do dia", "Produto em destaque", "Combo especial", "Novidade chegou", "Queima de estoque", "Fim de semana de ofertas", "Últimas unidades"]) },
];

export function nicheById(id: string): Niche {
  return NICHES.find((n) => n.id === id) ?? NICHES[NICHES.length - 1]!;
}

export interface Theme {
  id: string; name: string; bg: string; bg2: string; accent: string;
  accentText: string; text: string; priceBg: string; priceText: string; proOnly?: boolean;
}
export const THEMES: Theme[] = [
  { id: "verde", name: "Verde Oferta", bg: "#075E3B", bg2: "#043D26", accent: "#FFC400", accentText: "#1A1400", text: "#FFFFFF", priceBg: "#FFC400", priceText: "#7A1200" },
  { id: "amarelo", name: "Amarelo Explosão", bg: "#FFC400", bg2: "#FF9E00", accent: "#C62828", accentText: "#FFFFFF", text: "#231500", priceBg: "#C62828", priceText: "#FFFFFF" },
  { id: "vermelho", name: "Vermelho Queima", bg: "#B32318", bg2: "#6E130C", accent: "#FFD54F", accentText: "#3E2723", text: "#FFFFFF", priceBg: "#FFFFFF", priceText: "#B32318" },
  { id: "azul", name: "Azul Confiança", bg: "#0D47A1", bg2: "#062A63", accent: "#FFC400", accentText: "#1A1400", text: "#FFFFFF", priceBg: "#FFC400", priceText: "#0D2A5C", proOnly: true },
  { id: "roxo", name: "Roxo Neon", bg: "#4A148C", bg2: "#22054A", accent: "#69F0AE", accentText: "#06281A", text: "#FFFFFF", priceBg: "#69F0AE", priceText: "#1B0533", proOnly: true },
  { id: "preto", name: "Preto Premium", bg: "#17191C", bg2: "#000000", accent: "#D4AF37", accentText: "#1A1400", text: "#FFFFFF", priceBg: "#D4AF37", priceText: "#17191C", proOnly: true },
  { id: "rosa", name: "Rosa Vitrine", bg: "#C2185B", bg2: "#7A0C38", accent: "#FFF176", accentText: "#4A2C00", text: "#FFFFFF", priceBg: "#FFFFFF", priceText: "#C2185B", proOnly: true },
  { id: "laranja", name: "Laranja Delivery", bg: "#E65100", bg2: "#8F3200", accent: "#FFF8E1", accentText: "#6D2C00", text: "#FFFFFF", priceBg: "#FFF8E1", priceText: "#BF360C", proOnly: true },
];
export function themeById(id: string): Theme {
  return THEMES.find((t) => t.id === id) ?? THEMES[0]!;
}

export const CAMPAIGNS: { id: string; label: string; headline: string; seal: string }[] = [
  { id: "dia", label: "Oferta do dia", headline: "OFERTA DO DIA", seal: "SÓ HOJE" },
  { id: "fds", label: "Fim de semana", headline: "OFERTAS DO FIM DE SEMANA", seal: "SÁB E DOM" },
  { id: "queima", label: "Queima de estoque", headline: "QUEIMA DE ESTOQUE", seal: "ATÉ ACABAR" },
  { id: "inauguracao", label: "Inauguração", headline: "INAUGURAÇÃO", seal: "NOVIDADE" },
  { id: "delivery", label: "Delivery", headline: "PEÇA E RECEBA EM CASA", seal: "ENTREGA RÁPIDA" },
  { id: "combo", label: "Combo", headline: "COMBO ESPECIAL", seal: "ECONOMIZE" },
  { id: "servico", label: "Serviço", headline: "PROMOÇÃO DE SERVIÇO", seal: "AGENDE JÁ" },
  { id: "relampago", label: "Relâmpago", headline: "PROMOÇÃO RELÂMPAGO", seal: "POUCAS HORAS" },
];

export const SEALS = ["SÓ HOJE", "ENTREGA RÁPIDA", "BRASA ACESA", "PROMOÇÃO RELÂMPAGO", "ATÉ ACABAR", "NOVIDADE", "MAIS VENDIDO", "PREÇO BAIXO", "AGENDE JÁ", "ECONOMIZE"];

export const UNITS = ["un", "kg", "g", "L", "ml", "cx", "pct", "mês", "serviço", "par", "dúzia"];

export const VOICE_STYLES: { id: string; label: string; proOnly?: boolean }[] = [
  { id: "animado", label: "Animado de oferta (masculino)" },
  { id: "direto", label: "Direto e claro (feminino)" },
  { id: "serio", label: "Sério e confiável (masculino)", proOnly: true },
  { id: "empolgado", label: "Muito empolgado (masculino)", proOnly: true },
  { id: "calmo", label: "Calmo e premium (masculino)", proOnly: true },
];

export function parsePrice(s: string): number {
  const clean = s.replace(/[^\d.,]/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".");
  const n = parseFloat(clean);
  return Number.isFinite(n) ? n : 0;
}
export function formatPrice(s: string): string {
  const n = parsePrice(s);
  if (!n) return s.trim();
  return n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
export function discountPct(offer: Offer): number {
  const p = parsePrice(offer.price); const o = parsePrice(offer.oldPrice);
  if (!p || !o || o <= p) return 0;
  return Math.round(((o - p) / o) * 100);
}

const ONES = ["zero","um","dois","três","quatro","cinco","seis","sete","oito","nove","dez","onze","doze","treze","quatorze","quinze","dezesseis","dezessete","dezoito","dezenove"];
const TENS = ["","","vinte","trinta","quarenta","cinquenta","sessenta","setenta","oitenta","noventa"];
const HUNDREDS = ["", "cento", "duzentos", "trezentos", "quatrocentos", "quinhentos", "seiscentos", "setecentos", "oitocentos", "novecentos"];
export function spokenInt(n: number): string {
  if (n < 20) return ONES[n] ?? String(n);
  if (n < 100) {
    const t = Math.floor(n / 10); const r = n % 10;
    return r ? `${TENS[t]} e ${ONES[r]}` : (TENS[t] ?? String(n));
  }
  if (n < 1000) {
    const h = Math.floor(n / 100); const r = n % 100;
    if (!r) return h === 1 ? "cem" : (HUNDREDS[h] ?? String(n));
    return `${HUNDREDS[h]} e ${spokenInt(r)}`;
  }
  if (n < 1000000) {
    const th = Math.floor(n / 1000); const r = n % 1000;
    const head = th === 1 ? "mil" : `${spokenInt(th)} mil`;
    if (!r) return head;
    return r < 100 ? `${head} e ${spokenInt(r)}` : `${head} ${spokenInt(r)}`;
  }
  if (n < 1000000000) {
    const mi = Math.floor(n / 1000000); const r = n % 1000000;
    const head = mi === 1 ? "um milhão" : `${spokenInt(mi)} milhões`;
    if (!r) return head;
    return r < 100 ? `${head} e ${spokenInt(r)}` : `${head} ${spokenInt(r)}`;
  }
  return String(n);
}
export function spokenPrice(s: string): string {
  const n = parsePrice(s);
  if (!n) return s;
  const reais = Math.floor(n);
  const cent = Math.round((n - reais) * 100);
  const r = reais === 1 ? "um real" : `${spokenInt(reais)} reais`;
  if (!cent) return r;
  return `${r} e ${spokenInt(cent)} ${cent === 1 ? "centavo" : "centavos"}`;
}

/** Preço falado curto de locutor: "vinte e um e noventa" / "vinte reais". */
export function shortSpokenPrice(s: string): string {
  const n = parsePrice(s);
  if (!n) return s.trim();
  const reais = Math.floor(n);
  const cent = Math.round((n - reais) * 100);
  if (!cent) return reais === 1 ? "um real" : `${spokenInt(reais)} reais`;
  if (!reais) return `${spokenInt(cent)} centavos`;
  return `${spokenInt(reais)} e ${spokenInt(cent)}`;
}

/** Nome do produto pronto para ser falado: "Arroz tipo 1 5kg" -> "Arroz tipo um, cinco quilos". */
export function spokenOfferName(name: string): string {
  let t = name.trim().replace(/\s+/g, " ");
  t = t.replace(/(\d+(?:[.,]\d+)?)\s*(kg|g|ml|l|litros?|un|pct|cx)\b/gi, (_m, num: string, unit: string) => {
    const n = parseFloat(num.replace(",", "."));
    const u = unit.toLowerCase();
    const word = u === "kg" ? (n === 1 ? "quilo" : "quilos")
      : u === "g" ? (n === 1 ? "grama" : "gramas")
      : u === "ml" ? (n === 1 ? "mililitro" : "mililitros")
      : u === "l" || u.startsWith("litro") ? (n === 1 ? "litro" : "litros")
      : u === "pct" ? (n === 1 ? "pacote" : "pacotes")
      : u === "cx" ? (n === 1 ? "caixa" : "caixas")
      : (n === 1 ? "unidade" : "unidades");
    const spokenNum = Number.isInteger(n) ? spokenInt(n) : num.replace(".", " vírgula ");
    return `${spokenNum} ${word}`;
  });
  t = t.replace(/\bkg\b/gi, "quilos").replace(/\bpct\b/gi, "pacote").replace(/\bcx\b/gi, "caixa");
  t = t.replace(/\b(\d{1,4})\b/g, (m) => spokenInt(Number(m)));
  return t;
}

/**
 * Normalização do texto falado: transforma qualquer roteiro (automático,
 * editado pelo usuário ou encurtado) no texto exato que o locutor deve
 * falar. Preço sai limpo e por extenso, sem símbolo nem unidade abreviada
 * colada — "R$ 15,99/un" vira só "quinze e noventa e nove", sem o "u" que
 * a voz lia da abreviação. Unidade que muda o sentido é falada por
 * extenso do jeito de locutor ("o quilo", "o litro", "por mês"); "unidade"
 * não se fala. A mesma normalização roda no servidor antes de gerar a voz
 * (src/app/api/narration), e o cache da narração usa este texto.
 */
const PRICE_UNIT_SRC =
  "(?:unid\\.?|und\\.?|un\\.?|unidade|kg|g|ml|l|litros?|cx|caixas?|pct|pacotes?|dz|dúzias?|duzias?|mês|mes|m²|m2|par|pç|pc|peças?)";

function priceUnitSuffix(unit: string | undefined): string {
  if (!unit) return "";
  const u = unit.toLowerCase().replace(/\.$/, "");
  switch (u) {
    case "kg": return " o quilo";
    case "g": return " o grama";
    case "l": case "litro": case "litros": return " o litro";
    case "ml": return " o mililitro";
    case "cx": case "caixa": case "caixas": return " a caixa";
    case "pct": case "pacote": case "pacotes": return " o pacote";
    case "dz": case "dúzia": case "dúzias": case "duzia": case "duzias": return " a dúzia";
    case "mês": case "mes": return " por mês";
    case "m²": case "m2": return " o metro quadrado";
    case "par": return " o par";
    default: return ""; // un, und, unidade, pç, pc, peça: não se fala
  }
}

function spokenPriceParts(intPart: string, centPart: string | undefined): string {
  const reais = Number(intPart.replace(/\./g, ""));
  const cent = centPart ? Number(centPart) : 0;
  if (!cent) return reais === 1 ? "um real" : `${spokenInt(reais)} reais`;
  if (!reais) return `${spokenInt(cent)} ${cent === 1 ? "centavo" : "centavos"}`;
  return `${spokenInt(reais)} e ${spokenInt(cent)}`;
}

const ORDINALS_PT = ["", "primeiro", "segundo", "terceiro", "quarto", "quinto", "sexto", "sétimo", "oitavo", "nono", "décimo"];

export function normalizeSpokenText(script: string): string {
  let t = ` ${script} `;
  // Emojis e símbolos decorativos: a voz não lê nada disso.
  t = t.replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}️★☆♥]/gu, " ");
  // Parênteses com código interno somem; os demais perdem só os parênteses.
  t = t.replace(/\((?:c[oó]d(?:igo)?|ref(?:er[êe]ncia)?|sku|ean|id)\b[^)]*\)/gi, " ");
  // Abreviações comuns de folheto.
  t = t.replace(/\bc\/\s*/gi, "com ").replace(/\bp\/\s*/gi, "para ").replace(/\bs\/\s*/gi, "sem ");
  t = t.replace(/\bobs\.?:?\s*/gi, " ");
  // Porcentagem: "50% OFF" -> "cinquenta por cento de desconto".
  t = t.replace(/(\d+(?:[.,]\d+)?)\s*%\s*off\b/gi, (_m, n: string) =>
    `${spokenInt(Math.round(parseFloat(n.replace(",", "."))))} por cento de desconto`);
  t = t.replace(/(\d+(?:[.,]\d+)?)\s*%/g, (_m, n: string) =>
    `${spokenInt(Math.round(parseFloat(n.replace(",", "."))))} por cento`);
  t = t.replace(/\boff\b/gi, "de desconto");
  // Datas: "20/12" ou "20/12/2026" -> "dia vinte" (sem duplicar o "dia").
  t = t.replace(/\bdia\s+(\d{1,2})\/(\d{1,2})(?:\/\d{2,4})?\b/gi,
    (_m, d: string) => `dia ${spokenInt(Number(d))}`);
  t = t.replace(/\b(\d{1,2})\/(\d{1,2})(?:\/\d{2,4})?\b/g, (m, d: string, mo: string) => {
    const day = Number(d); const month = Number(mo);
    if (day < 1 || day > 31 || month < 1 || month > 12) return m;
    return `dia ${spokenInt(day)}`;
  });
  // Telefone/WhatsApp não é soletrado dígito a dígito: sai do texto falado
  // (o número continua na tela do vídeo e nos textos prontos).
  t = t.replace(/(?:\+?55[\s-]?)?\(?\d{2}\)?[\s-]?9?\d{4}[\s-]?\d{4}\b/g, " ");
  t = t.replace(/\b\d{8,}\b/g, " ");
  // Preço com R$: "R$ 15,99/un" -> "quinze e noventa e nove" (sem o "u").
  t = t.replace(
    new RegExp(`R\\$\\s*(\\d{1,3}(?:\\.\\d{3})+|\\d+)(?:,(\\d{2}))?(?:\\s*\\/\\s*(${PRICE_UNIT_SRC})(?![\\p{L}])|\\s+(${PRICE_UNIT_SRC})(?![\\p{L}]))?`, "giu"),
    (_m, intPart: string, cent: string | undefined, u1: string | undefined, u2: string | undefined) =>
      spokenPriceParts(intPart, cent) + priceUnitSuffix(u1 ?? u2),
  );
  // Preço sem R$, com centavos: "15,99 un", "15,99/kg", "9,99 a dúzia" etc.
  t = t.replace(
    new RegExp(`(?<![\\d.,])(\\d{1,3}(?:\\.\\d{3})+|\\d+),(\\d{2})(?!\\d)(?!\\s*(?:cm|mm)(?![\\p{L}]))(?!\\s*m(?![\\p{L}]))(?:\\s*\\/\\s*(${PRICE_UNIT_SRC})(?![\\p{L}])|\\s+(${PRICE_UNIT_SRC})(?![\\p{L}]))?`, "giu"),
    (_m, intPart: string, cent: string, u1: string | undefined, u2: string | undefined) =>
      spokenPriceParts(intPart, cent) + priceUnitSuffix(u1 ?? u2),
  );
  // Preço inteiro com unidade colada: "15/un" -> "quinze reais"; "15/kg" -> "quinze reais o quilo".
  t = t.replace(
    new RegExp(`(?<![\\d.,])(\\d+)\\s*\\/\\s*(${PRICE_UNIT_SRC})(?![\\p{L}])`, "giu"),
    (_m, intPart: string, unit: string) => spokenPriceParts(intPart, undefined) + priceUnitSuffix(unit),
  );
  // Parcelas: "em até 12x" -> "em até doze vezes".
  t = t.replace(/\b(\d{1,2})\s*x\b/gi, (_m, n: string) => `${spokenInt(Number(n))} vezes`);
  // Quantidade no nome do produto: "500g" -> "quinhentos gramas", "2L" -> "dois litros".
  t = t.replace(
    /(\d+(?:[.,]\d+)?)\s*(kg|g|mg|ml|l|litros?|unid\.?|und\.?|un\.?|unidades?|pct|pacotes?|cx|caixas?|dz|dúzias?|duzias?|m²|m2|cm|mm)(?![\p{L}])/giu,
    (_m, num: string, unitRaw: string) => {
      const unit = unitRaw.toLowerCase().replace(/\.$/, "");
      const value = parseFloat(num.replace(",", "."));
      const singular: Record<string, string> = {
        kg: "quilo", g: "grama", mg: "miligrama", ml: "mililitro", l: "litro",
        litro: "litro", pct: "pacote", pacote: "pacote", cx: "caixa", caixa: "caixa",
        dz: "dúzia", dúzia: "dúzia", duzia: "dúzia", "m²": "metro quadrado",
        m2: "metro quadrado", cm: "centímetro", mm: "milímetro",
        un: "unidade", und: "unidade", unid: "unidade", unidade: "unidade",
      };
      const plural: Record<string, string> = {
        kg: "quilos", g: "gramas", mg: "miligramas", ml: "mililitros", l: "litros",
        litro: "litros", litros: "litros", pct: "pacotes", pacote: "pacotes",
        pacotes: "pacotes", cx: "caixas", caixa: "caixas", caixas: "caixas",
        dz: "dúzias", dúzia: "dúzias", dúzias: "dúzias", duzia: "dúzias", duzias: "dúzias",
        "m²": "metros quadrados", m2: "metros quadrados", cm: "centímetros",
        mm: "milímetros", un: "unidades", und: "unidades", unid: "unidades",
        unidade: "unidades", unidades: "unidades",
      };
      const one = singular[unit] ?? unit;
      const many = plural[unit] ?? `${one}s`;
      const feminine = ["unidade", "caixa", "dúzia"].includes(one);
      if (value === 1) return `${feminine ? "uma" : "um"} ${one}`;
      if (Number.isInteger(value)) return `${spokenInt(value)} ${many}`;
      const [intStr = "0", fracStr = ""] = num.replace(".", ",").split(",");
      const intValue = Number(intStr);
      if (fracStr === "5") return `${spokenInt(intValue)} ${one} e meio`;
      return `${spokenInt(intValue)} vírgula ${spokenInt(Number(fracStr))} ${many}`;
    },
  );
  // Unidade abreviada solta (ex.: preço já por extenso seguido de "un"):
  // "unidade" não se fala; as que importam viram palavra de locutor.
  t = t.replace(/\bpor unidade\b/gi, " ");
  t = t.replace(/\b(?:a|o|cada) unidade(?=\s*[.!?,;:]|\s*$)/gi, " ");
  t = t.replace(/\bunidade(?=\s*[.!?,;:]|\s*$)/gi, " ");
  t = t.replace(/(?<![\p{L}])(?:unid|und|un|pç|pc)\.?(?![\p{L}])/giu, " ");
  t = t.replace(/(?<![\p{L}])kg(?![\p{L}])/giu, "o quilo");
  t = t.replace(/(?<![\p{L}])cx(?![\p{L}])/giu, "a caixa");
  t = t.replace(/(?<![\p{L}])pct(?![\p{L}])/giu, "o pacote");
  t = t.replace(/(?<![\p{L}])dz(?![\p{L}])/giu, "a dúzia");
  t = t.replace(/(?<![\p{L}])ml(?![\p{L}])/giu, "mililitros");
  t = t.replace(/\bm(?:²|2)(?![\p{L}\d])/giu, "o metro quadrado");
  t = t.replace(/\/\s*mês\b/gi, "por mês");
  // Barra entre palavras vira "e"; símbolos que a voz lê errado somem.
  t = t.replace(/([\p{L}])\s*\/\s*([\p{L}])/gu, "$1 e $2");
  t = t.replace(/\s*\+\s*/g, " mais ").replace(/\s*&\s*/g, " e ");
  t = t.replace(/[|•·*#_=<>{}[\]\\^~`"'“”‘’()]/g, " ");
  t = t.replace(/\s+-\s+/g, ", ").replace(/[—–]/g, ", ");
  // Código letra+número ("P13" do gás) é falado separado: "P treze".
  t = t.replace(/(?<![\p{L}])([\p{L}])(\d)/gu, "$1 $2");
  t = t.replace(/R\$/gi, " ").replace(/\$/g, " ");
  // Ordinais e números restantes por extenso.
  t = t.replace(/\b(\d{1,2})[ºª]/g, (m, n: string) => ORDINALS_PT[Number(n)] ?? m);
  t = t.replace(/\b(\d+),(\d+)\b/g, (_m, a: string, b: string) =>
    `${spokenInt(Number(a))} vírgula ${spokenInt(Number(b))}`);
  t = t.replace(/\b(\d{1,9})\b/g, (m) => spokenInt(Number(m)));
  // Palavra pendurada no fim da frase (ex.: roteiro encurtado cortando
  // "o quilo" e deixando só o "o", que a voz fala como letra solta): sai.
  t = t.replace(/(?<![\p{L}])(?:o|a|os|as|de|do|da|dos|das|e|por|para|pra|com|em|no|na|nos|nas|ao|à|que|se)(?=\s*[.!?]|\s*$)/giu, " ");
  // Limpeza final: espaços e pontuação.
  t = t.replace(/\s+/g, " ").replace(/\s+([,.!?;:])/g, "$1")
    .replace(/([,.!?;:])\1+/g, "$1").replace(/[,;:]\s*([.!?])/g, "$1").replace(/^[\s,;:]+/, "").trim();
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : t;
}

export function scriptWordCount(script: string): number {
  return script.trim().split(/\s+/).filter(Boolean).length;
}

/** Estimativa de segundos de fala de locutor (~2,95 palavras/s no ritmo de oferta). */
export function estimateSpeechSeconds(script: string): number {
  return scriptWordCount(script) / 2.95;
}

function titleCase(s: string): string {
  return s.toLowerCase().replace(/(^|\s)([a-záéíóúâêôãõç])/g, (_m, p: string, c: string) => p + c.toUpperCase())
    .replace(/\b(De|Do|Da|Dos|Das|E|Em|No|Na|Pra|Para)\b/g, (m) => m.toLowerCase());
}

/**
 * Roteiro curto de locutor para o vídeo de 10 segundos (~25 palavras):
 * abertura/campanha, 2–3 ofertas em destaque com preço, validade e
 * chamada pro WhatsApp. As demais ofertas aparecem visualmente na tela.
 */
export function buildScript(profile: Profile, offers: Offer[], design: Design): string {
  const shop = profile.name.trim() || "nosso comércio";
  const valid = offers.filter((o) => o.name.trim());
  const headline = titleCase(design.headline.trim() || "Oferta do dia");
  const budget = 29;

  const opening = design.scriptStyle === "direto"
    ? `${headline} no ${shop}.`
    : design.scriptStyle === "premium"
      ? `${shop}: ${headline} para você.`
      : valid.length > 1
        ? `${headline} no ${shop}!`
        : `Atenção! ${headline} no ${shop}!`;

  const unitSuffix = (o: Offer): string => {
    switch (o.unit) {
      case "kg": return " o quilo";
      case "g": return " o grama";
      case "ml": return " o mililitro";
      case "L": return " o litro";
      case "pct": return " o pacote";
      case "cx": return " a caixa";
      case "dúzia": return " a dúzia";
      case "mês": return " por mês";
      case "par": return " o par";
      default: return "";
    }
  };
  const offerLine = (o: Offer, withOld: boolean): string => {
    const name = spokenOfferName(o.name);
    if (!o.price.trim()) return `${name}!`;
    const old = withOld && discountPct(o) ? `, de ${shortSpokenPrice(o.oldPrice)}` : "";
    return `${name}${old}: ${shortSpokenPrice(o.price)}${unitSuffix(o)}!`;
  };

  let validity = "";
  if (design.validityEnd) {
    const m = design.validityEnd.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (m) {
      const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
      validity = `Só até ${WEEKDAYS[d.getDay()]}!`;
    }
  }
  if (!validity && design.validity.trim() && scriptWordCount(design.validity) <= 5) {
    validity = `${design.validity.trim().replace(/[.!]+$/, "")}!`;
  }
  const cta = profile.whatsapp.trim() ? "Peça pelo WhatsApp!" : "Corre pra aproveitar!";

  const tail = [validity, cta].filter(Boolean);
  const tailWords = tail.reduce((acc, s) => acc + scriptWordCount(s), 0);

  // Destaques: até 3 ofertas, respeitando o orçamento de palavras.
  const spoken: string[] = [];
  let used = scriptWordCount(opening) + tailWords;
  const maxSpoken = Math.min(3, valid.length);
  for (let i = 0; i < maxSpoken; i++) {
    const o = valid[i];
    if (!o) break;
    const line = offerLine(o, valid.length === 1);
    const w = scriptWordCount(line);
    const mustInclude = i === 0 || (i === 1 && valid.length > 1 && used + w <= budget + 3);
    if (used + w <= budget || mustInclude) {
      spoken.push(line);
      used += w;
    } else break;
  }
  if (!spoken.length && valid[0]) spoken.push(offerLine(valid[0], false));

  const parts = [opening, ...spoken];
  if (valid.length > spoken.length && used + 3 <= budget) parts.push("E muito mais!");
  parts.push(...tail);
  // Frase de cada oferta termina limpa: produto + preço falado, sem letra
  // ou abreviação no final (a normalização garante para qualquer nicho).
  return normalizeSpokenText(parts.join(" "));
}

/**
 * Encurta um roteiro para caber nos 10s: remove frases do meio
 * (mantém abertura, primeira oferta, validade e chamada final).
 */
export function shortenScript(script: string, targetWords: number): string {
  const sentences = script.match(/[^.!?]+[.!?]+/g)?.map((s) => s.trim()) ?? [script.trim()];
  if (scriptWordCount(script) <= targetWords || sentences.length <= 2) {
    return sentences.join(" ");
  }
  const kept = [...sentences];
  const over = () => scriptWordCount(kept.join(" ")) > targetWords;
  // Remove frases do meio de trás para frente (última oferta primeiro),
  // preservando abertura, primeira oferta, validade e chamada final.
  while (over() && kept.length > 4) {
    kept.splice(kept.length - 3, 1);
  }
  // Corta cláusulas (trechos entre vírgulas) das frases mais longas,
  // sem quebrar a frase no meio de uma ideia.
  const trimClause = (idx: number): boolean => {
    const sentence = kept[idx] ?? "";
    const end = sentence.match(/[.!?]+$/)?.[0] ?? "!";
    const body = sentence.replace(/[.!?]+$/, "");
    const clauses = body.split(/,\s+/);
    if (clauses.length < 2) return false;
    // Descarta a cláusula menos essencial: nunca a primeira nem a do preço
    // final ("por ..."); prefere preço antigo ("de ...") e complementos.
    let dropIdx = -1;
    let dropScore = -1;
    for (let i = 1; i < clauses.length; i++) {
      const clause = (clauses[i] ?? "").toLowerCase();
      if (/^por\b/.test(clause)) continue;
      const score = (/^(de|enquanto|com|e)\b/.test(clause) ? 100 : 0) + clause.split(/\s+/).length;
      if (score > dropScore) { dropScore = score; dropIdx = i; }
    }
    if (dropIdx < 0) return false;
    clauses.splice(dropIdx, 1);
    kept[idx] = `${clauses.join(", ")}${end}`;
    return true;
  };
  let guard = 0;
  while (over() && guard++ < 12) {
    let idx = 0;
    for (let i = 0; i < kept.length - 1; i++) {
      if (scriptWordCount(kept[i] ?? "") > scriptWordCount(kept[idx] ?? "")) idx = i;
    }
    if (!trimClause(idx)) break;
  }
  if (over() && kept.length > 2) {
    // Último recurso: corta palavras da frase mais longa (menos a final).
    let idx = 0;
    for (let i = 0; i < kept.length - 1; i++) {
      if (scriptWordCount(kept[i] ?? "") > scriptWordCount(kept[idx] ?? "")) idx = i;
    }
    const excess = scriptWordCount(kept.join(" ")) - targetWords;
    const allWords = (kept[idx] ?? "").replace(/[.!?]+$/, "").split(/\s+/);
    const words = allWords.slice(0, Math.max(4, allWords.length - excess));
    // Nunca terminar com palavra pendurada (ex.: cortar "o quilo" e deixar
    // só o "o", que o locutor fala como letra solta depois do preço).
    const dangling = new Set(["o", "a", "os", "as", "de", "do", "da", "dos", "das", "e", "por", "para", "pra", "com", "em", "no", "na", "nos", "nas", "ao", "à", "que", "se"]);
    while (words.length > 3 && dangling.has((words[words.length - 1] ?? "").toLowerCase())) words.pop();
    kept[idx] = `${words.join(" ")}!`;
  }
  return kept.join(" ");
}

export function buildCaption(profile: Profile, offers: Offer[], design: Design): string {
  const niche = nicheById(profile.niche);
  const valid = offers.filter((o) => o.name.trim());
  const parts = [
    `🔥 ${design.headline} no ${profile.name.trim() || "nosso comércio"}!`,
    "",
    ...valid.map((o) => `✅ ${o.name.trim()}${o.price.trim() ? ` — R$ ${formatPrice(o.price)}/${o.unit}` : ""}${discountPct(o) ? ` (${discountPct(o)}% OFF)` : ""}`),
    "",
    validityLabel(design.validityStart, design.validityEnd)
      ? `⏰ ${validityLabel(design.validityStart, design.validityEnd)}${design.conditions.trim() ? ` — ${design.conditions.trim()}` : ""}`
      : design.validity.trim() ? `⏰ ${design.validity.trim()}` : "⏰ Corre que é por tempo limitado!",
    profile.whatsapp.trim() ? `📲 Peça pelo WhatsApp: ${profile.whatsapp.trim()}` : "📲 Chama no WhatsApp!",
    profile.address.trim() ? `📍 ${profile.address.trim()}` : "",
    "",
    niche.hashtags,
  ];
  return parts.filter((p, i, a) => p !== "" || a[i - 1] !== "").join("\n").trim();
}

export function buildWhatsText(profile: Profile, offers: Offer[], design: Design): string {
  const valid = offers.filter((o) => o.name.trim());
  const lines = [
    `*${design.headline}* — ${profile.name.trim() || "Nosso comércio"} 📣`,
    "",
    ...valid.map((o) => `• *${o.name.trim()}*${o.price.trim() ? ` por *R$ ${formatPrice(o.price)}*` : ""}${discountPct(o) ? ` (era R$ ${formatPrice(o.oldPrice)})` : ""}`),
    "",
    validityLabel(design.validityStart, design.validityEnd)
      ? `⏰ *${validityLabel(design.validityStart, design.validityEnd)}*${design.conditions.trim() ? ` (${design.conditions.trim()})` : ""}`
      : design.validity.trim() || "Corre que é só hoje!",
    profile.whatsapp.trim() ? `Peça aqui: ${profile.whatsapp.trim()}` : "Responda esta mensagem para pedir!",
  ];
  return lines.join("\n");
}

export function waLink(profile: Profile, offers: Offer[], design: Design): string {
  const digits = profile.whatsapp.replace(/\D/g, "");
  const msg = encodeURIComponent(buildWhatsText(profile, offers, design));
  if (digits.length >= 10) {
    const full = digits.startsWith("55") ? digits : `55${digits}`;
    return `https://wa.me/${full}?text=${msg}`;
  }
  return `https://wa.me/?text=${msg}`;
}

export const FORMAT_SIZE: Record<Design["format"], { w: number; h: number; label: string }> = {
  "9:16": { w: 720, h: 1280, label: "9:16 Status / Reels" },
  "1:1": { w: 1080, h: 1080, label: "1:1 Feed quadrado" },
  "4:5": { w: 1080, h: 1350, label: "4:5 Feed retrato" },
  "16:9": { w: 1280, h: 720, label: "16:9 Horizontal" },
};

export const PRO_LIMIT = 90;
export const PREMIUM_LIMIT = 300;
