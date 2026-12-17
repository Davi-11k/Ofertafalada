"use client";
import { useState } from "react";
import { Play } from "lucide-react";

export default function VslPlayer() {
  const [src, setSrc] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  async function play() {
    setLoading(true);
    const mod = await import("@/lib/vsl");
    setSrc(mod.VSL_VIDEO);
    setLoading(false);
  }
  if (src) {
    return (
      <video
        src={src}
        controls
        autoPlay
        playsInline
        className="mx-auto mt-12 aspect-video w-full max-w-3xl rounded-[28px] bg-black shadow-2xl ring-1 ring-black/10"
      />
    );
  }
  return (
    <button
      onClick={play}
      className="relative mx-auto mt-12 flex aspect-video w-full max-w-3xl flex-col items-center justify-center gap-4 overflow-hidden rounded-[28px] shadow-2xl ring-1 ring-black/10"
      style={{ background: "#062E25" }}
      aria-label="Assistir ao vídeo de apresentação"
    >
      <span className="flex h-20 w-20 items-center justify-center rounded-full shadow-lg" style={{ background: "#C3F54A", color: "#062E25" }}>
        <Play size={36} fill="currentColor" />
      </span>
      <span className="font-display text-2xl font-semibold text-white sm:text-3xl">
        {loading ? "Carregando…" : <>Assista: <em style={{ color: "#C3F54A" }}>38 segundos</em></>}
      </span>
      <span className="px-6 text-center font-medium" style={{ color: "#C9D8CE" }}>
        Veja como o OfertaFalada transforma seu encarte em vídeo narrado.
      </span>
    </button>
  );
}
