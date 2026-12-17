# OfertaFalada — pacote para colocar no ar

Micro SaaS de vídeos de ofertas narrados para comércios: o cliente envia o
**folheto pronto** (o encarte/cardápio que já manda no WhatsApp), a IA lê
ofertas, preços e validade, e sai um **vídeo de 10 segundos com locutor de
IA gravado dentro do arquivo**, pronto para o Status do WhatsApp e o
Instagram Reels. Também monta oferta por oferta, com foto e tirar fundo
branco, até 6 ofertas por vídeo, 24 ramos, 8 temas, campanhas, selos,
formatos 9:16 / 1:1 / 4:5 / 16:9, encarte PNG, legenda e texto de
transmissão prontos, catálogo, calendário semanal e histórico.

Este pacote é **código seu, independente**: Next.js (App Router, TypeScript,
Tailwind) + Supabase (banco, login e arquivos) + Vercel (site no ar) +
Kiwify (pagamento) + API de IA (leitura do folheto e locutor). Começa no
**plano gratuito do Supabase**, otimizado para caber nele.

## Planos vendidos (sem plano gratuito)

| Plano | Preço | O que libera |
|---|---|---|
| **Teste 24 horas** | **R$ 30** (pagamento único) | Acesso completo por 24 horas corridas a partir da ativação, **apenas 3 vídeos**, 1 comércio, sem marca d'água. **Uma única vez por conta**: ao vencer o tempo ou esgotar os 3 vídeos, não dá para comprar o teste de novo — só PRO ou Premium. |
| **PRO** | **R$ 70/mês** | Até **90 vídeos/mês**, 1 comércio, tudo liberado, sem marca d'água. |
| **Premium** | **R$ 150/mês** | Até **300 vídeos/mês**, **até 3 comércios**, tudo liberado, sem marca d'água. |
| **Modo dono** | — | O e-mail em `OWNER_EMAIL` entra com acesso total e ilimitado, sem trava nenhuma. A trava é só para cliente. |

Sem plano ativo, o cliente cadastrado vê só a tela de planos e **não cria
vídeo**. Preços, links de checkout e limites são editáveis dentro do site
(aba Planos, logado como dono) e também por variável de ambiente.

## Como funciona por dentro (e por que cabe no gratuito)

- O **vídeo é gerado no navegador/celular do cliente** (canvas +
  MediaRecorder) e **baixa direto no aparelho**. O servidor **não guarda o
  vídeo final** — é isso que faz o plano gratuito durar.
- Folheto e foto são **comprimidos no aparelho antes de subir**. O folheto
  vai direto para a IA ler e **não fica guardado**. Logo/fotos do catálogo
  ficam no Storage já comprimidas.
- A narração fica num bucket temporário com **cache por roteiro+voz**
  (repetir o mesmo roteiro não cobra de novo) e é **apagada pela limpeza
  programada diária** (`TEMP_FILE_TTL_DAYS`, padrão 2 dias).
- No banco ficam só metadados: perfil, catálogo, histórico leve (ofertas e
  roteiro, sem vídeo), uso e assinaturas. RLS multi-tenant: cada cliente
  só enxerga os próprios dados.
- Cota de vídeos **atômica no banco** (RPC): Teste 3/24h, PRO 90/mês,
  Premium 300/mês. Se a gravação falhar no aparelho, a cota é devolvida.
- O roteiro é curto (~25 palavras) e o texto falado é **normalizado no
  servidor**: preço limpo por extenso, sem abreviação de unidade —
  “R$ 15,99/un” vira só **“quinze e noventa e nove”**, sem letra no final;
  quilo, litro, dúzia e por mês são falados por extenso. Vale para
  qualquer folheto e qualquer nicho. A prévia “Ouvir o locutor” toca a
  **mesma voz** que vai gravada no arquivo.

---

## Passo a passo para colocar no ar

Você vai precisar de contas (todas têm plano gratuito para começar):
Supabase, Vercel, Google AI Studio (chave Gemini), Kiwify e um domínio
próprio (opcional no começo; a Vercel dá um endereço provisório).

### 1. Criar o projeto gratuito no Supabase

1. Entre em https://supabase.com, crie a conta e clique em **New project**.
2. Dê um nome (ex.: `ofertafalada`), crie uma senha forte para o banco
   (guarde essa senha) e escolha a região **South America (São Paulo)**,
   se aparecer. Plano: **Free**.
3. Espere o projeto terminar de criar (1–2 minutos).

### 2. Rodar o SQL (tabelas, segurança e buckets)

1. No painel do Supabase, abra **SQL Editor** → **New query**.
2. Abra o arquivo `supabase/schema.sql` deste pacote, copie **tudo** e cole.
3. Clique em **Run**. Deve terminar sem erro.
4. Confira em **Table Editor** se apareceram as tabelas (`profiles`,
   `businesses`, `offers`, `creations`, `usage_periods`, `usage_monthly`,
   `subscriptions`, `settings`, `narration_cache`, `webhook_events`) e em
   **Storage** se foram criados os 3 buckets (`business-assets`,
   `temp-audio`, `temp-flyers`).

O SQL é idempotente: pode rodar de novo no futuro sem apagar dados.

### 3. Ajustar o login (Auth)

1. Em **Authentication → Providers → Email**, deixe **Email** ligado.
2. Para o cliente entrar logo após o cadastro (sem esperar e-mail de
   confirmação), desligue **Confirm email**. Se preferir manter a
   confirmação, o cliente confirma pelo e-mail e depois entra — a tela já
   orienta isso. Atenção: o plano gratuito do Supabase limita o envio de
   e-mails de autenticação (poucos por hora); para vender em volume,
   configure um SMTP próprio em **Authentication → Emails** ou desligue a
   confirmação.
3. Em **Authentication → URL Configuration**, coloque a URL do seu site
   (depois do passo 6) em **Site URL**.

### 4. Pegar as chaves do Supabase

Em **Project Settings → API**, copie:

- **Project URL** → variável `NEXT_PUBLIC_SUPABASE_URL`
- **anon public** → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- **service_role** → `SUPABASE_SERVICE_ROLE_KEY` ⚠️ secreta: nunca coloque
  no código, nunca mande para ninguém. Ela só vai nas variáveis da Vercel.

### 5. Pegar a chave de IA (Gemini, padrão)

1. Entre em https://aistudio.google.com/apikey e crie uma chave.
2. Ela vai na variável `GEMINI_API_KEY`. Com ela, o padrão já funciona:
   leitura do folheto (`gemini-2.5-flash`) e locutor
   (`gemini-2.5-flash-preview-tts`), 5 vozes pt-BR.
3. A IA é **paga por uso** (centavos por vídeo — ver custos abaixo).
   Ative o faturamento na conta do Google quando passar do nível gratuito
   de testes e coloque um teto de gasto mensal para não ter surpresa.

### 6. Subir o código na Vercel

1. Descompacte este ZIP. Suba a pasta para um repositório seu no GitHub
   (recomendado: cada atualização republica sozinha) **ou** use a CLI da
   Vercel (`npm i -g vercel`, depois `vercel` dentro da pasta).
2. Em https://vercel.com → **Add New → Project**, importe o repositório.
   Framework: **Next.js** (detecta sozinho). Não mude os comandos.
3. Antes do primeiro deploy (ou logo depois, em **Settings →
   Environment Variables**), preencha as variáveis do `.env.example`.
   As obrigatórias para o site abrir:

   | Variável | Valor |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | URL do projeto Supabase |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | chave anon |
   | `SUPABASE_SERVICE_ROLE_KEY` | chave service_role (secreta) |
   | `OWNER_EMAIL` | **seu** e-mail de dono (Modo dono) |
   | `GEMINI_API_KEY` | chave do Google AI Studio |
   | `CRON_SECRET` | um segredo longo inventado por você |
   | `NEXT_PUBLIC_SITE_URL` | endereço final do site |

4. Clique em **Deploy**. Ao terminar, abra o endereço que a Vercel deu e
   confira a página inicial e `/api/health` (deve responder
   `"database":"ok"`).

> ⚠️ **Vercel Hobby é só para uso não comercial.** Para testar, serve.
> Para **vender** (cliente pagando), os termos da Vercel exigem o plano
> **Pro (US$ 20/mês)**. Coloque isso na conta antes de divulgar.

### 7. Apontar o domínio próprio

1. Na Vercel: **Settings → Domains → Add**, digite seu domínio
   (ex.: `ofertafalada.com.br` e `www.ofertafalada.com.br`).
2. A Vercel mostra os registros DNS para criar onde você comprou o
   domínio (Registro.br etc.): normalmente um `A` para o domínio raiz e
   um `CNAME` para o `www`. Crie exatamente como ela mostrar.
3. Espere propagar (minutos a algumas horas) e atualize
   `NEXT_PUBLIC_SITE_URL` e a **Site URL** no Supabase Auth.

### 8. Criar os 3 produtos na Kiwify

Crie **três produtos separados**, um para cada plano:

1. **Teste 24 horas — R$ 30**: produto de **compra única** (não é
   assinatura). ⚠️ Configure como compra única e deixe claro na página de
   vendas: *“24 horas de acesso completo, 3 vídeos, uma única vez por
   conta; depois, só PRO ou Premium”*. Mesmo que alguém compre de novo
   com o mesmo e-mail, o sistema **recusa** a nova ativação (regra
   `trial_used_at`) — então não prometa recompra do teste.
2. **PRO — R$ 70/mês**: produto de **assinatura mensal**.
3. **Premium — R$ 150/mês**: produto de **assinatura mensal**.

Para cada produto, anote:

- o **link de checkout** → `NEXT_PUBLIC_CHECKOUT_TESTE_URL`,
  `NEXT_PUBLIC_CHECKOUT_PRO_URL`, `NEXT_PUBLIC_CHECKOUT_PREMIUM_URL`
  (ou edite depois dentro do site, aba Planos como dono);
- o **ID do produto** (aparece na URL/edição do produto na Kiwify) →
  `KIWIFY_PRODUCT_TESTE24_IDS`, `KIWIFY_PRODUCT_PRO_IDS`,
  `KIWIFY_PRODUCT_PREMIUM_IDS`. Aceita vários IDs separados por vírgula
  (produto + oferta), caso crie ofertas diferentes do mesmo plano.

### 9. Ligar o webhook da Kiwify (liberação automática)

1. Na Kiwify: **Apps → Webhooks → Criar webhook**.
2. URL: `https://SEU-DOMINIO/api/webhooks/kiwify`
3. Selecione os 3 produtos e os eventos: **compra aprovada, assinatura
   renovada, assinatura cancelada, reembolso, chargeback e assinatura
   atrasada**.
4. Copie o **token** que a Kiwify gera → variável `KIWIFY_WEBHOOK_TOKEN`
   na Vercel (e faça um novo deploy para valer).
5. Use **Testar webhook** na Kiwify e confira a resposta `ok`.

Como a liberação funciona: pagou → a Kiwify avisa o site → o plano libera
**pelo e-mail do comprador**. O cliente se cadastra com o **mesmo e-mail
da compra** (antes ou depois de pagar) e o plano já está ativo. Cancelou
a assinatura: o acesso fica até o fim do período pago. Reembolso ou
chargeback: revoga na hora. Teste comprado de novo por quem já usou:
**recusado e registrado**, nada é liberado.

Outra plataforma de pagamento? Existe a rota genérica
`POST /api/webhooks/generic` (cabeçalho `x-webhook-secret` =
`GENERIC_WEBHOOK_SECRET`, corpo `{event, email, plan, orderId}`),
documentada no próprio arquivo da rota.

### 10. Testar como dono e como cliente

**Como dono:** cadastre-se no site com o e-mail de `OWNER_EMAIL`. Você
entra em **Modo dono — acesso total, sem trava**: todos os temas e vozes,
vídeos ilimitados, sem marca d'água, comércios ilimitados e a caixa de
configurações de preços/checkouts na aba Planos.

**Como cliente:** cadastre um segundo e-mail (sem comprar). Você deve ver
só a tela de planos, sem conseguir criar vídeo. Depois compre o Teste
com esse e-mail (ou simule pelo webhook de teste da Kiwify) e confira:
contador **0/3**, tempo restante, 3 vídeos liberados e, ao esgotar ou
vencer, bloqueio com oferta só de PRO/Premium. Tente comprar o teste de
novo com o mesmo e-mail: **não pode liberar**.

Teste também o caminho completo: enviar um folheto real → conferir
ofertas/preços/validade → ouvir o locutor → baixar o vídeo de 10s e abrir
na galeria do celular ouvindo a narração dentro do arquivo.

---

## Limites honestos do plano gratuito do Supabase

Valores do plano Free (confira os atuais em supabase.com/pricing, eles
podem mudar):

| Recurso | Gratuito | O que significa aqui |
|---|---|---|
| Banco de dados | **500 MB** | Só metadados: cabem **milhares de clientes** (perfil/catálogo/histórico leve). Não é o gargalo. |
| Arquivos (Storage) | **1 GB** | Logo + fotos de catálogo comprimidas + áudio temporário. Com a limpeza diária, comporta **centenas de clientes ativos**; foto grande de catálogo é o que mais pesa. |
| Tráfego (egress) | **5 GB + 5 GB em cache/mês** | O vídeo não passa pelo servidor. O tráfego é foto/logo/áudio baixado: comporta **dezenas de milhares de vídeos/mês** com folga. |
| Usuários ativos | 50 mil/mês | Não é gargalo no começo. |
| Pausa por inatividade | **Pausa após ~1 semana sem uso** | O cron diário de limpeza usa o banco todo dia e mantém o projeto acordado. Se pausar, reative no painel do Supabase. |
| Backups | **Nenhum automático** | Exporte o banco de tempos em tempos (Database → Backups / `pg_dump`) ou migre para o Pro quando houver cliente pagante. |
| E-mails de autenticação | Poucos por hora | Desligue a confirmação de e-mail ou configure SMTP próprio para vender em volume. |
| Projetos ativos | 2 | Um para produção e, se quiser, um de teste. |

**Estimativa prática:** com as otimizações deste pacote, o gratuito
aguenta bem a fase de validação e os **primeiros dezenas a poucas
centenas de clientes pagantes** (dependendo de quanta foto de catálogo
guardarem). O gargalo real tende a ser **custo de IA e suporte**, não o
Supabase.

**Quando migrar para o Supabase Pro (US$ 25/mês):** quando tiver cliente
pagante dependendo do serviço (sem pausa, com backup diário), quando o
Storage passar de ~700 MB, quando o tráfego se aproximar do limite, ou
quando precisar de e-mail de autenticação em volume. A migração é só
trocar o plano no painel — o código não muda.

## Custos reais por vídeo (IA paga por uso)

Supabase gratuito e Vercel de teste não custam nada, mas **a IA cobra por
uso** — é o custo variável do produto. Ordem de grandeza com o padrão
Gemini (confira os preços atuais do provedor):

- **Leitura do folheto:** fração de centavo a poucos centavos por página.
- **Locutor:** roteiro de ~25 palavras ≈ **1 centavo de dólar ou menos**
  por narração. Com cache, repetir o mesmo roteiro+voz custa zero.
- Um cliente PRO que faça os 90 vídeos/mês, lendo folheto todo dia,
  custa na casa de **US$ 1–3/mês** de IA. O Teste (3 vídeos) custa
  centavos. A margem sobre R$ 30 / R$ 70 / R$ 150 é confortável, desde
  que os limites por plano sejam respeitados (eles já são, no servidor).

Alternativas por variável de ambiente, sem mexer no código:

- Leitura: `AI_PROVIDER=openai` + `OPENAI_API_KEY` (modelo
  `OPENAI_VISION_MODEL`, padrão `gpt-4o-mini`).
- Locutor: `TTS_PROVIDER=elevenlabs` (vozes pt-BR mais naturais, mais
  caras; preencha `ELEVENLABS_API_KEY` e `ELEVENLABS_VOICE_IDS` com os
  IDs das 5 vozes da sua conta) ou `TTS_PROVIDER=openai`
  (`OPENAI_TTS_MODEL`). Atenção: confira a disponibilidade/preço atual
  dos modelos de voz da OpenAI antes de adotar — modelos de TTS mudam e
  são descontinuados com frequência; o padrão Gemini evita esse risco
  com uma chave só.

## Rodar no seu computador (opcional, para desenvolver)

```bash
npm install
cp .env.example .env.local   # preencha com suas chaves de teste
npm run dev                  # http://localhost:3000
npm run typecheck            # conferência de tipos
npm run build                # build de produção
npm run test:fala            # testes da fala (preço limpo, sem "u" no final)
```

## Estrutura do pacote

```
src/app/page.tsx                  página inicial + planos
src/app/login/                    login/cadastro do cliente
src/app/studio/                   estúdio (3 passos, catálogo, calendário,
                                  histórico, planos, configurações do dono)
src/app/api/flyer                 leitura do folheto (visão)
src/app/api/narration             locutor com cache (voz dentro do vídeo)
src/app/api/export                cota atômica de vídeos por plano
src/app/api/webhooks/kiwify       liberação/revogação pelo pagamento
src/app/api/webhooks/generic      outra plataforma de pagamento
src/app/api/cron/cleanup          limpeza diária de arquivos temporários
src/lib/oferta.ts                 ramos, temas, roteiro, normalização da fala
src/lib/canvas.ts                 desenho animado do vídeo/encarte
src/lib/auth.ts                   plano da conta (dono/teste/pro/premium)
src/lib/subscriptions.ts          regras de ativação (teste 1x por conta)
supabase/schema.sql               banco completo, idempotente, com RLS
.env.example                      todas as variáveis, comentadas
vercel.json                       cron diário de limpeza
```

## O que só dá para confirmar com as suas contas

Este pacote foi construído e o **build de produção passou**, mas os itens
abaixo dependem das **suas** contas/chaves e só se confirmam no seu
deploy: leitura de um folheto real com a sua chave Gemini, qualidade das
5 vozes, webhook real da Kiwify liberando cada plano (incluindo a recusa
da segunda compra do teste), e-mail de cadastro chegando, e o download
do MP4 abrindo na galeria de aparelhos variados (navegador que não grava
MP4 baixa WebM com aviso, como já era no protótipo). Faça o teste do
passo 10 antes de divulgar para clientes.
