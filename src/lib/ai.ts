import { createHash, randomUUID } from "node:crypto";
import WebSocket from "ws";
import { HttpError } from "./auth";

/**
 * IA do produto, tudo por variável de ambiente (nenhuma chave no código):
 *   Leitura do folheto: AI_PROVIDER=gemini (padrão) | openai
 *     O Gemini é responsável ÚNICA E EXCLUSIVAMENTE por ler o folheto
 *     (produtos, preços e validade).
 *   Locutor:            TTS_PROVIDER=edge (padrão) | azure | gemini |
 *                       elevenlabs | openai
 *     Padrão: vozes brasileiras da Microsoft pelo serviço gratuito de
 *     leitura do Edge, sem conta e sem chave.
 */

export interface FlyerOffer {
  name: string;
  brand: string;
  unit: string;
  price: string;
  oldPrice: string;
  confidence: "alta" | "baixa";
  imageIndex: number;
  bbox: { x: number; y: number; w: number; h: number } | null;
}

export interface FlyerResult {
  shopName: string;
  whatsapp: string;
  campaignTitle: string;
  validityText: string;
  validityStart: string;
  validityEnd: string;
  conditions: string;
  offers: FlyerOffer[];
}

export interface FlyerImage {
  dataBase64: string;
  mimeType: "image/jpeg" | "image/png" | "image/webp";
}

function flyerPrompt(today: string): string {
  return [
    "Você está lendo um folheto/encarte de ofertas de um comércio brasileiro (mercado, açougue, cardápio digital etc.), enviado como imagem(ns).",
    `Hoje é ${today}.`,
    "Extraia SOMENTE o que estiver legível nas imagens. Nunca invente produto, preço, data ou nome: campo ilegível ou ausente fica como string vazia.",
    "- shopName: nome do comércio, se aparecer.",
    "- whatsapp: telefone/WhatsApp do comércio, se aparecer (como está escrito).",
    "- campaignTitle: título da campanha (ex.: 'Ofertas da Semana', 'Quinta da Carne'), se aparecer.",
    "- validityText: o período de validade exatamente como está escrito no folheto (ex.: 'Válido de 18/12 a 21/12/2026').",
    "- validityStart e validityEnd: datas de início e fim da promoção no formato AAAA-MM-DD. Se o folheto mostrar só dia/mês sem ano, use o ano que faz sentido perto de hoje. Se mostrar só um dia ('só hoje', 'válido dia 21'), preencha start e end com esse dia. Se não houver data legível, deixe vazio.",
    "- conditions: condições escritas no folheto (ex.: 'enquanto durarem os estoques', 'limite de 5 por cliente'), resumidas em uma frase curta. Vazio se não houver.",
    "- offers: TODAS as ofertas legíveis. Para cada uma: name (produto/serviço, sem a marca), brand (marca/variação, ex.: '5kg', 'Tipo 1', ou vazio), unit (kg, un, pct, L, cx, dúzia etc.; 'un' se não estiver claro), price (preço atual só com números e vírgula, ex.: '21,90'; vazio se ilegível), oldPrice (preço antigo 'de', mesmo formato, ou vazio), confidence ('alta' se nome e preço estão nítidos; 'baixa' se algo está borrado, cortado ou ambíguo), imageIndex (índice da imagem onde a oferta aparece, começando em 0) e bbox (retângulo da FOTO do produto naquela imagem, em coordenadas de 0 a 1000 relativas à largura/altura da imagem; null se não houver foto do produto ou não der para localizar).",
    "Preços em folheto brasileiro costumam vir como 'R$ 9,99', '9,99 kg' ou com centavos grandes ao lado do real — junte real e centavos corretamente.",
    "Não inclua ofertas repetidas da mesma imagem. Não traduza nomes de produtos.",
    "Responda somente com o JSON no formato pedido.",
  ].join("\n");
}

const FLYER_SCHEMA = {
  type: "object",
  properties: {
    shopName: { type: "string" },
    whatsapp: { type: "string" },
    campaignTitle: { type: "string" },
    validityText: { type: "string" },
    validityStart: { type: "string" },
    validityEnd: { type: "string" },
    conditions: { type: "string" },
    offers: {
      type: "array",
      items: {
        type: "object",
        properties: {
          name: { type: "string" },
          brand: { type: "string" },
          unit: { type: "string" },
          price: { type: "string" },
          oldPrice: { type: "string" },
          confidence: { type: "string", enum: ["alta", "baixa"] },
          imageIndex: { type: "integer" },
          bbox: {
            type: ["object", "null"],
            properties: {
              x: { type: "number" }, y: { type: "number" },
              w: { type: "number" }, h: { type: "number" },
            },
            required: ["x", "y", "w", "h"],
            additionalProperties: false,
          },
        },
        required: ["name", "brand", "unit", "price", "oldPrice", "confidence", "imageIndex", "bbox"],
        additionalProperties: false,
      },
    },
  },
  required: ["shopName", "whatsapp", "campaignTitle", "validityText", "validityStart", "validityEnd", "conditions", "offers"],
  additionalProperties: false,
} as const;

/** Schema no formato do Gemini (tipos em maiúsculas, sem additionalProperties). */
function geminiSchema(): unknown {
  const convert = (node: unknown): unknown => {
    if (Array.isArray(node)) return node.map(convert);
    if (node && typeof node === "object") {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
        if (k === "additionalProperties") continue;
        if (k === "type") {
          const types = Array.isArray(v) ? v : [v];
          const main = types.find((t) => t !== "null") as string;
          out.type = main.toUpperCase();
          if (types.includes("null")) out.nullable = true;
        } else {
          out[k] = convert(v);
        }
      }
      return out;
    }
    return node;
  };
  return convert(FLYER_SCHEMA);
}

function sanitizeFlyer(raw: unknown): FlyerResult {
  const r = (raw ?? {}) as Partial<FlyerResult>;
  const str = (v: unknown) => (typeof v === "string" ? v.slice(0, 300) : "");
  const date = (v: unknown) =>
    typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "";
  const offers = Array.isArray(r.offers) ? r.offers.slice(0, 40) : [];
  return {
    shopName: str(r.shopName),
    whatsapp: str(r.whatsapp),
    campaignTitle: str(r.campaignTitle),
    validityText: str(r.validityText),
    validityStart: date(r.validityStart),
    validityEnd: date(r.validityEnd),
    conditions: str(r.conditions),
    offers: offers.map((o) => {
      const offer = (o ?? {}) as Partial<FlyerOffer>;
      const bbox = offer.bbox;
      const num = (v: unknown) =>
        typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.min(1000, v)) : 0;
      return {
        name: str(offer.name),
        brand: str(offer.brand),
        unit: str(offer.unit) || "un",
        price: str(offer.price),
        oldPrice: str(offer.oldPrice),
        confidence: offer.confidence === "baixa" ? "baixa" : "alta",
        imageIndex: Math.max(0, Math.floor(Number(offer.imageIndex) || 0)),
        bbox: bbox
          ? { x: num(bbox.x), y: num(bbox.y), w: num(bbox.w), h: num(bbox.h) }
          : null,
      } satisfies FlyerOffer;
    }),
  };
}

async function readFlyerGemini(images: FlyerImage[], today: string): Promise<FlyerResult> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new HttpError(503, "Leitura de folheto não configurada: falta GEMINI_API_KEY.");
  const model = process.env.GEMINI_VISION_MODEL || "gemini-2.5-flash";
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [{
          parts: [
            { text: flyerPrompt(today) },
            ...images.flatMap((img, i) => [
              { text: `Página ${i + 1} do folheto (imageIndex ${i})` },
              { inline_data: { mime_type: img.mimeType, data: img.dataBase64 } },
            ]),
          ],
        }],
        generationConfig: {
          responseMimeType: "application/json",
          responseSchema: geminiSchema(),
          temperature: 0.1,
        },
      }),
    },
  );
  if (!res.ok) {
    console.error("Gemini vision", res.status, await res.text().catch(() => ""));
    throw new HttpError(502, "A leitura do folheto falhou agora. Tente de novo ou cadastre as ofertas manualmente.");
  }
  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
  try {
    return sanitizeFlyer(JSON.parse(text));
  } catch {
    throw new HttpError(502, "Não consegui entender a leitura do folheto. Tente uma foto mais nítida.");
  }
}

async function readFlyerOpenAI(images: FlyerImage[], today: string): Promise<FlyerResult> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new HttpError(503, "Leitura de folheto não configurada: falta OPENAI_API_KEY.");
  const model = process.env.OPENAI_VISION_MODEL || "gpt-4o-mini";
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model,
      temperature: 0.1,
      messages: [{
        role: "user",
        content: [
          { type: "text", text: flyerPrompt(today) },
          ...images.flatMap((img, i) => [
            { type: "text", text: `Página ${i + 1} do folheto (imageIndex ${i})` },
            { type: "image_url", image_url: { url: `data:${img.mimeType};base64,${img.dataBase64}` } },
          ]),
        ],
      }],
      response_format: {
        type: "json_schema",
        json_schema: { name: "folheto", strict: true, schema: FLYER_SCHEMA },
      },
    }),
  });
  if (!res.ok) {
    console.error("OpenAI vision", res.status, await res.text().catch(() => ""));
    throw new HttpError(502, "A leitura do folheto falhou agora. Tente de novo ou cadastre as ofertas manualmente.");
  }
  const data = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  try {
    return sanitizeFlyer(JSON.parse(data.choices?.[0]?.message?.content ?? "{}"));
  } catch {
    throw new HttpError(502, "Não consegui entender a leitura do folheto. Tente uma foto mais nítida.");
  }
}

export async function readFlyer(images: FlyerImage[], today: string): Promise<FlyerResult> {
  const provider = (process.env.AI_PROVIDER || "gemini").toLowerCase();
  return provider === "openai"
    ? readFlyerOpenAI(images, today)
    : readFlyerGemini(images, today);
}

// ---------------------------------------------------------------------------
// Locutor (TTS): 5 estilos de voz pt-BR
// ---------------------------------------------------------------------------
export type VoiceStyle = "animado" | "direto" | "serio" | "empolgado" | "calmo";
export const VOICE_STYLE_IDS: VoiceStyle[] = ["animado", "direto", "serio", "empolgado", "calmo"];

const STYLE_INSTRUCTION: Record<VoiceStyle, string> = {
  animado: "locutor brasileiro animado de oferta de mercado, ritmo rápido e alegre",
  direto: "locutora brasileira direta e clara, ritmo ágil e confiante",
  serio: "locutor brasileiro sério e confiável, ritmo firme",
  empolgado: "locutor brasileiro muito empolgado, como propaganda de liquidação, ritmo bem rápido",
  calmo: "locutor brasileiro calmo e premium, ritmo tranquilo e elegante",
};

export interface NarrationAudio {
  bytes: Buffer;
  contentType: string;
  extension: string;
}

/** Embrulha PCM 16-bit mono (formato que o Gemini devolve) num arquivo WAV. */
function pcmToWav(pcm: Buffer, sampleRate = 24000): Buffer {
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

async function ttsGemini(script: string, style: VoiceStyle): Promise<NarrationAudio> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new HttpError(503, "Locutor não configurado: falta GEMINI_API_KEY.");
  const model = process.env.GEMINI_TTS_MODEL || "gemini-2.5-flash-preview-tts";
  const voices: Record<VoiceStyle, string> = {
    animado: "Puck",
    direto: "Kore",
    serio: "Charon",
    empolgado: "Fenrir",
    calmo: "Algieba",
  };
  const prompt =
    `Fale em português brasileiro, como ${STYLE_INSTRUCTION[style]}. ` +
    `Leia exatamente este texto, sem acrescentar nem tirar nada: ${script}`;
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: voices[style] } },
          },
        },
      }),
    },
  );
  if (!res.ok) {
    console.error("Gemini TTS", res.status, await res.text().catch(() => ""));
    throw new HttpError(502, "Não consegui gerar a voz do locutor agora. Toque em tentar de novo.");
  }
  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { inlineData?: { data?: string; mimeType?: string } }[] } }[];
  };
  const inline = data.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data)?.inlineData;
  if (!inline?.data) {
    throw new HttpError(502, "Não consegui gerar a voz do locutor agora. Toque em tentar de novo.");
  }
  const raw = Buffer.from(inline.data, "base64");
  const rateMatch = /rate=(\d+)/.exec(inline.mimeType ?? "");
  const rate = rateMatch ? Number(rateMatch[1]) : 24000;
  return { bytes: pcmToWav(raw, rate), contentType: "audio/wav", extension: "wav" };
}

async function ttsElevenLabs(script: string, style: VoiceStyle): Promise<NarrationAudio> {
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) throw new HttpError(503, "Locutor não configurado: falta ELEVENLABS_API_KEY.");
  const ids = (process.env.ELEVENLABS_VOICE_IDS ?? "").split(",").map((s) => s.trim());
  const voiceId = ids[VOICE_STYLE_IDS.indexOf(style)] || ids[0];
  if (!voiceId) {
    throw new HttpError(503, "Locutor não configurado: falta ELEVENLABS_VOICE_IDS com os IDs das vozes.");
  }
  const model = process.env.ELEVENLABS_MODEL || "eleven_multilingual_v2";
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "xi-api-key": key },
    body: JSON.stringify({
      text: script,
      model_id: model,
      voice_settings: {
        stability: style === "calmo" ? 0.65 : 0.45,
        similarity_boost: 0.8,
        style: style === "empolgado" ? 0.7 : 0.35,
        use_speaker_boost: true,
        speed: style === "empolgado" ? 1.12 : style === "calmo" ? 0.95 : 1.05,
      },
    }),
  });
  if (!res.ok) {
    console.error("ElevenLabs TTS", res.status, await res.text().catch(() => ""));
    throw new HttpError(502, "Não consegui gerar a voz do locutor agora. Toque em tentar de novo.");
  }
  return {
    bytes: Buffer.from(await res.arrayBuffer()),
    contentType: "audio/mpeg",
    extension: "mp3",
  };
}

async function ttsOpenAI(script: string, style: VoiceStyle): Promise<NarrationAudio> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new HttpError(503, "Locutor não configurado: falta OPENAI_API_KEY.");
  const model = process.env.OPENAI_TTS_MODEL || "gpt-4o-mini-tts";
  const voices: Record<VoiceStyle, string> = {
    animado: "ash",
    direto: "coral",
    serio: "onyx",
    empolgado: "verse",
    calmo: "sage",
  };
  const res = await fetch("https://api.openai.com/v1/audio/speech", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model,
      voice: voices[style],
      input: script,
      instructions: `Fale em português brasileiro, como ${STYLE_INSTRUCTION[style]}.`,
      response_format: "mp3",
    }),
  });
  if (!res.ok) {
    console.error("OpenAI TTS", res.status, await res.text().catch(() => ""));
    throw new HttpError(502, "Não consegui gerar a voz do locutor agora. Toque em tentar de novo.");
  }
  return {
    bytes: Buffer.from(await res.arrayBuffer()),
    contentType: "audio/mpeg",
    extension: "mp3",
  };
}

/**
 * Voz do locutor: Microsoft Azure Speech (camada gratuita de 500 mil
 * caracteres/mês). O Gemini fica só com a leitura do folheto.
 */
async function ttsAzure(script: string, style: VoiceStyle): Promise<NarrationAudio> {
  const key = process.env.AZURE_SPEECH_KEY;
  const region = process.env.AZURE_SPEECH_REGION || "brazilsouth";
  if (!key) throw new HttpError(503, "Locutor não configurado: falta AZURE_SPEECH_KEY.");
  const voices: Record<VoiceStyle, { name: string; rate: string; pitch: string }> = {
    animado: { name: "pt-BR-AntonioNeural", rate: "+10%", pitch: "+4%" },
    direto: { name: "pt-BR-FranciscaNeural", rate: "+6%", pitch: "+0%" },
    serio: { name: "pt-BR-DonatoNeural", rate: "+2%", pitch: "-4%" },
    empolgado: { name: "pt-BR-AntonioNeural", rate: "+16%", pitch: "+8%" },
    calmo: { name: "pt-BR-ThalitaMultilingualNeural", rate: "-4%", pitch: "+0%" },
  };
  const v = voices[style];
  const escapeXml = (s: string) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&apos;");
  const ssml =
    `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="pt-BR">` +
    `<voice name="${v.name}"><prosody rate="${v.rate}" pitch="${v.pitch}">` +
    `${escapeXml(script)}</prosody></voice></speak>`;
  const res = await fetch(
    `https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/ssml+xml",
        "Ocp-Apim-Subscription-Key": key,
        "X-Microsoft-OutputFormat": "audio-24khz-96kbitrate-mono-mp3",
        "User-Agent": "OfertaFalada",
      },
      body: ssml,
    },
  );
  if (!res.ok) {
    console.error("Azure TTS", res.status, await res.text().catch(() => ""));
    throw new HttpError(502, "Não consegui gerar a voz do locutor agora. Toque em tentar de novo.");
  }
  return {
    bytes: Buffer.from(await res.arrayBuffer()),
    contentType: "audio/mpeg",
    extension: "mp3",
  };
}

/**
 * Voz do locutor: vozes brasileiras da Microsoft pelo serviço gratuito de
 * leitura em voz alta do Edge — sem conta Azure e sem chave (decisão do
 * David). É um caminho não-oficial: se a Microsoft mudar as regras,
 * TTS_PROVIDER=azure volta para a Azure Speech oficial com chave.
 */
const EDGE_TRUSTED_TOKEN = "6A5AA1D4EAFF4E9FB37E23D68491D6F4";
const EDGE_CHROMIUM_VERSION = "143.0.3650.75";

function edgeSecMsGec(): string {
  // SHA-256 do horário Windows (ticks de 100ns, arredondado a 5 minutos)
  // concatenado com o token público do cliente Edge.
  let ticks = Date.now() / 1000 + 11644473600;
  ticks -= ticks % 300;
  const ticksInt = BigInt(Math.round(ticks)) * BigInt(10_000_000);
  return createHash("sha256")
    .update(`${ticksInt.toString()}${EDGE_TRUSTED_TOKEN}`)
    .digest("hex")
    .toUpperCase();
}

async function ttsEdgeOnce(
  script: string,
  style: VoiceStyle,
  endpoint: "bing" | "msedge",
): Promise<NarrationAudio> {
  const voices: Record<VoiceStyle, { name: string; rate: string; pitch: string }> = {
    animado: { name: "pt-BR-AntonioNeural", rate: "+10%", pitch: "+4Hz" },
    direto: { name: "pt-BR-FranciscaNeural", rate: "+6%", pitch: "+0Hz" },
    serio: { name: "pt-BR-DonatoNeural", rate: "+2%", pitch: "-6Hz" },
    empolgado: { name: "pt-BR-AntonioNeural", rate: "+16%", pitch: "+10Hz" },
    calmo: { name: "pt-BR-ThalitaMultilingualNeural", rate: "-4%", pitch: "+0Hz" },
  };
  const v = voices[style];
  const escapeXml = (s: string) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&apos;");
  const connectionId = randomUUID().replace(/-/g, "");
  const gec = edgeSecMsGec();
  const url =
    endpoint === "bing"
      ? `wss://speech.platform.bing.com/consumer/speech/synthesize/readaloud/edge/v1?TrustedClientToken=${EDGE_TRUSTED_TOKEN}&ConnectionId=${connectionId}&Sec-MS-GEC=${gec}&Sec-MS-GEC-Version=1-${EDGE_CHROMIUM_VERSION}`
      : `wss://api.msedgeservices.com/tts/cognitiveservices/websocket/v1?Ocp-Apim-Subscription-Key=${EDGE_TRUSTED_TOKEN}&ConnectionId=${connectionId}&Sec-MS-GEC=${gec}&Sec-MS-GEC-Version=1-${EDGE_CHROMIUM_VERSION}`;
  const timestamp = new Date().toUTCString();
  const config =
    `X-Timestamp:${timestamp}\r\nContent-Type:application/json; charset=utf-8\r\nPath:speech.config\r\n\r\n` +
    JSON.stringify({
      context: {
        synthesis: {
          audio: {
            metadataoptions: { sentenceBoundaryEnabled: false, wordBoundaryEnabled: false },
            outputFormat: "audio-24khz-48kbitrate-mono-mp3",
          },
        },
      },
    });
  const ssml =
    `X-RequestId:${connectionId}\r\nContent-Type:application/ssml+xml\r\nX-Timestamp:${timestamp}Z\r\nPath:ssml\r\n\r\n` +
    `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="pt-BR">` +
    `<voice name="${v.name}"><prosody rate="${v.rate}" pitch="${v.pitch}">` +
    `${escapeXml(script)}</prosody></voice></speak>`;

  return new Promise<NarrationAudio>((resolve, reject) => {
    const chunks: Buffer[] = [];
    const ws = new WebSocket(url, {
      headers: {
        Origin: "chrome-extension://jdiccldimpdaibmpdkjnbmckianbfold",
        "User-Agent":
          `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) ` +
          `Chrome/${EDGE_CHROMIUM_VERSION.split(".")[0]}.0.0.0 Safari/537.36 Edg/${EDGE_CHROMIUM_VERSION.split(".")[0]}.0.0.0`,
        Pragma: "no-cache",
        "Cache-Control": "no-cache",
        "Accept-Language": "pt-BR,pt;q=0.9",
        Cookie: `muid=${randomUUID().replace(/-/g, "").toUpperCase()};`,
      },
    });
    const timer = setTimeout(() => {
      ws.terminate();
      reject(new Error("edge tts timeout"));
    }, 30_000);
    ws.on("open", () => {
      ws.send(config);
      ws.send(ssml);
    });
    ws.on("message", (data: Buffer, isBinary: boolean) => {
      if (isBinary) {
        // Quadro binário: 2 bytes de tamanho do cabeçalho + cabeçalho + áudio.
        const headerLen = data.readUInt16BE(0);
        chunks.push(data.subarray(2 + headerLen));
      } else if (data.toString().includes("Path:turn.end")) {
        clearTimeout(timer);
        ws.close();
        const bytes = Buffer.concat(chunks);
        if (bytes.length === 0) reject(new Error("edge tts empty audio"));
        else resolve({ bytes, contentType: "audio/mpeg", extension: "mp3" });
      }
    });
    ws.on("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });
    ws.on("close", () => {
      clearTimeout(timer);
      if (chunks.length > 0) {
        resolve({
          bytes: Buffer.concat(chunks),
          contentType: "audio/mpeg",
          extension: "mp3",
        });
      }
    });
  });
}

async function ttsEdge(script: string, style: VoiceStyle): Promise<NarrationAudio> {
  try {
    return await ttsEdgeOnce(script, style, "bing");
  } catch (e) {
    console.error("Edge TTS (bing)", e instanceof Error ? e.message : e);
  }
  try {
    return await ttsEdgeOnce(script, style, "msedge");
  } catch (e) {
    console.error("Edge TTS (msedge)", e instanceof Error ? e.message : e);
    throw new HttpError(502, "Não consegui gerar a voz do locutor agora. Toque em tentar de novo.");
  }
}

export async function synthesizeNarration(
  script: string,
  style: VoiceStyle,
): Promise<NarrationAudio> {
  const provider = (process.env.TTS_PROVIDER || "edge").toLowerCase();
  if (provider === "elevenlabs") return ttsElevenLabs(script, style);
  if (provider === "openai") return ttsOpenAI(script, style);
  if (provider === "gemini") return ttsGemini(script, style);
  if (provider === "azure") return ttsAzure(script, style);
  return ttsEdge(script, style);
}
