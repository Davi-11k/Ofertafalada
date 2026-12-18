import Link from "next/link";
export default function Privacidade() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12">
      <Link href="/" className="font-display text-2xl">ofertafalada.</Link>
      <h1 className="mt-8 font-display text-4xl">Política de Privacidade</h1>
      <div className="mt-6 space-y-4 leading-relaxed">
        <p>O OfertaFalada coleta apenas os dados necessários para o funcionamento do serviço: nome, e-mail (inclusive via login com Google), dados do comércio cadastrado, ofertas e folhetos enviados para leitura, e registros de uso e assinatura.</p>
        <p>Esses dados são usados para autenticar sua conta, identificar seu plano, gerar seus vídeos de ofertas e prestar suporte. Não vendemos seus dados pessoais.</p>
        <p>Utilizamos provedores de infraestrutura e pagamento (hospedagem, banco de dados, leitura de folheto, voz e checkout) que processam dados somente para executar o serviço.</p>
        <p>Você pode solicitar acesso, correção ou exclusão dos seus dados pelo e-mail de suporte informado no site. Ao excluir a conta, seus dados pessoais são removidos, exceto registros que a lei exija manter.</p>
        <p>Última atualização: 17 de dezembro de 2026.</p>
      </div>
    </main>
  );
}
