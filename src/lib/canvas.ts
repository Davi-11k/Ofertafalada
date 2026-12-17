import {
discountPct, formatPrice, nicheById, themeById, validityLabel,
type Design, type Offer, type Profile,
} from "./oferta";

export interface SceneState {
  profile: Profile;
  offers: Offer[];
  design: Design;
  watermark: boolean;
  script: string;
  images: Map<string, HTMLImageElement>;
}

const W = 720;
const H = 1280;

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number, maxLines: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = "";
  for (const word of words) {
    const test = cur ? `${cur} ${word}` : word;
    if (ctx.measureText(test).width > maxW && cur) {
      lines.push(cur);
      cur = word;
      if (lines.length === maxLines) break;
    } else cur = test;
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  if (lines.length === maxLines && words.join(" ").length > lines.join(" ").length) {
    lines[maxLines - 1] = `${(lines[maxLines - 1] ?? "").replace(/…?$/, "")}…`;
  }
  return lines.length ? lines : [text];
}

function easeOutBack(x: number): number {
  const c = 1.70158;
  const t = Math.min(1, Math.max(0, x)) - 1;
  return 1 + (c + 1) * t * t * t + c * t * t;
}
function easeOut(x: number): number {
  const t = Math.min(1, Math.max(0, x));
  return 1 - (1 - t) * (1 - t) * (1 - t);
}

function starburst(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, rot: number, fill: string) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.beginPath();
  const points = 16;
  for (let i = 0; i < points * 2; i++) {
    const rad = i % 2 === 0 ? r : r * 0.82;
    const a = (i / (points * 2)) * Math.PI * 2;
    const x = Math.cos(a) * rad;
    const y = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.shadowColor = "rgba(0,0,0,0.35)";
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  ctx.fill();
  ctx.restore();
}

function drawBg(ctx: CanvasRenderingContext2D, state: SceneState, t: number) {
  const theme = themeById(state.design.theme);
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, theme.bg);
  g.addColorStop(1, theme.bg2);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // diagonal stripes
  ctx.save();
  ctx.globalAlpha = 0.07;
  ctx.fillStyle = "#FFFFFF";
  const off = (t * 60) % 120;
  for (let x = -H + off; x < W + H; x += 120) {
    ctx.beginPath();
    ctx.moveTo(x, H);
    ctx.lineTo(x + 44, H);
    ctx.lineTo(x + 44 + H * 0.5, 0);
    ctx.lineTo(x + H * 0.5, 0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // glow circles
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = theme.accent;
  ctx.beginPath(); ctx.arc(640, 120, 210, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(40, 1160, 240, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawHeader(ctx: CanvasRenderingContext2D, state: SceneState, slide: number) {
  const theme = themeById(state.design.theme);
  const { profile, design } = state;
  const y = -140 * (1 - easeOut(slide));
  ctx.save();
  ctx.translate(0, y);
  // logo / initial
  const logo = profile.logo ? state.images.get("logo") : undefined;
  ctx.save();
  ctx.beginPath(); ctx.arc(88, 92, 52, 0, Math.PI * 2); ctx.clip();
  if (logo) {
    ctx.drawImage(logo, 36, 40, 104, 104);
  } else {
    ctx.fillStyle = theme.accent;
    ctx.fillRect(36, 40, 104, 104);
    ctx.fillStyle = theme.accentText;
    ctx.font = "900 52px Archivo, sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText((profile.name.trim()[0] ?? "O").toUpperCase(), 88, 96);
  }
  ctx.restore();
  ctx.strokeStyle = "rgba(255,255,255,0.85)";
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(88, 92, 52, 0, Math.PI * 2); ctx.stroke();

  ctx.textAlign = "left"; ctx.textBaseline = "middle";
  ctx.fillStyle = theme.text;
  ctx.font = "900 44px Archivo, sans-serif";
  const shop = (profile.name.trim() || "Seu Comércio").toUpperCase();
  const shopLines = wrap(ctx, shop, 500, 2);
  shopLines.forEach((line, i) => ctx.fillText(line, 162, 72 + i * 46));
  ctx.font = "700 27px Archivo, sans-serif";
  ctx.globalAlpha = 0.9;
  ctx.fillText(nicheById(profile.niche).label, 162, 72 + shopLines.length * 46);
  ctx.globalAlpha = 1;

  // headline ribbon
  const hy = 178;
  ctx.save();
  ctx.translate(W / 2, hy + 40);
  ctx.rotate(-0.015);
  ctx.fillStyle = theme.accent;
  ctx.shadowColor = "rgba(0,0,0,0.3)"; ctx.shadowBlur = 16; ctx.shadowOffsetY = 6;
  rr(ctx, -330, -40, 660, 80, 18); ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.fillStyle = theme.accentText;
  ctx.textAlign = "center";
  let size = 46;
  ctx.font = `900 ${size}px "Archivo Black", Archivo, sans-serif`;
  const headline = design.headline.trim() || "OFERTA DO DIA";
  while (ctx.measureText(headline).width > 620 && size > 24) {
    size -= 2;
    ctx.font = `900 ${size}px "Archivo Black", Archivo, sans-serif`;
  }
  ctx.fillText(headline, 0, 4);
  ctx.restore();
  ctx.restore();
}

function drawFooter(ctx: CanvasRenderingContext2D, state: SceneState, big = false) {
  const theme = themeById(state.design.theme);
  const { profile } = state;
  const y = big ? 1000 : 1148;
  ctx.save();
  ctx.fillStyle = "#25D366";
  ctx.shadowColor = "rgba(0,0,0,0.35)"; ctx.shadowBlur = 20; ctx.shadowOffsetY = 8;
  rr(ctx, 60, y, 600, big ? 118 : 92, 26); ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.fillStyle = "#06351B";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.font = `900 ${big ? 40 : 34}px Archivo, sans-serif`;
  ctx.fillText("Peça pelo WhatsApp!", W / 2, y + (big ? 36 : 30));
  const waText = profile.whatsapp.trim() || "Chama no zap!";
  let waSize = big ? 46 : 38;
  ctx.font = `900 ${waSize}px "Archivo Black", Archivo, sans-serif`;
  while (ctx.measureText(waText).width > 560 && waSize > 22) {
    waSize -= 2;
    ctx.font = `900 ${waSize}px "Archivo Black", Archivo, sans-serif`;
  }
  ctx.fillText(waText, W / 2, y + (big ? 84 : 68));
  ctx.restore();
  if (profile.address.trim() && big) {
    ctx.save();
    ctx.fillStyle = theme.text;
    ctx.globalAlpha = 0.92;
    ctx.font = "700 27px Archivo, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(profile.address.trim(), W / 2, 960);
    ctx.restore();
  }
}

function drawPriceTag(ctx: CanvasRenderingContext2D, state: SceneState, offer: Offer, cx: number, cy: number, scale: number) {
  const theme = themeById(state.design.theme);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.02);
  ctx.scale(scale, scale);
  const w = 560; const h = 196;
  ctx.fillStyle = theme.priceBg;
  ctx.shadowColor = "rgba(0,0,0,0.4)"; ctx.shadowBlur = 26; ctx.shadowOffsetY = 12;
  rr(ctx, -w / 2, -h / 2, w, h, 30); ctx.fill();
  ctx.shadowColor = "transparent";
  // dashed inner border like price tag
  ctx.strokeStyle = theme.priceText;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 8]);
  rr(ctx, -w / 2 + 14, -h / 2 + 14, w - 28, h - 28, 22); ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
  ctx.fillStyle = theme.priceText;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  const pct = discountPct(offer);
  if (pct > 0 && offer.oldPrice.trim()) {
    ctx.font = "800 34px Archivo, sans-serif";
    const old = `de R$ ${formatPrice(offer.oldPrice)}`;
    ctx.fillText(old, 0, -62);
    const ow = ctx.measureText(old).width;
    ctx.strokeStyle = theme.priceText; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-ow / 2 - 6, -62); ctx.lineTo(ow / 2 + 6, -62); ctx.stroke();
  } else {
    ctx.font = "900 32px Archivo, sans-serif";
    ctx.fillText("POR APENAS", 0, -62);
  }
  const formatted = formatPrice(offer.price) || "0,00";
  const [intPart = "0", centPart = "00"] = formatted.split(",");
  ctx.textAlign = "left";
  ctx.font = `900 44px Archivo, sans-serif`;
  const rsW = ctx.measureText("R$ ").width;
  ctx.font = `400 118px "Archivo Black", Archivo, sans-serif`;
  const intW = ctx.measureText(intPart).width;
  ctx.font = `900 52px Archivo, sans-serif`;
  const centW = ctx.measureText(`,${centPart}`).width;
  ctx.font = `800 34px Archivo, sans-serif`;
  const unitW = ctx.measureText(`/${offer.unit}`).width;
  const total = rsW + intW + centW + unitW;
  let x = -total / 2;
  const baseY = 34;
  ctx.font = `900 44px Archivo, sans-serif`;
  ctx.fillText("R$ ", x, baseY - 26); x += rsW;
  ctx.font = `400 118px "Archivo Black", Archivo, sans-serif`;
  ctx.fillText(intPart, x, baseY); x += intW;
  ctx.font = `900 52px Archivo, sans-serif`;
  ctx.fillText(`,${centPart}`, x, baseY - 30); x += centW;
  ctx.font = `800 34px Archivo, sans-serif`;
  ctx.fillText(`/${offer.unit}`, x, baseY + 22);
  ctx.restore();
}

function drawOfferScene(ctx: CanvasRenderingContext2D, state: SceneState, offer: Offer, local: number, t: number) {
  const theme = themeById(state.design.theme);
  const niche = nicheById(state.profile.niche);
  drawHeader(ctx, state, Math.min(1, local * 4));

  // product name
  ctx.save();
  const nameSlide = easeOut(Math.min(1, local * 3.2));
  ctx.translate(-720 * (1 - nameSlide), 0);
  ctx.fillStyle = theme.text;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  let size = 64;
  ctx.font = `400 ${size}px "Archivo Black", Archivo, sans-serif`;
  let lines = wrap(ctx, (offer.name.trim() || "Produto em oferta").toUpperCase(), 640, 2);
  while (lines.some((l) => ctx.measureText(l).width > 640) && size > 34) {
    size -= 4;
    ctx.font = `400 ${size}px "Archivo Black", Archivo, sans-serif`;
    lines = wrap(ctx, (offer.name.trim() || "Produto em oferta").toUpperCase(), 640, 2);
  }
  ctx.shadowColor = "rgba(0,0,0,0.35)"; ctx.shadowBlur = 12; ctx.shadowOffsetY = 5;
  lines.forEach((line, i) => ctx.fillText(line, W / 2, 330 + i * (size + 8)));
  ctx.restore();

  // photo / emoji
  const photoY = 470;
  const photoH = 330;
  const bounce = 1 + Math.sin(t * Math.PI * 2) * 0.012;
  const pop = easeOutBack(Math.min(1, local * 2.6));
  ctx.save();
  ctx.translate(W / 2, photoY + photoH / 2);
  ctx.scale(Math.max(0.01, pop * bounce), Math.max(0.01, pop * bounce));
  ctx.translate(-W / 2, -(photoY + photoH / 2));
  const img = offer.photo ? state.images.get(offer.id) : undefined;
  if (img && offer.photoMode === "cutout") {
    ctx.shadowColor = "rgba(0,0,0,0.45)"; ctx.shadowBlur = 34; ctx.shadowOffsetY = 18;
    const scale = Math.min(560 / img.width, photoH / img.height);
    const dw = img.width * scale; const dh = img.height * scale;
    ctx.drawImage(img, W / 2 - dw / 2, photoY + (photoH - dh) / 2, dw, dh);
  } else if (img) {
    ctx.shadowColor = "rgba(0,0,0,0.4)"; ctx.shadowBlur = 30; ctx.shadowOffsetY = 14;
    rr(ctx, 90, photoY, 540, photoH, 36);
    ctx.fillStyle = "#FFFFFF"; ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.save();
    rr(ctx, 90, photoY, 540, photoH, 36); ctx.clip();
    const scale = Math.max(540 / img.width, photoH / img.height);
    const dw = img.width * scale; const dh = img.height * scale;
    ctx.drawImage(img, W / 2 - dw / 2, photoY + (photoH - dh) / 2, dw, dh);
    ctx.restore();
    ctx.strokeStyle = "rgba(255,255,255,0.9)"; ctx.lineWidth = 5;
    rr(ctx, 90, photoY, 540, photoH, 36); ctx.stroke();
  } else {
    ctx.fillStyle = "rgba(255,255,255,0.14)";
    ctx.beginPath(); ctx.arc(W / 2, photoY + photoH / 2, 168, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = theme.accent; ctx.lineWidth = 6; ctx.setLineDash([16, 12]);
    ctx.beginPath(); ctx.arc(W / 2, photoY + photoH / 2, 168, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = "190px sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(niche.emoji, W / 2, photoY + photoH / 2 + 8);
  }
  ctx.restore();

  // seal
  const sealText = state.design.seal.trim() || "SÓ HOJE";
  const sealPop = easeOutBack(Math.min(1, Math.max(0, local * 3 - 0.35)));
  if (sealPop > 0.01) {
    ctx.save();
    ctx.translate(592, 452);
    ctx.scale(sealPop, sealPop);
    ctx.translate(-592, -452);
    starburst(ctx, 592, 452, 104, t * 0.5, theme.accent);
    ctx.fillStyle = theme.accentText;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.font = `900 30px Archivo, sans-serif`;
    const sealLines = wrap(ctx, sealText.toUpperCase(), 132, 3);
    sealLines.forEach((line, i) => ctx.fillText(line, 592, 452 + (i - (sealLines.length - 1) / 2) * 34));
    ctx.restore();
  }
  const pct = discountPct(offer);
  if (pct > 0) {
    ctx.save();
    ctx.translate(128, 452);
    ctx.rotate(-0.18 + Math.sin(t * Math.PI * 4) * 0.03);
    ctx.fillStyle = "#E63B2E";
    ctx.shadowColor = "rgba(0,0,0,0.35)"; ctx.shadowBlur = 16; ctx.shadowOffsetY = 6;
    rr(ctx, -86, -46, 172, 92, 20); ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.fillStyle = "#FFFFFF";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.font = `400 46px "Archivo Black", Archivo, sans-serif`;
    ctx.fillText(`-${pct}%`, 0, -12);
    ctx.font = "900 24px Archivo, sans-serif";
    ctx.fillText("OFF", 0, 28);
    ctx.restore();
  }

  // price
  const pricePop = easeOutBack(Math.min(1, Math.max(0, local * 2.8 - 0.25)));
  if (offer.price.trim()) {
    drawPriceTag(ctx, state, offer, W / 2, 920, Math.max(0.01, pricePop));
  } else if (offer.callout.trim()) {
    ctx.save();
    ctx.fillStyle = theme.text;
    ctx.font = "900 44px Archivo, sans-serif";
    ctx.textAlign = "center";
    wrap(ctx, offer.callout.trim(), 620, 2).forEach((l, i) => ctx.fillText(l, W / 2, 900 + i * 52));
    ctx.restore();
  }
  if (state.design.validity.trim()) {
    ctx.save();
    ctx.fillStyle = theme.text;
    ctx.globalAlpha = 0.95;
    ctx.font = "800 30px Archivo, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`⏰ ${state.design.validity.trim()}`, W / 2, 1044);
    ctx.restore();
  }
  drawFooter(ctx, state);
}

function drawOpening(ctx: CanvasRenderingContext2D, state: SceneState, local: number) {
  const theme = themeById(state.design.theme);
  const niche = nicheById(state.profile.niche);
  const pop = easeOutBack(Math.min(1, local * 2.4));
  ctx.save();
  ctx.translate(W / 2, 430);
  ctx.scale(Math.max(0.01, pop), Math.max(0.01, pop));
  ctx.font = "230px sans-serif";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(niche.emoji, 0, 0);
  ctx.restore();
  drawHeader(ctx, state, Math.min(1, local * 3));
  ctx.save();
  ctx.fillStyle = theme.text;
  ctx.textAlign = "center";
  ctx.font = `400 58px "Archivo Black", Archivo, sans-serif`;
  const lines = wrap(ctx, niche.hook.toUpperCase(), 630, 3);
  lines.forEach((l, i) => ctx.fillText(l, W / 2, 640 + i * 70));
  ctx.font = "800 36px Archivo, sans-serif";
  ctx.fillStyle = theme.accent;
  ctx.fillText("Confira as ofertas 👇", W / 2, 640 + lines.length * 70 + 30);
  ctx.restore();
  drawValidityPill(ctx, state, 1010);
  drawFooter(ctx, state);
}

function drawValidityPill(ctx: CanvasRenderingContext2D, state: SceneState, cy: number) {
  const label = validityLabel(state.design.validityStart, state.design.validityEnd) || state.design.validity.trim();
  if (!label) return;
  ctx.save();
  ctx.font = "900 36px Archivo, sans-serif";
  const text = `⏰ ${label}`;
  const w = Math.min(660, ctx.measureText(text).width + 64);
  ctx.fillStyle = "#E63B2E";
  ctx.shadowColor = "rgba(0,0,0,0.35)"; ctx.shadowBlur = 16; ctx.shadowOffsetY = 6;
  rr(ctx, W / 2 - w / 2, cy - 36, w, 72, 36); ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.fillStyle = "#FFFFFF";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  let size = 36;
  while (ctx.measureText(text).width > w - 40 && size > 22) {
    size -= 2;
    ctx.font = `900 ${size}px Archivo, sans-serif`;
  }
  ctx.fillText(text, W / 2, cy + 2);
  ctx.restore();
}

function drawClosing(ctx: CanvasRenderingContext2D, state: SceneState, local: number, t: number) {
  const theme = themeById(state.design.theme);
  drawHeader(ctx, state, 1);
  const pop = easeOutBack(Math.min(1, local * 2.6));
  ctx.save();
  ctx.translate(W / 2, 520);
  ctx.scale(Math.max(0.01, pop), Math.max(0.01, pop));
  ctx.fillStyle = theme.text;
  ctx.textAlign = "center";
  ctx.font = `400 72px "Archivo Black", Archivo, sans-serif`;
  wrap(ctx, "NÃO PERDE TEMPO!", 640, 2).forEach((l, i) => ctx.fillText(l, 0, -60 + i * 84));
  ctx.font = "800 40px Archivo, sans-serif";
  ctx.fillStyle = theme.accent;
  const cta = nicheById(state.profile.niche).cta;
  wrap(ctx, cta, 620, 3).forEach((l, i) => ctx.fillText(l, 0, 130 + i * 52));
  ctx.restore();
  starburst(ctx, 592, 380, 96, t * 0.6, theme.accent);
  ctx.save();
  ctx.fillStyle = theme.accentText;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.font = "900 29px Archivo, sans-serif";
  wrap(ctx, (state.design.seal.trim() || "SÓ HOJE").toUpperCase(), 124, 3)
    .forEach((l, i, a) => ctx.fillText(l, 592, 380 + (i - (a.length - 1) / 2) * 33));
  ctx.restore();
  if (state.profile.hours.trim()) {
    ctx.save();
    ctx.fillStyle = theme.text;
    ctx.font = "800 32px Archivo, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`🕐 ${state.profile.hours.trim()}`, W / 2, 838);
    ctx.restore();
  }
  drawValidityPill(ctx, state, 902);
  drawFooter(ctx, state, true);
}

function drawSubtitle(ctx: CanvasRenderingContext2D, state: SceneState, t01: number) {
  const words = state.script.trim().split(/\s+/).filter(Boolean);
  if (words.length < 4) return;
  const chunkSize = 6;
  const chunks: string[] = [];
  for (let i = 0; i < words.length; i += chunkSize) chunks.push(words.slice(i, i + chunkSize).join(" "));
  // A narração começa ~0,2s e termina antes do fechamento: sincroniza as
  // legendas com essa janela da fala dentro dos 10 segundos.
  const speechProgress = Math.min(1, Math.max(0, (t01 - 0.02) / 0.9));
  const idx = Math.min(chunks.length - 1, Math.floor(speechProgress * chunks.length));
  const text = chunks[idx] ?? "";
  ctx.save();
  ctx.font = "900 30px Archivo, sans-serif";
  const lines = wrap(ctx, text, 600, 2);
  const boxH = lines.length * 38 + 22;
  const boxBottom = 1136; // acima do botão de WhatsApp (1148)
  ctx.fillStyle = "rgba(0,0,0,0.72)";
  rr(ctx, 40, boxBottom - boxH, 640, boxH, 18); ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  lines.forEach((l, i) => ctx.fillText(l, W / 2, boxBottom - boxH + 11 + 19 + i * 38));
  ctx.restore();
}

function drawWatermark(ctx: CanvasRenderingContext2D) {
  ctx.save();
  ctx.globalAlpha = 0.75;
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  rr(ctx, W - 252, 268, 234, 40, 20); ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "800 23px Archivo, sans-serif";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText("OfertaFalada • Free", W - 135, 289);
  ctx.restore();
}

/** t01 = 0..1 progress through the whole video */
export function drawFrame(ctx: CanvasRenderingContext2D, w: number, h: number, state: SceneState, t01: number, withSubtitle = true) {
  const theme = themeById(state.design.theme);
  ctx.save();
  ctx.fillStyle = theme.bg2;
  ctx.fillRect(0, 0, w, h);
  const scale = Math.min(w / W, h / H);
  ctx.translate((w - W * scale) / 2, (h - H * scale) / 2);
  ctx.scale(scale, scale);
  ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();

  const offers = state.offers.filter((o) => o.name.trim() || o.price.trim());
  const list = offers.length ? offers : state.offers.slice(0, 1);
  const openEnd = 0.1;
  const closeStart = 0.85;
  drawBg(ctx, state, t01 * state.design.duration);
  if (t01 < openEnd) {
    drawOpening(ctx, state, t01 / openEnd);
  } else if (t01 >= closeStart) {
    drawClosing(ctx, state, (t01 - closeStart) / (1 - closeStart), t01 * state.design.duration);
  } else {
    const span = (closeStart - openEnd) / Math.max(1, list.length);
    const idx = Math.min(list.length - 1, Math.floor((t01 - openEnd) / span));
    const local = ((t01 - openEnd) - idx * span) / span;
    const offer = list[idx];
    if (offer) drawOfferScene(ctx, state, offer, local, t01 * state.design.duration);
    if (list.length > 1) {
      ctx.save();
      for (let i = 0; i < list.length; i++) {
        ctx.fillStyle = i === idx ? theme.accent : "rgba(255,255,255,0.45)";
        ctx.beginPath(); ctx.arc(W / 2 + (i - (list.length - 1) / 2) * 34, 300, i === idx ? 11 : 8, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
  }
  // shine sweep
  const shineX = ((t01 * 3) % 1.4) * (W + 600) - 300;
  ctx.save();
  ctx.globalAlpha = 0.08;
  ctx.fillStyle = "#FFFFFF";
  ctx.translate(shineX, 0);
  ctx.rotate(0.35);
  ctx.fillRect(-70, -300, 140, H + 600);
  ctx.restore();

  if (withSubtitle && t01 < closeStart) drawSubtitle(ctx, state, t01);
  if (state.watermark) drawWatermark(ctx);
  ctx.restore();
}

/** Static poster (encarte) with every offer listed */
export function drawPoster(ctx: CanvasRenderingContext2D, w: number, h: number, state: SceneState) {
  const theme = themeById(state.design.theme);
  ctx.save();
  ctx.fillStyle = theme.bg2;
  ctx.fillRect(0, 0, w, h);
  const scale = Math.min(w / W, h / H);
  ctx.translate((w - W * scale) / 2, (h - H * scale) / 2);
  ctx.scale(scale, scale);
  ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
  drawBg(ctx, state, 0);
  drawHeader(ctx, state, 1);

  const offers = state.offers.filter((o) => o.name.trim() || o.price.trim());
  const list = (offers.length ? offers : state.offers.slice(0, 1)).slice(0, 6);
  const top = 300;
  const avail = 790;
  const rowH = Math.min(190, avail / Math.max(1, list.length));
  list.forEach((offer, i) => {
    const y = top + i * rowH;
    ctx.save();
    ctx.fillStyle = "rgba(255,255,255,0.96)";
    ctx.shadowColor = "rgba(0,0,0,0.3)"; ctx.shadowBlur = 16; ctx.shadowOffsetY = 6;
    rr(ctx, 44, y, 632, rowH - 18, 26); ctx.fill();
    ctx.shadowColor = "transparent";
    const img = offer.photo ? state.images.get(offer.id) : undefined;
    const thumb = rowH - 42;
    if (img) {
      ctx.save();
      rr(ctx, 62, y + 12, thumb, thumb, 18); ctx.clip();
      const s = Math.max(thumb / img.width, thumb / img.height);
      ctx.drawImage(img, 62 + (thumb - img.width * s) / 2, y + 12 + (thumb - img.height * s) / 2, img.width * s, img.height * s);
      ctx.restore();
    } else {
      ctx.font = `${Math.min(84, thumb)}px sans-serif`;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(nicheById(state.profile.niche).emoji, 62 + thumb / 2, y + rowH / 2 - 6);
    }
    ctx.fillStyle = "#1A1A1A";
    ctx.textAlign = "left"; ctx.textBaseline = "middle";
    ctx.font = `900 ${rowH > 150 ? 40 : 34}px Archivo, sans-serif`;
    const nameLines = wrap(ctx, offer.name.trim().toUpperCase() || "OFERTA", 632 - thumb - 230, 2);
    nameLines.forEach((l, li) => ctx.fillText(l, 84 + thumb, y + rowH / 2 - 16 + (li - (nameLines.length - 1) / 2) * 42));
    if (discountPct(offer) > 0) {
      ctx.fillStyle = "#E63B2E";
      ctx.font = "900 27px Archivo, sans-serif";
      ctx.fillText(`-${discountPct(offer)}% OFF`, 84 + thumb, y + rowH - 44);
    }
    // price pill
    ctx.fillStyle = theme.priceBg;
    rr(ctx, 676 - 196, y + rowH / 2 - 52, 196, 86, 18); ctx.fill();
    ctx.fillStyle = theme.priceText;
    ctx.textAlign = "center";
    ctx.font = `400 ${rowH > 150 ? 44 : 38}px "Archivo Black", Archivo, sans-serif`;
    ctx.fillText(`R$ ${formatPrice(offer.price) || "—"}`, 676 - 98, y + rowH / 2 - 22);
    ctx.font = "800 24px Archivo, sans-serif";
    ctx.fillText(`/${offer.unit}`, 676 - 98, y + rowH / 2 + 16);
    ctx.restore();
  });

  if (state.design.validity.trim()) {
    ctx.save();
    ctx.fillStyle = theme.text;
    ctx.font = "800 30px Archivo, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`⏰ ${state.design.validity.trim()}`, W / 2, 1118);
    ctx.restore();
  }
  drawFooter(ctx, state);
  if (state.watermark) drawWatermark(ctx);
  ctx.restore();
}
