"use client";

import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle, CalendarDays, Check, Copy, Crown, Download, FileText,
  History, Image as ImageIcon, LogOut, MessageCircle, Pause, Play, Plus,
  RefreshCw, RotateCw, Save, Scissors, Sparkles, Store, Trash2, Upload,
  Video, Volume2, X,
} from "lucide-react";
import { drawFrame, drawPoster, type SceneState } from "@/lib/canvas";
import {
  CAMPAIGNS, FORMAT_SIZE, NICHES, PLAN_LABEL, SEALS, THEMES, UNITS,
  VIDEO_SECONDS, VOICE_STYLES, buildCaption, buildScript, buildWhatsText,
  discountPct, emptyDesign, emptyProfile, estimateSpeechSeconds, fmtDateBR,
  formatPrice, newOffer, nicheById, normalizeSpokenText, scriptWordCount,
  shortenScript, validityExpired, validityLabel, waLink,
  type Design, type Offer, type Plan, type Profile, type Settings,
} from "@/lib/oferta";
import { apiFetch, supabaseBrowser } from "@/lib/supabase-browser";
import { Plans } from "./Plans";

type Tab = "criar" | "catalogo" | "calendario" | "historico" | "planos";

interface Me {
  email: string;
  plan: Plan;
  limit: number;
  usage: { videos: number; flyerReads: number; narrations: number };
  settings: Settings;
  expiresAt: string | null;
  businessesLimit: number;
  testeUsado: boolean;
}

interface Product {
  id: number; name: string; price: string; oldPrice: string;
  unit: string; photo: string; businessId: string; createdAt: string;
}

interface Creation {
  id: number; title: string; payload: CreationPayload;
  businessId: string; createdAt: string;
}

interface CreationPayload {
  profile?: Profile; offers?: Offer[]; design?: Design; script?: string;
}

interface ReviewOffer {
  id: string; name: string; brand: string; unit: string; price: string;
  oldPrice: string; confidence: "alta" | "baixa"; selected: boolean; photo: string;
}

interface FlyerReview {
  shopName: string; whatsapp: string; campaignTitle: string;
  validityText: string; validityStart: string; validityEnd: string;
  conditions: string; offers: ReviewOffer[]; isExample: boolean;
}

const inputCls =
  "w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-base text-[var(--text)] outline-none focus:border-[#075E3B]";
const labelCls = "block text-sm font-bold text-[var(--text)] mb-1";

function tempoRestante(expiresAt: string | null): string {
  if (!expiresAt) return "";
  const ms = new Date(expiresAt).getTime() - Date.now();
  if (ms <= 0) return "vencido";
  const horas = Math.floor(ms / 3_600_000);
  const minutos = Math.floor((ms % 3_600_000) / 60_000);
  return horas > 0 ? `restam ${horas}h${String(minutos).padStart(2, "0")}` : `restam ${minutos} min`;
}

function slugify(s: string): string {
  return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "oferta";
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** Comprime a imagem no aparelho antes de subir (economiza o plano gratuito). */
async function fileToResizedDataUrl(file: File, max = 800, quality = 0.85): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImg(url);
    const scale = Math.min(1, max / Math.max(img.width, img.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return "";
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", quality);
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function loadImg(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const i = new Image();
    if (src.startsWith("http")) i.crossOrigin = "anonymous";
    i.onload = () => resolve(i);
    i.onerror = reject;
    i.src = src;
  });
}

/** Tira o fundo branco da foto do produto, com intensidade ajustável. */
async function removeWhiteBg(dataUrl: string, tolerance: number): Promise<string> {
  const img = await loadImg(dataUrl);
  const canvas = document.createElement("canvas");
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return dataUrl;
  ctx.drawImage(img, 0, 0);
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = imageData.data;
  const threshold = 255 - tolerance * 2.2; // tolerance 0..60
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i] ?? 0, g = d[i + 1] ?? 0, b = d[i + 2] ?? 0;
    const min = Math.min(r, g, b);
    const max = Math.max(r, g, b);
    if (min > threshold && max - min < 42) {
      const alpha = Math.max(0, Math.min(255, ((255 - min) / Math.max(1, 255 - threshold)) * 255));
      d[i + 3] = Math.min(d[i + 3] ?? 255, alpha);
    }
  }
  ctx.putImageData(imageData, 0, 0);
  return canvas.toDataURL("image/png");
}

function cleanPrice(s: string): string {
  return s.replace(/[^\d.,]/g, "").trim();
}

function normalizeUnit(u: string): string {
  const t = u.toLowerCase().trim();
  if (UNITS.includes(t)) return t;
  if (t.includes("kg")) return "kg";
  if (t.includes("dúzia") || t.includes("duzia")) return "dúzia";
  if (t.includes("cx") || t.includes("caixa")) return "cx";
  if (t.includes("pct") || t.includes("pacote")) return "pct";
  if (t === "l" || t.includes("litro")) return "L";
  if (t.includes("ml")) return "ml";
  if (t.includes("mês") || t.includes("mes")) return "mês";
  return "un";
}

/** Recorta a foto do produto de dentro do próprio folheto. */
async function cropFromFlyer(
  dataUrl: string,
  bbox: { x: number; y: number; w: number; h: number },
): Promise<string> {
  try {
    const img = await loadImg(dataUrl);
    const padX = bbox.w * 0.08;
    const padY = bbox.h * 0.08;
    const sx = Math.max(0, ((bbox.x - padX) / 1000) * img.width);
    const sy = Math.max(0, ((bbox.y - padY) / 1000) * img.height);
    const sw = Math.min(img.width - sx, ((bbox.w + padX * 2) / 1000) * img.width);
    const sh = Math.min(img.height - sy, ((bbox.h + padY * 2) / 1000) * img.height);
    if (sw < 40 || sh < 40) return "";
    const scale = Math.min(1, 600 / Math.max(sw, sh));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(sw * scale);
    canvas.height = Math.round(sh * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return "";
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.85);
  } catch {
    return "";
  }
}

async function rotateDataUrl(dataUrl: string): Promise<string> {
  const img = await loadImg(dataUrl);
  const canvas = document.createElement("canvas");
  canvas.width = img.height;
  canvas.height = img.width;
  const ctx = canvas.getContext("2d");
  if (!ctx) return dataUrl;
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate(Math.PI / 2);
  ctx.drawImage(img, -img.width / 2, -img.height / 2);
  return canvas.toDataURL("image/jpeg", 0.88);
}

/** Folheto fictício, rotulado como exemplo, para testar a leitura sem um folheto real. */
function makeExampleFlyer(): string {
  const canvas = document.createElement("canvas");
  canvas.width = 900; canvas.height = 1273;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  const fmt = (d: Date) => `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
  const start = new Date();
  const end = new Date(); end.setDate(end.getDate() + 3);
  ctx.fillStyle = "#FFF8E1"; ctx.fillRect(0, 0, 900, 1273);
  ctx.fillStyle = "#075E3B"; ctx.fillRect(0, 0, 900, 210);
  ctx.fillStyle = "#FFC400"; ctx.textAlign = "center";
  ctx.font = "900 58px Archivo, sans-serif";
  ctx.fillText("MERCADINHO EXEMPLO", 450, 82);
  ctx.fillStyle = "#FFFFFF"; ctx.font = "900 64px Archivo, sans-serif";
  ctx.fillText("OFERTAS DA SEMANA", 450, 162);
  ctx.fillStyle = "#E63B2E"; ctx.fillRect(90, 232, 720, 64);
  ctx.fillStyle = "#FFFFFF"; ctx.font = "900 40px Archivo, sans-serif";
  ctx.fillText(`Válido de ${fmt(start)} até ${fmt(end)}`, 450, 276);
  const items: [string, string, string, string][] = [
    ["🍚", "Arroz Branco 5kg", "27,90", "21,90"],
    ["🥩", "Acém Bovino kg", "36,90", "29,99"],
    ["🍗", "Frango Inteiro kg", "13,49", "9,99"],
    ["🥤", "Refrigerante 2L", "9,99", "7,49"],
    ["🧀", "Queijo Mussarela kg", "49,90", "39,90"],
    ["🍌", "Banana Prata kg", "6,99", "4,99"],
  ];
  items.forEach(([emoji, name, oldP, price], i) => {
    const col = i % 2; const row = Math.floor(i / 2);
    const x = 50 + col * 420; const y = 330 + row * 262;
    ctx.fillStyle = "#FFFFFF"; ctx.fillRect(x, y, 390, 240);
    ctx.strokeStyle = "#E0D6B8"; ctx.lineWidth = 3; ctx.strokeRect(x, y, 390, 240);
    ctx.font = "92px sans-serif"; ctx.fillText(emoji, x + 195, y + 108);
    ctx.fillStyle = "#16211B"; ctx.font = "900 34px Archivo, sans-serif";
    ctx.fillText(name, x + 195, y + 158);
    ctx.fillStyle = "#8A8A8A"; ctx.font = "700 30px Archivo, sans-serif";
    ctx.fillText(`de R$ ${oldP}`, x + 195, y + 196);
    ctx.fillStyle = "#E63B2E"; ctx.font = "900 52px Archivo, sans-serif";
    ctx.fillText(`R$ ${price}`, x + 195, y + 240 - 6);
  });
  ctx.fillStyle = "#16211B"; ctx.font = "800 32px Archivo, sans-serif";
  ctx.fillText("Enquanto durarem os estoques. Peça pelo WhatsApp (11) 90000-0000", 450, 1158);
  ctx.fillStyle = "#B7791F"; ctx.font = "900 30px Archivo, sans-serif";
  ctx.fillText("FOLHETO DE EXEMPLO — COMÉRCIO FICTÍCIO, SÓ PARA TESTAR", 450, 1218);
  return canvas.toDataURL("image/jpeg", 0.9);
}


export function Studio() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [me, setMe] = useState<Me | null>(null);
  const [tab, setTab] = useState<Tab>("criar");
  const [businesses, setBusinesses] = useState<{ id: string; name: string }[]>([]);
  const [businessId, setBusinessId] = useState("");
  const [profile, setProfile] = useState<Profile>(emptyProfile);
  const [design, setDesign] = useState<Design>(emptyDesign);
  const [offers, setOffers] = useState<Offer[]>([newOffer()]);
  const [script, setScript] = useState("");
  const [scriptEdited, setScriptEdited] = useState(false);
  const [notice, setNotice] = useState("");
  const [playing, setPlaying] = useState(true);
  const [exporting, setExporting] = useState(0);
  const [exportPhase, setExportPhase] = useState("");
  const [lastExport, setLastExport] = useState<{ url: string; name: string; withNarration: boolean } | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const [narrationBusy, setNarrationBusy] = useState(false);
  const [narrationError, setNarrationError] = useState("");
  const [narration, setNarration] = useState<{ key: string; url: string; script: string; style: string; duration: number } | null>(null);
  const [calendarDone, setCalendarDone] = useState<boolean[]>(Array(7).fill(false));
  const [products, setProducts] = useState<Product[]>([]);
  const [creations, setCreations] = useState<Creation[]>([]);
  const [importText, setImportText] = useState("");
  const [tolerances, setTolerances] = useState<Record<string, number>>({});
  const [createMode, setCreateMode] = useState<"folheto" | "manual">("folheto");
  const [flyerImages, setFlyerImages] = useState<string[]>([]);
  const [flyerIsExample, setFlyerIsExample] = useState(false);
  const [flyerReview, setFlyerReview] = useState<FlyerReview | null>(null);
  const [flyerBusy, setFlyerBusy] = useState(false);
  const [flyerError, setFlyerError] = useState("");
  const [remainingOffers, setRemainingOffers] = useState<ReviewOffer[]>([]);
  const [settingsDraft, setSettingsDraft] = useState<Settings | null>(null);

  const originals = useRef<Record<string, string>>({});
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imagesRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const startRef = useRef<number>(performance.now());
  const cancelExport = useRef(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const narrationBufferRef = useRef<{ key: string; buffer: AudioBuffer } | null>(null);
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function showNotice(message: string) {
    setNotice(message);
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(""), 9000);
  }

  const plan: Plan = me?.plan ?? "nenhum";
  const hasPlan = plan !== "nenhum";
  const autoScript = useMemo(() => buildScript(profile, offers, design), [profile, offers, design]);
  const effectiveScript = scriptEdited ? script : autoScript;
  const spokenText = useMemo(() => normalizeSpokenText(effectiveScript), [effectiveScript]);
  const caption = useMemo(() => buildCaption(profile, offers, design), [profile, offers, design]);
  const whatsText = useMemo(() => buildWhatsText(profile, offers, design), [profile, offers, design]);

  const sceneState = useMemo<SceneState>(() => ({
    profile, offers, design: { ...design, duration: VIDEO_SECONDS },
    watermark: false, script: effectiveScript, images: imagesRef.current,
  }), [profile, offers, design, effectiveScript]);
  const sceneRef = useRef(sceneState);
  sceneRef.current = sceneState;

  async function refreshMe() {
    const data = await apiFetch<Me>("/api/me");
    setMe(data);
    setSettingsDraft(data.settings);
    return data;
  }

  async function loadBusiness(id?: string) {
    const data = await apiFetch<{
      businesses: { id: string; name: string }[];
      businessId: string; profile: Profile; calendarDone: boolean[];
    }>(`/api/state${id ? `?businessId=${id}` : ""}`);
    setBusinesses(data.businesses);
    setBusinessId(data.businessId);
    setProfile({ ...emptyProfile, ...data.profile });
    setCalendarDone(data.calendarDone?.length === 7 ? data.calendarDone : Array(7).fill(false));
  }

  async function loadProducts() {
    const data = await apiFetch<{ products: Product[] }>("/api/products");
    setProducts(data.products);
  }

  async function loadCreations() {
    const data = await apiFetch<{ creations: Creation[] }>("/api/creations");
    setCreations(data.creations);
  }

  useEffect(() => {
    (async () => {
      try {
        const { data } = await supabaseBrowser().auth.getSession();
        if (!data.session) {
          router.replace("/login");
          return;
        }
        await refreshMe();
        await Promise.all([loadBusiness(), loadProducts(), loadCreations()]);
      } catch (e) {
        showNotice(e instanceof Error ? e.message : "Erro ao carregar sua conta.");
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Imagens da prévia (logo + fotos das ofertas)
  useEffect(() => {
    const wanted = new Map<string, string>();
    if (profile.logo) wanted.set("logo", profile.logo);
    for (const o of offers) if (o.photo) wanted.set(o.id, o.photo);
    for (const [key, src] of wanted) {
      const existing = imagesRef.current.get(key);
      if (existing && existing.src === src) continue;
      const img = new Image();
      if (src.startsWith("http")) img.crossOrigin = "anonymous";
      img.src = src;
      imagesRef.current.set(key, img);
    }
    for (const key of [...imagesRef.current.keys()]) {
      if (!wanted.has(key)) imagesRef.current.delete(key);
    }
  }, [profile.logo, offers]);

  // Prévia animada de 10 segundos
  useEffect(() => {
    let raf = 0;
    const loop = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext("2d");
        if (ctx) {
          const dur = VIDEO_SECONDS * 1000;
          const elapsed = playing ? (performance.now() - startRef.current) % dur : dur * 0.32;
          drawFrame(ctx, canvas.width, canvas.height, sceneRef.current, elapsed / dur);
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [playing, tab, hasPlan]);

  async function saveProfile(nextProfile = profile, nextCalendar = calendarDone) {
    try {
      const data = await apiFetch<{ logo: string }>("/api/state", {
        method: "PUT",
        body: JSON.stringify({ businessId, profile: nextProfile, calendarDone: nextCalendar }),
      });
      if (data.logo && data.logo !== nextProfile.logo) {
        setProfile((p) => ({ ...p, logo: data.logo }));
      }
      showNotice("Comércio salvo!");
      await loadBusiness(businessId);
    } catch (e) {
      showNotice(e instanceof Error ? e.message : "Não consegui salvar.");
    }
  }

  async function addBusiness() {
    try {
      const data = await apiFetch<{ businessId: string }>("/api/state", { method: "POST" });
      await loadBusiness(data.businessId);
      showNotice("Novo comércio criado! Preencha o perfil dele no passo 1.");
    } catch (e) {
      showNotice(e instanceof Error ? e.message : "Não consegui criar o comércio.");
    }
  }

  async function removeBusiness() {
    if (!confirm("Excluir este comércio? O catálogo e o histórico dele ficam sem comércio.")) return;
    try {
      await apiFetch(`/api/state?businessId=${businessId}`, { method: "DELETE" });
      await loadBusiness();
      showNotice("Comércio excluído.");
    } catch (e) {
      showNotice(e instanceof Error ? e.message : "Não consegui excluir.");
    }
  }

  async function logout() {
    await supabaseBrowser().auth.signOut();
    router.replace("/login");
  }

  function updateOffer(id: string, patch: Partial<Offer>) {
    setOffers((prev) => prev.map((o) => (o.id === id ? { ...o, ...patch } : o)));
  }

  // -------------------------------------------------------------------------
  // Folheto pronto: enviar, ler, conferir, montar o vídeo
  // -------------------------------------------------------------------------
  async function onFlyerFiles(e: ChangeEvent<HTMLInputElement>) {
    const files = [...(e.target.files ?? [])];
    e.target.value = "";
    if (!files.length) return;
    if (files.some((f) => f.type === "application/pdf")) {
      setFlyerError("PDF ainda não é lido direto. Tire uma foto ou print de cada página do folheto e envie as imagens.");
      return;
    }
    const images: string[] = [];
    for (const file of files.slice(0, 4)) {
      // Comprime no aparelho: página legível, arquivo leve para a IA.
      const dataUrl = await fileToResizedDataUrl(file, 1600, 0.82);
      if (dataUrl) images.push(dataUrl);
    }
    if (!images.length) {
      setFlyerError("Não consegui ler essa imagem. Tente uma foto do folheto.");
      return;
    }
    setFlyerImages((prev) => [...prev, ...images].slice(0, 4));
    setFlyerIsExample(false);
    setFlyerReview(null);
    setFlyerError("");
  }

  function useExampleFlyer() {
    const example = makeExampleFlyer();
    if (!example) return;
    setFlyerImages([example]);
    setFlyerIsExample(true);
    setFlyerReview(null);
    setFlyerError("");
    showNotice("Folheto de exemplo carregado (comércio fictício). Toque em “Ler ofertas do folheto”.");
  }

  async function readFlyerNow() {
    if (!flyerImages.length || flyerBusy) return;
    setFlyerBusy(true);
    setFlyerError("");
    try {
      const now = new Date();
      const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
      const result = await apiFetch<{
        shopName: string; whatsapp: string; campaignTitle: string;
        validityText: string; validityStart: string; validityEnd: string;
        conditions: string;
        offers: {
          name: string; brand: string; unit: string; price: string;
          oldPrice: string; confidence: "alta" | "baixa"; imageIndex: number;
          bbox: { x: number; y: number; w: number; h: number } | null;
        }[];
      }>("/api/flyer", {
        method: "POST",
        body: JSON.stringify({
          today,
          images: flyerImages.map((d) => ({
            dataBase64: d.split(",")[1] ?? "",
            mimeType: "image/jpeg",
          })),
        }),
      });
      const reviewOffers: ReviewOffer[] = [];
      for (const o of result.offers) {
        const page = flyerImages[o.imageIndex] ?? flyerImages[0] ?? "";
        const photo = o.bbox && page ? await cropFromFlyer(page, o.bbox) : "";
        reviewOffers.push({
          id: Math.random().toString(36).slice(2, 9),
          name: [o.name, o.brand].filter(Boolean).join(" ").trim(),
          brand: o.brand,
          unit: normalizeUnit(o.unit),
          price: cleanPrice(o.price),
          oldPrice: cleanPrice(o.oldPrice),
          confidence: o.confidence,
          selected: true,
          photo,
        });
      }
      setFlyerReview({
        shopName: result.shopName,
        whatsapp: result.whatsapp,
        campaignTitle: result.campaignTitle,
        validityText: result.validityText,
        validityStart: result.validityStart,
        validityEnd: result.validityEnd,
        conditions: result.conditions,
        offers: reviewOffers,
        isExample: flyerIsExample,
      });
      if (!reviewOffers.length) {
        setFlyerError("Não encontrei ofertas legíveis nesse folheto. Tente uma foto mais nítida, sem reflexo, ou cadastre manualmente.");
      } else {
        showNotice(`Li ${reviewOffers.length} oferta(s) do folheto! Confira os preços e a validade antes de montar o vídeo.`);
      }
      void refreshMe();
    } catch (e) {
      setFlyerError(e instanceof Error ? e.message : "A leitura do folheto falhou.");
    } finally {
      setFlyerBusy(false);
    }
  }

  function applyReviewOffers(selected: ReviewOffer[], rest: ReviewOffer[]) {
    if (!flyerReview) return;
    const nextOffers = selected.slice(0, 6).map((o) =>
      newOffer({
        name: o.name, price: o.price, oldPrice: o.oldPrice,
        unit: o.unit, photo: o.photo, photoMode: "cover",
      }),
    );
    setOffers(nextOffers.length ? nextOffers : [newOffer()]);
    setRemainingOffers(rest);
    const headline = flyerReview.campaignTitle.trim()
      ? flyerReview.campaignTitle.trim().toUpperCase().slice(0, 42)
      : design.headline;
    const seal = flyerReview.validityEnd
      ? `SÓ ATÉ ${fmtDateBR(flyerReview.validityEnd)}`
      : design.seal;
    setDesign((d) => ({
      ...d,
      headline,
      seal,
      validity: flyerReview.validityText,
      validityStart: flyerReview.validityStart,
      validityEnd: flyerReview.validityEnd,
      conditions: flyerReview.conditions,
    }));
    if (!profile.name.trim() && flyerReview.shopName.trim() && !flyerReview.isExample) {
      setProfile((p) => ({
        ...p,
        name: flyerReview.shopName.trim(),
        whatsapp: p.whatsapp || flyerReview.whatsapp,
      }));
    }
    setScriptEdited(false);
    startRef.current = performance.now();
    showNotice(
      rest.length
        ? `Vídeo montado com ${nextOffers.length} ofertas. Sobraram ${rest.length}: depois de baixar este, monte o segundo vídeo com o restante.`
        : "Vídeo montado com as ofertas do folheto! Confira a prévia, ouça o locutor e baixe.",
    );
    document.getElementById("passo-3")?.scrollIntoView({ behavior: "smooth" });
  }

  function mountFromReview() {
    if (!flyerReview) return;
    const selected = flyerReview.offers.filter((o) => o.selected && o.name.trim());
    if (!selected.length) {
      setFlyerError("Selecione pelo menos uma oferta para montar o vídeo.");
      return;
    }
    applyReviewOffers(selected.slice(0, 6), selected.slice(6));
  }

  function mountSecondVideo() {
    if (!remainingOffers.length) return;
    const next = remainingOffers.slice(0, 6);
    const rest = remainingOffers.slice(6);
    setOffers(next.map((o) => newOffer({
      name: o.name, price: o.price, oldPrice: o.oldPrice,
      unit: o.unit, photo: o.photo, photoMode: "cover",
    })));
    setRemainingOffers(rest);
    setScriptEdited(false);
    startRef.current = performance.now();
    showNotice(rest.length
      ? `Segundo vídeo montado. Ainda sobram ${rest.length} oferta(s) para outro vídeo.`
      : "Segundo vídeo montado com o restante das ofertas!");
    document.getElementById("passo-3")?.scrollIntoView({ behavior: "smooth" });
  }

  // -------------------------------------------------------------------------
  // Ofertas manuais (foto por foto)
  // -------------------------------------------------------------------------
  async function onPhoto(offer: Offer, e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const dataUrl = await fileToResizedDataUrl(file, 800, 0.85);
    if (!dataUrl) { showNotice("Não consegui ler essa foto. Tente outra."); return; }
    originals.current[offer.id] = dataUrl;
    updateOffer(offer.id, { photo: dataUrl, photoMode: "cover" });
  }

  async function onRemoveWhite(offer: Offer) {
    const original = originals.current[offer.id] ?? offer.photo;
    if (!original) return;
    const cut = await removeWhiteBg(original, tolerances[offer.id] ?? 28);
    updateOffer(offer.id, { photo: cut, photoMode: "cutout" });
    showNotice("Fundo branco removido! Ajuste a intensidade e toque de novo se precisar.");
  }

  async function onLogo(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const dataUrl = await fileToResizedDataUrl(file, 500, 0.9);
    if (dataUrl) setProfile((p) => ({ ...p, logo: dataUrl }));
  }

  // -------------------------------------------------------------------------
  // Locutor: a prévia toca a MESMA narração que vai gravada no vídeo
  // -------------------------------------------------------------------------
  async function ensureNarration(): Promise<{
    key: string; url: string; buffer: AudioBuffer; duration: number; rate: number;
  }> {
    let scriptToSpeak = normalizeSpokenText(effectiveScript);
    if (!scriptToSpeak) {
      throw new Error("O roteiro está vazio. Escreva o texto da locução ou toque em “Refazer roteiro automático”.");
    }
    for (let attempt = 0; attempt < 3; attempt++) {
      if (
        narration && narration.script === scriptToSpeak &&
        narration.style === design.voiceStyle &&
        narrationBufferRef.current?.key === narration.key
      ) {
        const duration = narration.duration;
        return {
          key: narration.key, url: narration.url,
          buffer: narrationBufferRef.current.buffer, duration,
          rate: duration > 9.7 ? Math.min(1.16, duration / 9.7) : 1,
        };
      }
      const result = await apiFetch<{ key: string; url: string; script: string }>(
        "/api/narration",
        { method: "POST", body: JSON.stringify({ script: scriptToSpeak, style: design.voiceStyle }) },
      );
      const response = await fetch(result.url);
      if (!response.ok) throw new Error("A voz foi gerada, mas não consegui baixar o áudio. Tente de novo.");
      const arrayBuffer = await response.arrayBuffer();
      const decodeCtx = new AudioContext();
      let buffer: AudioBuffer;
      try {
        buffer = await decodeCtx.decodeAudioData(arrayBuffer);
      } finally {
        void decodeCtx.close().catch(() => undefined);
      }
      const duration = buffer.duration;
      narrationBufferRef.current = { key: result.key, buffer };
      setNarration({ key: result.key, url: result.url, script: scriptToSpeak, style: design.voiceStyle, duration });
      if (duration <= 9.7) return { key: result.key, url: result.url, buffer, duration, rate: 1 };
      if (duration <= 10.4 || (duration <= 11.3 && attempt >= 1)) {
        return { key: result.key, url: result.url, buffer, duration, rate: duration / 9.7 };
      }
      if (attempt >= 2) {
        throw new Error(`A fala ficou com ${duration.toFixed(1).replace(".", ",")}s e não cabe nos 10 segundos. Encurte o roteiro (umas 25 palavras) e tente de novo.`);
      }
      const targetWords = Math.max(14, Math.floor(scriptWordCount(scriptToSpeak) * (9.2 / duration)));
      const shortened = shortenScript(scriptToSpeak, targetWords);
      if (shortened === scriptToSpeak) {
        if (duration <= 11.3) {
          return { key: result.key, url: result.url, buffer, duration, rate: duration / 9.7 };
        }
        throw new Error(`A fala ficou com ${duration.toFixed(1).replace(".", ",")}s e não cabe nos 10 segundos. Encurte o roteiro (umas 25 palavras) e tente de novo.`);
      }
      scriptToSpeak = normalizeSpokenText(shortened);
      setScript(scriptToSpeak);
      setScriptEdited(true);
      showNotice(`Encurtei o roteiro para a narração caber inteira nos 10 segundos. Texto final que o locutor vai falar: “${scriptToSpeak}”`);
    }
    throw new Error("Não consegui gerar a voz do locutor agora. Toque em tentar de novo.");
  }

  function stopSpeak() {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    setSpeaking(false);
  }

  async function speak() {
    if (narrationBusy) return;
    if (speaking) { stopSpeak(); return; }
    setNarrationBusy(true);
    setNarrationError("");
    try {
      const ready = await ensureNarration();
      stopSpeak();
      const audio = new Audio(ready.url);
      audio.playbackRate = ready.rate;
      audioRef.current = audio;
      audio.onended = () => setSpeaking(false);
      audio.onerror = () => setSpeaking(false);
      setSpeaking(true);
      await audio.play();
      void refreshMe();
    } catch (e) {
      setSpeaking(false);
      const message = e instanceof Error ? e.message : "Não consegui gerar a voz do locutor agora.";
      setNarrationError(message);
      showNotice(message);
    } finally {
      setNarrationBusy(false);
    }
  }

  async function copyText(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      showNotice(`${label} copiado! É só colar onde quiser.`);
    } catch {
      showNotice("Não consegui copiar automaticamente. Selecione o texto e copie manualmente.");
    }
  }

  // -------------------------------------------------------------------------
  // Exportação: vídeo de 10s gerado no navegador, baixa direto no aparelho.
  // O servidor só confere a cota do plano (Teste: 3 vídeos em 24h,
  // PRO 90/mês, Premium 300/mês, dono ilimitado).
  // -------------------------------------------------------------------------
  async function exportPng() {
    const size = FORMAT_SIZE[design.format];
    const canvas = document.createElement("canvas");
    canvas.width = size.w;
    canvas.height = size.h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    drawPoster(ctx, size.w, size.h, sceneRef.current);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/png"));
    if (!blob) { showNotice("Não consegui gerar a arte. Tente de novo."); return; }
    const name = `encarte-${slugify(profile.name || offers[0]?.name || "oferta")}.png`;
    downloadBlob(blob, name);
    setLastExport({ url: URL.createObjectURL(blob), name, withNarration: false });
    showNotice("Arte PNG baixada! Posta no Status, no feed ou manda no grupo. (O encarte não consome cota de vídeo.)");
  }

  async function exportVideo(withNarration = true) {
    if (exporting) return;
    const size = FORMAT_SIZE[design.format];
    const canvas = document.createElement("canvas");
    canvas.width = size.w;
    canvas.height = size.h;
    const ctx = canvas.getContext("2d");
    if (!ctx || typeof canvas.captureStream !== "function" || typeof MediaRecorder === "undefined") {
      showNotice("Este navegador não grava vídeo. Baixe a arte PNG — ela sai com o mesmo visual!");
      return;
    }

    // 1) Narração do locutor (a mesma da prévia), gravada dentro do arquivo.
    let voice: { buffer: AudioBuffer; duration: number; rate: number } | null = null;
    if (withNarration) {
      setNarrationError("");
      setNarrationBusy(true);
      setExportPhase("Gerando a voz do locutor…");
      setExporting(1);
      try {
        voice = await ensureNarration();
      } catch (e) {
        const message = e instanceof Error ? e.message : "Não consegui gerar a voz do locutor agora.";
        setNarrationError(message);
        showNotice(`${message} Você pode tentar de novo ou baixar o vídeo sem narração.`);
        setExporting(0);
        setExportPhase("");
        return;
      } finally {
        setNarrationBusy(false);
      }
    }

    // 2) Cota do plano (atômica no servidor). Se a gravação falhar, devolve.
    let quotaConsumed = false;
    try {
      await apiFetch("/api/export", {
        method: "POST",
        body: JSON.stringify({ action: "consume" }),
      });
      quotaConsumed = true;
    } catch (e) {
      setExporting(0);
      setExportPhase("");
      showNotice(e instanceof Error ? e.message : "Não consegui liberar a exportação.");
      if ((e as { status?: number })?.status === 402) setTab("planos");
      void refreshMe();
      return;
    }

    const refund = async () => {
      if (!quotaConsumed) return;
      quotaConsumed = false;
      await apiFetch("/api/export", {
        method: "POST",
        body: JSON.stringify({ action: "refund" }),
      }).catch(() => undefined);
    };

    const mimeCandidates = [
      "video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4",
      "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm",
    ];
    const mime = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) ?? "";
    const isMp4 = mime.includes("mp4");

    // 3) Áudio do arquivo: narração em destaque + trilha bem baixinha.
    let audioCtx: AudioContext | null = null;
    const tracks: MediaStreamTrack[] = [...canvas.captureStream(30).getVideoTracks()];
    try {
      audioCtx = new AudioContext();
      await audioCtx.resume().catch(() => undefined);
      const dest = audioCtx.createMediaStreamDestination();
      const startAt = audioCtx.currentTime + 0.15;
      if (voice) {
        const voiceGain = audioCtx.createGain();
        voiceGain.gain.value = 1;
        voiceGain.connect(dest);
        voiceGain.connect(audioCtx.destination);
        const source = audioCtx.createBufferSource();
        source.buffer = voice.buffer;
        source.playbackRate.value = voice.rate;
        source.connect(voiceGain);
        source.start(startAt + 0.2);
      }
      const master = audioCtx.createGain();
      master.gain.value = voice ? 0.045 : 0.16;
      master.connect(dest);
      const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 659.25, 523.25, 659.25];
      const step = VIDEO_SECONDS / (notes.length * 2);
      for (let rep = 0; rep < 2; rep++) {
        notes.forEach((freq, i) => {
          if (!audioCtx) return;
          const osc = audioCtx.createOscillator();
          const gain = audioCtx.createGain();
          osc.type = "triangle";
          osc.frequency.value = freq;
          const t0 = startAt + rep * notes.length * step + i * step;
          gain.gain.setValueAtTime(0, t0);
          gain.gain.linearRampToValueAtTime(1, t0 + 0.03);
          gain.gain.exponentialRampToValueAtTime(0.001, t0 + step * 0.95);
          osc.connect(gain).connect(master);
          osc.start(t0);
          osc.stop(t0 + step);
        });
      }
      tracks.push(...dest.stream.getAudioTracks());
    } catch {
      audioCtx = null;
      if (voice) {
        await refund();
        setExporting(0);
        setExportPhase("");
        setNarrationError("Este navegador não conseguiu misturar a voz no vídeo.");
        showNotice("Este navegador não conseguiu misturar a voz no vídeo. Tente de novo ou baixe sem narração.");
        return;
      }
    }

    // 4) Gravação dos 10 segundos.
    const stream = new MediaStream(tracks);
    const recorder = new MediaRecorder(stream, mime
      ? { mimeType: mime, videoBitsPerSecond: 6_000_000, audioBitsPerSecond: 128_000 }
      : undefined);
    const chunks: BlobPart[] = [];
    recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    const done = new Promise<Blob>((resolve) => {
      recorder.onstop = () => resolve(new Blob(chunks, { type: isMp4 ? "video/mp4" : "video/webm" }));
    });
    cancelExport.current = false;
    setExportPhase(voice ? "Gravando o vídeo de 10s com a narração…" : "Gravando o vídeo de 10s sem narração…");
    setExporting(1);
    recorder.start(250);
    const t0 = performance.now();
    const durMs = VIDEO_SECONDS * 1000;
    await new Promise<void>((resolve) => {
      const tick = () => {
        const elapsed = performance.now() - t0;
        const p = Math.min(1, elapsed / durMs);
        drawFrame(ctx, size.w, size.h, sceneRef.current, p);
        setExporting(Math.max(1, Math.round(p * 100)));
        if (p >= 1 || cancelExport.current) resolve();
        else requestAnimationFrame(tick);
      };
      tick();
    });
    recorder.stop();
    const blob = await done;
    if (audioCtx) void audioCtx.close().catch(() => undefined);
    setExporting(0);
    setExportPhase("");
    if (cancelExport.current) {
      cancelExport.current = false;
      await refund();
      showNotice("Exportação cancelada. A cota do vídeo foi devolvida.");
      return;
    }
    const name = `video-oferta-${slugify(profile.name || offers[0]?.name || "oferta")}.${isMp4 ? "mp4" : "webm"}`;
    downloadBlob(blob, name);
    setLastExport({ url: URL.createObjectURL(blob), name, withNarration: Boolean(voice) });
    void refreshMe();
    showNotice(voice
      ? isMp4
        ? "Vídeo de 10 segundos com narração baixado em MP4! A voz do locutor vai gravada dentro do arquivo, pronto para o Status e os Reels."
        : "Vídeo de 10 segundos com narração baixado em WebM (este navegador não grava MP4). A voz vai dentro do arquivo; se o app recusar o formato, baixe a arte PNG."
      : isMp4
        ? "Vídeo de 10 segundos baixado em MP4, sem narração (só animação, legendas e trilha)."
        : "Vídeo de 10 segundos baixado em WebM, sem narração (este navegador não grava MP4).");
  }

  // -------------------------------------------------------------------------
  // Catálogo, histórico e configurações do dono
  // -------------------------------------------------------------------------
  async function saveOffersToCatalog() {
    const items = offers.filter((o) => o.name.trim()).map((o) => ({
      name: o.name, price: o.price, oldPrice: o.oldPrice, unit: o.unit,
      photo: o.photo.startsWith("data:") && o.photo.length < 700_000 ? o.photo : "",
      businessId,
    }));
    if (!items.length) { showNotice("Preencha pelo menos uma oferta para salvar no catálogo."); return; }
    try {
      const data = await apiFetch<{ added: number }>("/api/products", {
        method: "POST", body: JSON.stringify({ items }),
      });
      showNotice(`${data.added} produto(s) salvos no catálogo!`);
      await loadProducts();
    } catch (e) {
      showNotice(e instanceof Error ? e.message : "Erro ao salvar no catálogo.");
    }
  }

  async function importCatalog() {
    // Aceita lista colada ou CSV: nome;preço;preço antigo;unidade (1 por linha)
    const lines = importText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const items = lines.slice(0, 300).map((line) => {
      const parts = line.split(/[;\t]/).map((p) => p.trim());
      if (parts.length === 1) {
        const match = line.match(/^(.*?)\s+R?\$?\s*(\d+[.,]\d{2})\s*$/);
        if (match) return { name: match[1]!, price: match[2]!, oldPrice: "", unit: "un", businessId };
        return { name: line, price: "", oldPrice: "", unit: "un", businessId };
      }
      return {
        name: parts[0] ?? "", price: cleanPrice(parts[1] ?? ""),
        oldPrice: cleanPrice(parts[2] ?? ""), unit: normalizeUnit(parts[3] ?? "un"),
        businessId,
      };
    }).filter((i) => i.name);
    if (!items.length) { showNotice("Cole a lista de produtos, um por linha."); return; }
    try {
      const data = await apiFetch<{ added: number }>("/api/products", {
        method: "POST", body: JSON.stringify({ items }),
      });
      setImportText("");
      showNotice(`${data.added} produto(s) importados para o catálogo!`);
      await loadProducts();
    } catch (e) {
      showNotice(e instanceof Error ? e.message : "Erro ao importar.");
    }
  }

  function useProduct(product: Product) {
    const offer = newOffer({
      name: product.name, price: product.price, oldPrice: product.oldPrice,
      unit: product.unit, photo: product.photo, photoMode: "cover",
    });
    setOffers((prev) => {
      const filled = prev.filter((o) => o.name.trim());
      return [...filled, offer].slice(0, 6).length
        ? [...filled, offer].slice(0, 6)
        : [offer];
    });
    setTab("criar");
    setCreateMode("manual");
    showNotice(`“${product.name}” entrou no vídeo!`);
  }

  async function saveCreation() {
    const title = `${design.headline || "Oferta"} — ${profile.name || offers[0]?.name || "meu comércio"}`.slice(0, 160);
    const lightOffers = offers.map((o) => ({
      ...o,
      photo: o.photo.length < 120_000 ? o.photo : "",
    }));
    try {
      await apiFetch("/api/creations", {
        method: "POST",
        body: JSON.stringify({
          title, businessId,
          payload: { profile: { ...profile, logo: profile.logo.length < 120_000 ? profile.logo : "" }, offers: lightOffers, design, script: effectiveScript },
        }),
      });
      showNotice("Criação salva no histórico!");
      await loadCreations();
    } catch (e) {
      showNotice(e instanceof Error ? e.message : "Erro ao salvar no histórico.");
    }
  }

  function loadCreation(creation: Creation) {
    const p = creation.payload ?? {};
    if (p.profile) setProfile({ ...emptyProfile, ...p.profile, logo: p.profile.logo || profile.logo });
    if (p.offers?.length) setOffers(p.offers.slice(0, 6));
    if (p.design) setDesign({ ...emptyDesign, ...p.design, duration: VIDEO_SECONDS });
    if (p.script) { setScript(p.script); setScriptEdited(true); }
    setTab("criar");
    startRef.current = performance.now();
    showNotice("Criação reaberta no estúdio!");
  }

  async function saveSettings() {
    if (!settingsDraft) return;
    try {
      const data = await apiFetch<{ settings: Settings }>("/api/me", {
        method: "PUT", body: JSON.stringify(settingsDraft),
      });
      setMe((prev) => (prev ? { ...prev, settings: data.settings } : prev));
      showNotice("Preços e checkouts atualizados!");
    } catch (e) {
      showNotice(e instanceof Error ? e.message : "Não consegui salvar as configurações.");
    }
  }

  const size = FORMAT_SIZE[design.format];
  const niche = nicheById(profile.niche);
  const tabs: { id: Tab; label: string; icon: typeof Video }[] = [
    { id: "criar", label: "Criar vídeo", icon: Video },
    { id: "catalogo", label: "Catálogo", icon: Store },
    { id: "calendario", label: "Calendário", icon: CalendarDays },
    { id: "historico", label: "Histórico", icon: History },
    { id: "planos", label: "Planos", icon: Crown },
  ];

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center px-4">
        <p className="font-display text-2xl">Oferta<span className="text-[#075E3B]">Falada</span>…</p>
      </main>
    );
  }

  return (
    <div className="min-h-screen">
      <header className="bg-[#075E3B] text-white">
        <div className="mx-auto max-w-6xl px-4 py-4">
          <div className="flex flex-wrap items-center gap-3">
            <p className="font-display text-2xl">
              Oferta<span className="text-[#FFC400]">Falada</span>
            </p>
            <span className="rounded-full bg-white/15 px-3 py-1 text-sm font-black">
              {plan === "dono"
                ? "Modo dono — acesso total, sem trava"
                : plan === "teste24"
                  ? `Teste 24h • ${me?.usage.videos ?? 0}/${me?.limit ?? 3} vídeos • ${tempoRestante(me?.expiresAt ?? null)} (até ${me?.expiresAt ? new Date(me.expiresAt).toLocaleString("pt-BR") : ""})`
                  : plan === "nenhum"
                    ? "Sem plano ativo"
                    : `${PLAN_LABEL[plan]} • ${me?.usage.videos ?? 0}/${me?.limit ?? 0} vídeos no mês`}
            </span>
            <span className="ml-auto hidden text-sm font-bold text-white/85 md:block">{me?.email}</span>
            <button
              type="button"
              onClick={logout}
              className="flex items-center gap-1 rounded-xl bg-white/15 px-3 py-2 font-black"
            >
              <LogOut size={16} /> Sair
            </button>
          </div>
          {hasPlan && (
            <nav className="mt-4 flex gap-2 overflow-x-auto pb-1">
              {tabs.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 font-black ${
                    tab === t.id ? "bg-[#FFC400] text-[#1A1400]" : "bg-white/15 text-white"
                  }`}
                >
                  <t.icon size={17} /> {t.label}
                </button>
              ))}
            </nav>
          )}
        </div>
      </header>

      {notice && (
        <div className="sticky top-0 z-40 bg-[#FFC400] px-4 py-3 text-center font-bold text-[#1A1400] shadow">
          {notice}
        </div>
      )}

      <main className="mx-auto max-w-6xl px-4 py-6">
        {!hasPlan ? (
          <section>
            <p className="text-center text-5xl" aria-hidden="true">🔒</p>
            <h1 className="mt-3 text-center font-display text-3xl">
              Contrate um plano para usar o OfertaFalada
            </h1>
            <p className="mx-auto mt-2 max-w-2xl text-center font-semibold text-[var(--dim)]">
              Não há plano gratuito: comece pelo Teste de 24 horas (3 vídeos,
              uma única vez por conta) ou assine o PRO/Premium. Pagou com outro
              e-mail? Entre com o mesmo e-mail da compra que o plano libera
              sozinho.
            </p>
            <div className="mt-6">
              {me && (
                <Plans
                  settings={me.settings}
                  info={{ plan, limit: me.limit, usage: me.usage, expiresAt: me.expiresAt, testeUsado: me.testeUsado }}
                />
              )}
            </div>
            <p className="mt-5 text-center">
              <button
                type="button"
                onClick={() => void refreshMe()}
                className="rounded-xl bg-[var(--surface)] px-4 py-2.5 font-black shadow-sm"
              >
                Já paguei — verificar meu plano
              </button>
            </p>
          </section>
        ) : tab === "planos" ? (
          <section>
            <h1 className="font-display text-3xl">Planos</h1>
            <p className="mt-1 font-semibold text-[var(--dim)]">
              {plan === "dono"
                ? "Você é o dono do produto: acesso total e ilimitado, sem trava nenhuma. Abaixo é o que o seu cliente vê."
                : plan === "teste24"
                  ? "Seu Teste está ativo: 3 vídeos em 24 horas, uma única vez por conta. Assine o PRO ou o Premium para não parar quando vencer ou esgotar."
                  : "Todos os planos têm tudo liberado e nenhum vídeo sai com marca d'água."}
            </p>
            <div className="mt-5">
              {me && (
                <Plans
                  settings={me.settings}
                  info={{ plan, limit: me.limit, usage: me.usage, expiresAt: me.expiresAt, testeUsado: me.testeUsado }}
                />
              )}
            </div>
            {plan === "dono" && settingsDraft && (
              <div className="mt-8 rounded-3xl bg-[var(--surface)] p-5 shadow-sm">
                <h2 className="text-lg font-black">Configurações do dono</h2>
                <p className="text-sm font-semibold text-[var(--dim)]">
                  Preços exibidos, links de checkout da Kiwify e limites mensais
                  de todos os planos (Teste: 3 vídeos em 24h, uma única vez por conta).
                </p>
                <div className="mt-4 grid gap-3 md:grid-cols-3">
                  {([
                    ["testePrice", "Preço do Teste 24h (R$)"],
                    ["proPrice", "Preço do PRO (R$/mês)"],
                    ["premiumPrice", "Preço do Premium (R$/mês)"],
                    ["checkoutTesteUrl", "Checkout do Teste (Kiwify)"],
                    ["checkoutProUrl", "Checkout do PRO (Kiwify)"],
                    ["checkoutPremiumUrl", "Checkout do Premium (Kiwify)"],
                  ] as [keyof Settings, string][]).map(([key, label]) => (
                    <label key={key}>
                      <span className={labelCls}>{label}</span>
                      <input
                        className={inputCls}
                        value={String(settingsDraft[key])}
                        onChange={(e) => setSettingsDraft({ ...settingsDraft, [key]: e.target.value })}
                      />
                    </label>
                  ))}
                  {([
                    ["testeLimit", "Vídeos do Teste 24h"],
                    ["proLimit", "Vídeos/mês do PRO"],
                    ["premiumLimit", "Vídeos/mês do Premium"],
                  ] as [keyof Settings, string][]).map(([key, label]) => (
                    <label key={key}>
                      <span className={labelCls}>{label}</span>
                      <input
                        className={inputCls}
                        type="number"
                        min={1}
                        value={Number(settingsDraft[key])}
                        onChange={(e) => setSettingsDraft({ ...settingsDraft, [key]: Number(e.target.value) })}
                      />
                    </label>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={saveSettings}
                  className="mt-4 flex items-center gap-2 rounded-xl bg-[#075E3B] px-5 py-3 font-black text-white"
                >
                  <Save size={18} /> Salvar configurações
                </button>
              </div>
            )}
          </section>
        ) : null}

        {hasPlan && tab === "criar" && (
          <div className="space-y-6">
            {/* PASSO 1 — comércio */}
            <section className="rounded-3xl bg-[var(--surface)] p-5 shadow-sm">
              <h2 className="font-display text-xl">1. Seu comércio</h2>
              {businesses.length > 1 || (me && me.businessesLimit > 1) ? (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <select
                    className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 font-bold"
                    value={businessId}
                    onChange={(e) => void loadBusiness(e.target.value)}
                  >
                    {businesses.map((b) => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                  {me && businesses.length < me.businessesLimit && (
                    <button type="button" onClick={addBusiness} className="flex items-center gap-1 rounded-xl bg-[var(--bg)] px-3 py-2.5 font-black">
                      <Plus size={16} /> Novo comércio
                    </button>
                  )}
                  {businesses.length > 1 && (
                    <button type="button" onClick={removeBusiness} className="flex items-center gap-1 rounded-xl bg-red-50 px-3 py-2.5 font-black text-red-700">
                      <Trash2 size={16} /> Excluir este
                    </button>
                  )}
                  <span className="text-sm font-bold text-[var(--dim)]">
                    {plan === "premium" ? "Premium: até 3 comércios" : plan === "dono" ? "Modo dono: comércios ilimitados" : ""}
                  </span>
                </div>
              ) : null}
              <div className="mt-4 grid gap-3 md:grid-cols-3">
                <label>
                  <span className={labelCls}>Nome do comércio</span>
                  <input className={inputCls} value={profile.name} placeholder="Ex.: Mercadinho Bom Preço"
                    onChange={(e) => setProfile({ ...profile, name: e.target.value })} />
                </label>
                <label>
                  <span className={labelCls}>Ramo do comércio</span>
                  <select className={inputCls} value={profile.niche}
                    onChange={(e) => setProfile({ ...profile, niche: e.target.value })}>
                    {NICHES.map((n) => (
                      <option key={n.id} value={n.id}>{n.emoji} {n.label}</option>
                    ))}
                  </select>
                </label>
                <label>
                  <span className={labelCls}>WhatsApp de pedidos</span>
                  <input className={inputCls} value={profile.whatsapp} placeholder="(11) 98765-4321"
                    onChange={(e) => setProfile({ ...profile, whatsapp: e.target.value })} />
                </label>
                <label>
                  <span className={labelCls}>Endereço</span>
                  <input className={inputCls} value={profile.address} placeholder="Rua, número – bairro"
                    onChange={(e) => setProfile({ ...profile, address: e.target.value })} />
                </label>
                <label>
                  <span className={labelCls}>Horário</span>
                  <input className={inputCls} value={profile.hours} placeholder="Seg a Sáb, 7h às 20h"
                    onChange={(e) => setProfile({ ...profile, hours: e.target.value })} />
                </label>
                <div>
                  <span className={labelCls}>Logo</span>
                  <div className="flex items-center gap-2">
                    {profile.logo && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={profile.logo} alt="Logo" className="h-11 w-11 rounded-xl object-cover" />
                    )}
                    <label className="flex cursor-pointer items-center gap-1 rounded-xl bg-[var(--bg)] px-3 py-2.5 font-black">
                      <Upload size={16} /> Enviar logo
                      <input type="file" accept="image/*" className="hidden" onChange={onLogo} />
                    </label>
                    {profile.logo && (
                      <button type="button" className="rounded-xl bg-red-50 px-3 py-2.5 font-black text-red-700"
                        onClick={() => setProfile({ ...profile, logo: "" })}>
                        Remover
                      </button>
                    )}
                  </div>
                </div>
              </div>
              <button type="button" onClick={() => void saveProfile()}
                className="mt-4 flex items-center gap-2 rounded-xl bg-[#075E3B] px-5 py-3 font-black text-white">
                <Save size={18} /> Salvar comércio
              </button>
            </section>

            {/* PASSO 2 — ofertas */}
            <section className="rounded-3xl bg-[var(--surface)] p-5 shadow-sm">
              <h2 className="font-display text-xl">2. As ofertas</h2>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                <button type="button" onClick={() => setCreateMode("folheto")}
                  className={`rounded-2xl px-4 py-4 text-left font-black ${createMode === "folheto" ? "bg-[#075E3B] text-white" : "bg-[var(--bg)]"}`}>
                  📄 Enviar folheto pronto
                  <span className={`block text-sm font-bold ${createMode === "folheto" ? "text-white/85" : "text-[var(--dim)]"}`}>
                    O encarte/cardápio que você já manda no WhatsApp. A IA lê ofertas, preços e validade.
                  </span>
                </button>
                <button type="button" onClick={() => setCreateMode("manual")}
                  className={`rounded-2xl px-4 py-4 text-left font-black ${createMode === "manual" ? "bg-[#075E3B] text-white" : "bg-[var(--bg)]"}`}>
                  ✍️ Montar oferta por oferta
                  <span className={`block text-sm font-bold ${createMode === "manual" ? "text-white/85" : "text-[var(--dim)]"}`}>
                    Digite produto e preço, envie a foto e tire o fundo branco.
                  </span>
                </button>
              </div>

              {createMode === "folheto" && (
                <div className="mt-4">
                  <div className="flex flex-wrap gap-2">
                    <label className="flex cursor-pointer items-center gap-2 rounded-xl bg-[#FFC400] px-5 py-3.5 font-black text-[#1A1400]">
                      <Upload size={19} /> Enviar folheto pronto
                      <input type="file" accept="image/*,.pdf" multiple className="hidden" onChange={onFlyerFiles} />
                    </label>
                    <button type="button" onClick={useExampleFlyer}
                      className="rounded-xl bg-[var(--bg)] px-4 py-3.5 font-black">
                      Usar folheto de exemplo
                    </button>
                    {flyerImages.length > 0 && (
                      <button type="button" disabled={flyerBusy} onClick={() => void readFlyerNow()}
                        className="flex items-center gap-2 rounded-xl bg-[#075E3B] px-5 py-3.5 font-black text-white disabled:opacity-60">
                        <Sparkles size={19} />
                        {flyerBusy ? "Lendo o folheto…" : "Ler ofertas do folheto"}
                      </button>
                    )}
                  </div>
                  <p className="mt-2 text-sm font-semibold text-[var(--dim)]">
                    Até 4 páginas (foto ou print). PDF ainda não lê direto — envie foto/print de cada página.
                    {flyerIsExample && flyerImages.length > 0 ? " Folheto de exemplo: comércio fictício, só para testar." : ""}
                  </p>
                  {flyerImages.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-3">
                      {flyerImages.map((src, i) => (
                        <div key={i} className="w-32">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={src} alt={`Página ${i + 1} do folheto`} className="h-44 w-32 rounded-xl object-cover shadow" />
                          <div className="mt-1 flex gap-1">
                            <button type="button" title="Girar" className="flex-1 rounded-lg bg-[var(--bg)] py-1.5 font-black"
                              onClick={async () => {
                                const rotated = await rotateDataUrl(src);
                                setFlyerImages((prev) => prev.map((p, j) => (j === i ? rotated : p)));
                              }}>
                              <RotateCw size={15} className="mx-auto" />
                            </button>
                            <button type="button" title="Remover" className="flex-1 rounded-lg bg-red-50 py-1.5 font-black text-red-700"
                              onClick={() => setFlyerImages((prev) => prev.filter((_, j) => j !== i))}>
                              <X size={15} className="mx-auto" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  {flyerError && (
                    <p className="mt-3 flex gap-2 rounded-xl bg-red-50 px-3 py-2.5 font-bold text-red-700">
                      <AlertTriangle size={19} className="shrink-0" /> {flyerError}
                    </p>
                  )}
                </div>
              )}

              {createMode === "folheto" && flyerReview && (
                <div className="mt-5 rounded-2xl border-2 border-dashed border-[var(--border)] p-4">
                  <h3 className="font-black">
                    Confira o que foi lido{flyerReview.isExample ? " (folheto de exemplo)" : ""}
                  </h3>
                  <p className="text-sm font-semibold text-[var(--dim)]">
                    Corrija o que precisar. Cartão amarelo = leitura em dúvida, confira o preço no folheto.
                    Nada é inventado: campo vazio é porque não deu para ler.
                  </p>
                  <div className="mt-3 grid gap-3 md:grid-cols-4">
                    <label>
                      <span className={labelCls}>Campanha</span>
                      <input className={inputCls} value={flyerReview.campaignTitle}
                        onChange={(e) => setFlyerReview({ ...flyerReview, campaignTitle: e.target.value })} />
                    </label>
                    <label>
                      <span className={labelCls}>Válido de</span>
                      <input className={inputCls} type="date" value={flyerReview.validityStart}
                        onChange={(e) => setFlyerReview({ ...flyerReview, validityStart: e.target.value })} />
                    </label>
                    <label>
                      <span className={labelCls}>Válido até</span>
                      <input className={inputCls} type="date" value={flyerReview.validityEnd}
                        onChange={(e) => setFlyerReview({ ...flyerReview, validityEnd: e.target.value })} />
                    </label>
                    <label>
                      <span className={labelCls}>Condições</span>
                      <input className={inputCls} value={flyerReview.conditions}
                        placeholder="Ex.: enquanto durarem os estoques"
                        onChange={(e) => setFlyerReview({ ...flyerReview, conditions: e.target.value })} />
                    </label>
                  </div>
                  {flyerReview.validityText && (
                    <p className="mt-2 text-sm font-bold text-[var(--dim)]">
                      No folheto está escrito: “{flyerReview.validityText}”
                      {validityLabel(flyerReview.validityStart, flyerReview.validityEnd)
                        ? ` → ${validityLabel(flyerReview.validityStart, flyerReview.validityEnd)}`
                        : ""}
                    </p>
                  )}
                  {validityExpired(flyerReview.validityEnd) && (
                    <p className="mt-2 flex gap-2 rounded-xl bg-amber-100 px-3 py-2.5 font-bold text-amber-900">
                      <AlertTriangle size={19} className="shrink-0" />
                      Atenção: essa validade já passou. Corrija as datas antes de gerar o vídeo.
                    </p>
                  )}
                  <div className="mt-4 grid gap-3 md:grid-cols-2">
                    {flyerReview.offers.map((o) => (
                      <div key={o.id}
                        className={`rounded-2xl p-3 ${o.confidence === "baixa" ? "bg-amber-100" : "bg-[var(--bg)]"}`}>
                        <label className="flex items-center gap-2 font-black">
                          <input type="checkbox" className="h-5 w-5" checked={o.selected}
                            onChange={(e) => setFlyerReview({
                              ...flyerReview,
                              offers: flyerReview.offers.map((x) => x.id === o.id ? { ...x, selected: e.target.checked } : x),
                            })} />
                          {o.confidence === "baixa" ? "⚠️ Confira este preço" : "Oferta lida"}
                          {o.photo && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={o.photo} alt="" className="ml-auto h-12 w-12 rounded-lg object-cover" />
                          )}
                        </label>
                        <input className={`${inputCls} mt-2`} value={o.name} placeholder="Produto"
                          onChange={(e) => setFlyerReview({
                            ...flyerReview,
                            offers: flyerReview.offers.map((x) => x.id === o.id ? { ...x, name: e.target.value } : x),
                          })} />
                        <div className="mt-2 grid grid-cols-3 gap-2">
                          <input className={inputCls} value={o.oldPrice} placeholder="De R$" inputMode="decimal"
                            onChange={(e) => setFlyerReview({
                              ...flyerReview,
                              offers: flyerReview.offers.map((x) => x.id === o.id ? { ...x, oldPrice: e.target.value } : x),
                            })} />
                          <input className={inputCls} value={o.price} placeholder="Por R$" inputMode="decimal"
                            onChange={(e) => setFlyerReview({
                              ...flyerReview,
                              offers: flyerReview.offers.map((x) => x.id === o.id ? { ...x, price: e.target.value } : x),
                            })} />
                          <select className={inputCls} value={o.unit}
                            onChange={(e) => setFlyerReview({
                              ...flyerReview,
                              offers: flyerReview.offers.map((x) => x.id === o.id ? { ...x, unit: e.target.value } : x),
                            })}>
                            {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
                          </select>
                        </div>
                      </div>
                    ))}
                  </div>
                  <button type="button" onClick={mountFromReview}
                    className="mt-4 flex items-center gap-2 rounded-xl bg-[#075E3B] px-5 py-3.5 font-black text-white">
                    <Video size={19} /> Montar vídeo com as ofertas escolhidas (até 6)
                  </button>
                  {remainingOffers.length > 0 && (
                    <button type="button" onClick={mountSecondVideo}
                      className="ml-2 mt-4 rounded-xl bg-[#FFC400] px-5 py-3.5 font-black text-[#1A1400]">
                      Montar outro vídeo com as {remainingOffers.length} restantes
                    </button>
                  )}
                </div>
              )}

              {createMode === "manual" && (
                <div className="mt-4 space-y-3">
                  {offers.map((offer, index) => (
                    <div key={offer.id} className="rounded-2xl bg-[var(--bg)] p-4">
                      <div className="flex items-center gap-2">
                        <p className="font-black">Oferta {index + 1}</p>
                        {discountPct(offer) > 0 && (
                          <span className="rounded-full bg-red-600 px-2 py-0.5 text-xs font-black text-white">
                            -{discountPct(offer)}%
                          </span>
                        )}
                        {offers.length > 1 && (
                          <button type="button" className="ml-auto rounded-lg bg-red-50 px-2.5 py-1.5 font-black text-red-700"
                            onClick={() => setOffers((prev) => prev.filter((o) => o.id !== offer.id))}>
                            <Trash2 size={15} />
                          </button>
                        )}
                      </div>
                      <div className="mt-2 grid gap-2 md:grid-cols-4">
                        <input className={inputCls} value={offer.name} placeholder="Produto (ex.: Coxinha da asa temperada)"
                          onChange={(e) => updateOffer(offer.id, { name: e.target.value })} />
                        <input className={inputCls} value={offer.oldPrice} placeholder="De R$ (opcional)" inputMode="decimal"
                          onChange={(e) => updateOffer(offer.id, { oldPrice: e.target.value })} />
                        <input className={inputCls} value={offer.price} placeholder="Por R$ (ex.: 15,99)" inputMode="decimal"
                          onChange={(e) => updateOffer(offer.id, { price: e.target.value })} />
                        <select className={inputCls} value={offer.unit}
                          onChange={(e) => updateOffer(offer.id, { unit: e.target.value })}>
                          {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
                        </select>
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        {offer.photo && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={offer.photo} alt="" className="h-16 w-16 rounded-xl object-cover" />
                        )}
                        <label className="flex cursor-pointer items-center gap-1 rounded-xl bg-[var(--surface)] px-3 py-2.5 font-black">
                          <ImageIcon size={16} /> Foto do produto
                          <input type="file" accept="image/*" className="hidden"
                            onChange={(e) => void onPhoto(offer, e)} />
                        </label>
                        {offer.photo && (
                          <>
                            <button type="button" onClick={() => void onRemoveWhite(offer)}
                              className="flex items-center gap-1 rounded-xl bg-[var(--surface)] px-3 py-2.5 font-black">
                              <Scissors size={16} /> Tirar fundo branco
                            </button>
                            <label className="flex items-center gap-2 text-sm font-bold">
                              Intensidade
                              <input type="range" min={0} max={60} value={tolerances[offer.id] ?? 28}
                                onChange={(e) => setTolerances({ ...tolerances, [offer.id]: Number(e.target.value) })} />
                            </label>
                            <button type="button" className="rounded-xl bg-[var(--surface)] px-3 py-2.5 font-black"
                              onClick={() => updateOffer(offer.id, {
                                photo: originals.current[offer.id] ?? offer.photo, photoMode: "cover",
                              })}>
                              Foto com fundo
                            </button>
                          </>
                        )}
                        <input className="min-w-44 flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5"
                          value={offer.callout} placeholder="Selo da oferta (ex.: SÓ HOJE)"
                          onChange={(e) => updateOffer(offer.id, { callout: e.target.value })} />
                      </div>
                    </div>
                  ))}
                  <div className="flex flex-wrap gap-2">
                    {offers.length < 6 && (
                      <button type="button" onClick={() => setOffers((prev) => [...prev, newOffer()])}
                        className="flex items-center gap-1 rounded-xl bg-[var(--bg)] px-4 py-3 font-black">
                        <Plus size={17} /> Adicionar oferta ({offers.length}/6)
                      </button>
                    )}
                    <button type="button" onClick={() => void saveOffersToCatalog()}
                      className="flex items-center gap-1 rounded-xl bg-[var(--bg)] px-4 py-3 font-black">
                      <Save size={17} /> Salvar no catálogo
                    </button>
                  </div>
                </div>
              )}
              {createMode === "folheto" && offers.some((o) => o.name.trim()) && (
                <p className="mt-4 text-sm font-bold text-[var(--dim)]">
                  No vídeo agora: {offers.filter((o) => o.name.trim()).map((o) =>
                    `${o.name}${o.price ? ` — R$ ${formatPrice(o.price)}/${o.unit}` : ""}`).join(" • ")}
                </p>
              )}
            </section>

            {/* PASSO 3 — visual, locutor e baixar */}
            <section id="passo-3" className="rounded-3xl bg-[var(--surface)] p-5 shadow-sm">
              <h2 className="font-display text-xl">3. Visual, locutor e baixar</h2>
              <div className="mt-4 grid gap-6 lg:grid-cols-[1fr_340px]">
                <div className="space-y-5">
                  <div>
                    <span className={labelCls}>Tema de cores (tudo liberado no seu plano)</span>
                    <div className="flex flex-wrap gap-2">
                      {THEMES.map((t) => (
                        <button key={t.id} type="button"
                          onClick={() => setDesign({ ...design, theme: t.id })}
                          className={`flex items-center gap-2 rounded-xl border-2 px-3 py-2 font-black ${
                            design.theme === t.id ? "border-[#075E3B]" : "border-transparent bg-[var(--bg)]"
                          }`}>
                          <span className="h-6 w-6 rounded-full border" style={{ background: `linear-gradient(135deg, ${t.bg} 55%, ${t.accent} 55%)` }} />
                          {t.name}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid gap-3 md:grid-cols-2">
                    <label>
                      <span className={labelCls}>Campanha</span>
                      <select className={inputCls} value={design.campaign}
                        onChange={(e) => {
                          const c = CAMPAIGNS.find((x) => x.id === e.target.value);
                          setDesign({
                            ...design, campaign: e.target.value,
                            headline: c?.headline ?? design.headline,
                            seal: c?.seal ?? design.seal,
                          });
                        }}>
                        {CAMPAIGNS.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                      </select>
                    </label>
                    <label>
                      <span className={labelCls}>Título do vídeo</span>
                      <input className={inputCls} value={design.headline}
                        onChange={(e) => setDesign({ ...design, headline: e.target.value })} />
                    </label>
                    <label>
                      <span className={labelCls}>Selo</span>
                      <input className={inputCls} value={design.seal} list="selos"
                        onChange={(e) => setDesign({ ...design, seal: e.target.value })} />
                      <datalist id="selos">
                        {SEALS.map((s) => <option key={s} value={s} />)}
                      </datalist>
                    </label>
                    <label>
                      <span className={labelCls}>Formato</span>
                      <select className={inputCls} value={design.format}
                        onChange={(e) => setDesign({ ...design, format: e.target.value as Design["format"] })}>
                        {(Object.keys(FORMAT_SIZE) as Design["format"][]).map((f) => (
                          <option key={f} value={f}>{FORMAT_SIZE[f].label}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      <span className={labelCls}>Válido de</span>
                      <input className={inputCls} type="date" value={design.validityStart}
                        onChange={(e) => setDesign({ ...design, validityStart: e.target.value })} />
                    </label>
                    <label>
                      <span className={labelCls}>Válido até</span>
                      <input className={inputCls} type="date" value={design.validityEnd}
                        onChange={(e) => setDesign({ ...design, validityEnd: e.target.value })} />
                    </label>
                  </div>
                  {validityExpired(design.validityEnd) && (
                    <p className="flex gap-2 rounded-xl bg-amber-100 px-3 py-2.5 font-bold text-amber-900">
                      <AlertTriangle size={19} className="shrink-0" />
                      Essa validade já passou. Corrija a data antes de gerar.
                    </p>
                  )}

                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={labelCls}>Roteiro do locutor (10 segundos)</span>
                      <span className="text-sm font-bold text-[var(--dim)]">
                        {scriptWordCount(effectiveScript)} palavras • ~{estimateSpeechSeconds(effectiveScript).toFixed(1).replace(".", ",")}s de fala
                      </span>
                      <button type="button" className="ml-auto flex items-center gap-1 rounded-lg bg-[var(--bg)] px-3 py-1.5 text-sm font-black"
                        onClick={() => { setScriptEdited(false); setScript(""); }}>
                        <RefreshCw size={14} /> Refazer roteiro automático
                      </button>
                    </div>
                    <textarea className={inputCls} rows={3} value={effectiveScript}
                      onChange={(e) => { setScript(e.target.value); setScriptEdited(true); }} />
                    <div className="mt-2 rounded-xl bg-[#E6F4EA] px-3 py-2.5">
                      <p className="text-xs font-black uppercase tracking-wide text-[#075E3B]">
                        Texto final que o locutor vai falar
                      </p>
                      <p className="font-bold">“{spokenText}”</p>
                      <p className="text-xs font-semibold text-[var(--dim)]">
                        Preço sai limpo e por extenso, sem abreviação: “quinze e noventa e nove”, sem letra no final.
                      </p>
                    </div>
                    <div className="mt-3 grid gap-3 md:grid-cols-2">
                      <label>
                        <span className={labelCls}>Voz do locutor</span>
                        <select className={inputCls} value={design.voiceStyle}
                          onChange={(e) => setDesign({ ...design, voiceStyle: e.target.value })}>
                          {VOICE_STYLES.map((v) => (
                            <option key={v.id} value={v.id}>{v.label}</option>
                          ))}
                        </select>
                      </label>
                      <label>
                        <span className={labelCls}>Estilo do roteiro</span>
                        <select className={inputCls} value={design.scriptStyle}
                          onChange={(e) => {
                            setDesign({ ...design, scriptStyle: e.target.value as Design["scriptStyle"] });
                            setScriptEdited(false);
                          }}>
                          <option value="animado">Animado de oferta</option>
                          <option value="direto">Direto ao ponto</option>
                          <option value="premium">Premium</option>
                        </select>
                      </label>
                    </div>
                    <button type="button" disabled={narrationBusy} onClick={() => void speak()}
                      className="mt-3 flex items-center gap-2 rounded-xl bg-[#FFC400] px-5 py-3 font-black text-[#1A1400] disabled:opacity-60">
                      {speaking ? <Pause size={18} /> : <Volume2 size={18} />}
                      {narrationBusy ? "Gerando a voz…" : speaking ? "Parar" : "Ouvir o locutor"}
                    </button>
                    {narrationError && (
                      <p className="mt-2 flex gap-2 rounded-xl bg-red-50 px-3 py-2.5 font-bold text-red-700">
                        <AlertTriangle size={19} className="shrink-0" /> {narrationError}
                      </p>
                    )}
                  </div>
                </div>

                <div>
                  <div className="overflow-hidden rounded-3xl bg-black shadow">
                    <canvas
                      ref={canvasRef}
                      width={size.w}
                      height={size.h}
                      className="block h-auto w-full"
                    />
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <button type="button" onClick={() => { setPlaying(!playing); startRef.current = performance.now(); }}
                      className="flex items-center gap-1 rounded-xl bg-[var(--bg)] px-3 py-2 font-black">
                      {playing ? <Pause size={16} /> : <Play size={16} />}
                      {playing ? "Pausar prévia" : "Tocar prévia"}
                    </button>
                    <span className="text-sm font-bold text-[var(--dim)]">
                      Vídeo fixo de {VIDEO_SECONDS} segundos • {design.format}
                    </span>
                  </div>
                  {exporting > 0 && (
                    <div className="mt-3">
                      <p className="text-sm font-black">{exportPhase} {exporting}%</p>
                      <div className="mt-1 h-3 overflow-hidden rounded-full bg-[var(--bg)]">
                        <div className="h-full bg-[#075E3B] transition-all" style={{ width: `${exporting}%` }} />
                      </div>
                      <button type="button" className="mt-2 rounded-lg bg-red-50 px-3 py-1.5 font-black text-red-700"
                        onClick={() => { cancelExport.current = true; }}>
                        Cancelar
                      </button>
                    </div>
                  )}
                  <button type="button" disabled={exporting > 0} onClick={() => void exportVideo(true)}
                    className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#075E3B] px-5 py-4 text-lg font-black text-white disabled:opacity-60">
                    <Download size={21} /> Baixar vídeo com narração (10s)
                  </button>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <button type="button" disabled={exporting > 0} onClick={() => void exportVideo(false)}
                      className="rounded-xl bg-[var(--bg)] px-3 py-3 font-black disabled:opacity-60">
                      Vídeo sem narração
                    </button>
                    <button type="button" onClick={() => void exportPng()}
                      className="rounded-xl bg-[var(--bg)] px-3 py-3 font-black">
                      Encarte PNG
                    </button>
                  </div>
                  {lastExport && (
                    <a href={lastExport.url} download={lastExport.name}
                      className="mt-2 block rounded-xl bg-[#E6F4EA] px-3 py-2.5 text-center font-black text-[#075E3B]">
                      Baixar de novo: {lastExport.name}
                      {lastExport.withNarration ? " (com narração)" : ""}
                    </a>
                  )}
                  <button type="button" onClick={() => void saveCreation()}
                    className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--bg)] px-3 py-3 font-black">
                    <Save size={17} /> Salvar no histórico
                  </button>
                  <p className="mt-2 text-center text-sm font-bold text-[var(--dim)]">
                    {plan === "dono"
                      ? "Modo dono: vídeos ilimitados, sem marca d'água."
                      : plan === "teste24"
                        ? `Teste 24h: ${me?.usage.videos ?? 0} de ${me?.limit ?? 3} vídeos usados • ${tempoRestante(me?.expiresAt ?? null)}.`
                        : `${PLAN_LABEL[plan]}: ${me?.usage.videos ?? 0} de ${me?.limit ?? 0} vídeos usados neste mês.`}
                  </p>
                </div>
              </div>

              <div className="mt-6 grid gap-4 md:grid-cols-2">
                <div className="rounded-2xl bg-[var(--bg)] p-4">
                  <div className="flex items-center gap-2">
                    <h3 className="font-black">Legenda do Instagram</h3>
                    <button type="button" onClick={() => void copyText(caption, "Legenda")}
                      className="ml-auto flex items-center gap-1 rounded-lg bg-[var(--surface)] px-3 py-1.5 font-black">
                      <Copy size={15} /> Copiar
                    </button>
                  </div>
                  <pre className="mt-2 whitespace-pre-wrap text-sm font-semibold">{caption}</pre>
                </div>
                <div className="rounded-2xl bg-[var(--bg)] p-4">
                  <div className="flex items-center gap-2">
                    <h3 className="font-black">Texto de transmissão (WhatsApp)</h3>
                    <button type="button" onClick={() => void copyText(whatsText, "Texto")}
                      className="ml-auto flex items-center gap-1 rounded-lg bg-[var(--surface)] px-3 py-1.5 font-black">
                      <Copy size={15} /> Copiar
                    </button>
                  </div>
                  <pre className="mt-2 whitespace-pre-wrap text-sm font-semibold">{whatsText}</pre>
                  <a href={waLink(profile, offers, design)} target="_blank" rel="noreferrer"
                    className="mt-3 flex items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-3 font-black text-[#06351B]">
                    <MessageCircle size={18} /> Abrir no WhatsApp
                  </a>
                </div>
              </div>
            </section>
          </div>
        )}

        {hasPlan && tab === "catalogo" && (
          <section className="rounded-3xl bg-[var(--surface)] p-5 shadow-sm">
            <h2 className="font-display text-xl">Catálogo de produtos</h2>
            <p className="mt-1 font-semibold text-[var(--dim)]">
              Salve os produtos que você mais anuncia e monte o vídeo com um toque.
            </p>
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              <div className="rounded-2xl bg-[var(--bg)] p-4">
                <h3 className="font-black">Importar por lista ou CSV</h3>
                <p className="text-sm font-semibold text-[var(--dim)]">
                  Um produto por linha: <code>nome;preço;preço antigo;unidade</code>
                </p>
                <textarea className={`${inputCls} mt-2`} rows={6} value={importText}
                  placeholder={"Arroz Branco 5kg;21,90;27,90;un\nFrango Inteiro;9,99;13,49;kg"}
                  onChange={(e) => setImportText(e.target.value)} />
                <div className="mt-2 flex gap-2">
                  <button type="button" onClick={() => void importCatalog()}
                    className="rounded-xl bg-[#075E3B] px-4 py-2.5 font-black text-white">
                    Importar para o catálogo
                  </button>
                  <label className="flex cursor-pointer items-center gap-1 rounded-xl bg-[var(--surface)] px-4 py-2.5 font-black">
                    <FileText size={16} /> Arquivo CSV
                    <input type="file" accept=".csv,.txt" className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        if (file) setImportText(await file.text());
                      }} />
                  </label>
                </div>
              </div>
              <div className="rounded-2xl bg-[var(--bg)] p-4">
                <h3 className="font-black">Do vídeo atual</h3>
                <p className="text-sm font-semibold text-[var(--dim)]">
                  Salva as ofertas que estão montadas no estúdio, com foto.
                </p>
                <button type="button" onClick={() => void saveOffersToCatalog()}
                  className="mt-3 flex items-center gap-2 rounded-xl bg-[#075E3B] px-4 py-2.5 font-black text-white">
                  <Save size={17} /> Salvar ofertas do vídeo no catálogo
                </button>
                {products.length > 0 && (
                  <button type="button"
                    onClick={async () => {
                      if (!confirm("Apagar todo o catálogo?")) return;
                      await apiFetch("/api/products?id=all", { method: "DELETE" });
                      await loadProducts();
                      showNotice("Catálogo apagado.");
                    }}
                    className="mt-2 flex items-center gap-2 rounded-xl bg-red-50 px-4 py-2.5 font-black text-red-700">
                    <Trash2 size={17} /> Apagar catálogo inteiro
                  </button>
                )}
              </div>
            </div>
            {products.length === 0 ? (
              <p className="mt-6 text-center font-bold text-[var(--dim)]">
                Catálogo vazio por enquanto. Importe uma lista ou salve as ofertas de um vídeo.
              </p>
            ) : (
              <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {products.map((p) => (
                  <div key={p.id} className="rounded-2xl bg-[var(--bg)] p-3">
                    <div className="flex gap-3">
                      {p.photo ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={p.photo} alt="" className="h-16 w-16 rounded-xl object-cover" />
                      ) : (
                        <span className="flex h-16 w-16 items-center justify-center rounded-xl bg-[var(--surface)] text-2xl">
                          {niche.emoji}
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="truncate font-black">{p.name}</p>
                        <p className="font-bold text-[var(--dim)]">
                          {p.oldPrice ? `de R$ ${formatPrice(p.oldPrice)} ` : ""}
                          {p.price ? `por R$ ${formatPrice(p.price)}/${p.unit}` : "sem preço"}
                        </p>
                      </div>
                    </div>
                    <div className="mt-2 flex gap-2">
                      <button type="button" onClick={() => useProduct(p)}
                        className="flex-1 rounded-lg bg-[#075E3B] px-3 py-2 font-black text-white">
                        Usar no vídeo
                      </button>
                      <button type="button" title="Excluir"
                        onClick={async () => {
                          await apiFetch(`/api/products?id=${p.id}`, { method: "DELETE" });
                          await loadProducts();
                        }}
                        className="rounded-lg bg-red-50 px-3 py-2 font-black text-red-700">
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {hasPlan && tab === "calendario" && (
          <section className="rounded-3xl bg-[var(--surface)] p-5 shadow-sm">
            <h2 className="font-display text-xl">Calendário da semana — {niche.label}</h2>
            <p className="mt-1 font-semibold text-[var(--dim)]">
              Uma ideia de vídeo por dia para o seu ramo. Marque o que já postou.
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"].map((day, i) => (
                <label key={day}
                  className={`cursor-pointer rounded-2xl p-4 ${calendarDone[i] ? "bg-[#E6F4EA]" : "bg-[var(--bg)]"}`}>
                  <span className="flex items-center gap-2 font-black">
                    <input type="checkbox" className="h-5 w-5" checked={Boolean(calendarDone[i])}
                      onChange={(e) => {
                        const next = calendarDone.map((d, j) => (j === i ? e.target.checked : d));
                        setCalendarDone(next);
                        void saveProfile(profile, next);
                      }} />
                    {day}
                    {calendarDone[i] && <Check size={17} className="text-[#075E3B]" />}
                  </span>
                  <span className="mt-1 block font-semibold text-[var(--dim)]">
                    {niche.ideas[i % niche.ideas.length]}
                  </span>
                </label>
              ))}
            </div>
            <p className="mt-4 font-bold text-[var(--dim)]">
              {niche.hook} {niche.cta}
            </p>
          </section>
        )}

        {hasPlan && tab === "historico" && (
          <section className="rounded-3xl bg-[var(--surface)] p-5 shadow-sm">
            <h2 className="font-display text-xl">Histórico de criações</h2>
            <p className="mt-1 font-semibold text-[var(--dim)]">
              Reabra uma criação para gerar o vídeo de novo. O arquivo do vídeo
              fica no seu aparelho — aqui guardamos só ofertas, modelo e roteiro.
            </p>
            {creations.length === 0 ? (
              <p className="mt-6 text-center font-bold text-[var(--dim)]">
                Nenhuma criação salva ainda. Monte um vídeo e toque em “Salvar no histórico”.
              </p>
            ) : (
              <div className="mt-4 space-y-2">
                {creations.map((c) => (
                  <div key={c.id} className="flex flex-wrap items-center gap-2 rounded-2xl bg-[var(--bg)] p-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-black">{c.title}</p>
                      <p className="text-sm font-bold text-[var(--dim)]">
                        {new Date(c.createdAt).toLocaleString("pt-BR")}
                        {c.payload?.offers?.length ? ` • ${c.payload.offers.length} oferta(s)` : ""}
                      </p>
                    </div>
                    <button type="button" onClick={() => loadCreation(c)}
                      className="rounded-lg bg-[#075E3B] px-3 py-2 font-black text-white">
                      Reabrir
                    </button>
                    <button type="button"
                      onClick={async () => {
                        await apiFetch("/api/creations", {
                          method: "POST", body: JSON.stringify({ duplicateId: c.id }),
                        });
                        await loadCreations();
                        showNotice("Criação duplicada!");
                      }}
                      className="rounded-lg bg-[var(--surface)] px-3 py-2 font-black">
                      Duplicar
                    </button>
                    <button type="button" title="Excluir"
                      onClick={async () => {
                        await apiFetch(`/api/creations?id=${c.id}`, { method: "DELETE" });
                        await loadCreations();
                      }}
                      className="rounded-lg bg-red-50 px-3 py-2 font-black text-red-700">
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </main>

      <footer className="border-t border-[var(--border)] py-5 text-center text-sm font-semibold text-[var(--dim)]">
        OfertaFalada — vídeo de ofertas de 10 segundos com locutor, direto no seu celular.
      </footer>
    </div>
  );
}
