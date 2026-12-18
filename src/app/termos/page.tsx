import Link from "next/link";
export default function Termos() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12">
      <Link href="/" className="font-display text-2xl">ofertafalada.</Link>
      <h1 className="mt-8 font-display text-4xl">Termos de Uso</h1>
      <div className="mt-6 space-y-4 leading-relaxed">
        <p>O OfertaFalada é um serviço para comércios criarem vídeos de ofertas narrados a partir de folhetos e ofertas cadastradas. O uso do estúdio exige plano ativo: Teste de 24 horas, PRO ou Premium.</p>
        <p>Você é responsável pelas ofertas, preços e informações que publica, e por ter direito de usar as imagens enviadas. Confira sempre preços e validade antes de divulgar o vídeo.</p>
        <p>Os limites de vídeos de cada plano são os descritos na página de planos. O Teste de 24 horas pode ser contratado uma única vez por conta.</p>
        <p>Podemos suspender contas que usem o serviço de forma abusiva ou ilegal. Assinaturas podem ser canceladas a qualquer momento, valendo até o fim do período já pago.</p>
        <p>Última atualização: 17 de dezembro de 2026.</p>
      </div>
    </main>
  );
}
