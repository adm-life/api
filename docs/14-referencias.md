# 14 — Referências e Fontes

> Coleta realizada em **03/12/2026**. Links e conteúdos podem mudar; a Meta versiona a API e as
> permissões com frequência. Revalidar antes do App Review e a cada trimestre.

## 1. Página de referência do produto (ManyChat)

- **URL:** https://get.manychat.com/pt/product/instagram
- **O que foi extraído:** posicionamento, promessas, casos de uso e funcionalidades.
- **Limitação:** a página é de marketing (não é documentação). Preços não vêm no HTML (renderizados
  por JavaScript) e não foram capturados.

### Funcionalidades citadas na página
- Responder comentários automaticamente (comment-to-DM).
- Responder DMs com links, catálogos e botões.
- Capturar leads (e-mail/telefone) direto da DM.
- Aumentar engajamento e alcance.
- Ganhar seguidores (sorteios, ímãs de leads, "follow to DM").
- Agendar reuniões/chamadas pela DM.
- Flow Builder visual + automações rápidas + geração de fluxos por IA.
- IA de conversação ("Manychat AI").
- Integrações, modelos, agência/afiliados.
- Canais: Instagram, TikTok, WhatsApp, Messenger.
- Parceria oficial com a Meta (selo de segurança).

### Casos de uso destacados
1. **Comment-to-DM:** "alguém comenta 'link' → recebe o link no direct".
2. **Collect emails:** captura de e-mail na conversa.
3. **Request to follow:** pede para seguir antes de entregar o material.
4. **Follow to DM:** entrega condicionada a seguir.
5. **Resposta a dúvidas:** automação de perguntas frequentes.
6. **Agendamento:** link de calendário na DM.

### Copy/UX observada
- Promessa central: "Venda mais pelo Instagram".
- Objeções tratadas: "pode bloquear minha conta?" (não, parceria oficial), "preciso programar?"
  (não, builder intuitivo), "vai parecer robô?" (tom de voz configurável).
- Onboarding prometido: "comece em minutos", sem cartão.

> **Decisão de produto:** copiar o **valor** (velocidade, segurança, resultado), não o visual nem os
> textos. O design do DirectFlow é próprio (ver `09-frontend-design.md`).

## 2. Capturas do App Dashboard da Meta (enviadas pelo usuário)

### Imagem 1 — "Personalizar caso de uso"
- Breadcrumb: **Casos de uso > Personalizar**.
- Título: "Personalizar caso de uso" / subtítulo: "Personalize as configurações e permissões de casos
  de uso para que seu app funcione do jeito que você quer."
- Menu lateral: **API do Instagram** (select), **Permissões e recursos**, **Configuração da API com
  login ...** (ativo), **Configuração da API com login ...**, **Webhooks**.
- Banner: "A configuração da API com login do Instagram não está disponível para apps mais recentes.
  Seu app usa a configuração da API com login unificado." + botão **Explorar documentos**.
- Card "Conheça a API do Instagram": descreve publicação, mensagens, moderação e ads.
- Passo **1. Configure seu app** — "Configure o Login do Facebook para Empresas e crie uma
  configuração com ativos do Instagram."
- Aviso: "Nenhuma configuração compatível foi encontrada. Crie uma abaixo para usar a API do
  Instagram com login unificado."
- Quadro de configuração:
  - **Variação de login:** Geral
  - **Token de acesso:** Token de acesso do usuário do sistema (SUAT)
  - **Expiração:** Nunca (token de usuário do sistema)
  - **Ativos de negócios:** Conta do Instagram (obrigatório), Conta de anúncios (opcional)
  - **Permissões:** `ads_management`, `ads_read`, `instagram_basic`, `instagram_manage_messages`,
    `instagram_manage_comments`, `instagram_content_publish`
- Botão **Criar nova configuração**.
- **URL de redirecionamento:** "As pessoas são direcionadas a esta URL após fazerem login. Apenas
  URLs registradas aqui funcionarão." Campo com placeholder
  `https://seudominio.com/auth/retornodeligação` + botão **Salvar**.

### Imagem 2 — continuação (sidebar Meta)
- Mesmo conteúdo, com a barra superior do Meta for Developers ("Meus apps", "Ações necessárias",
  "Documentos", "Ferramentas", "Suporte", busca).
- **URL de login:** "Adicione este URL ao seu app. As pessoas que abrirem podem fazer login com o
  Instagram e conceder acesso ao seu app." Aviso: "Selecione uma configuração e salve um URL de
  redirecionamento acima para gerar seu URL de login."
- **2. Gerar tokens de acesso** — "Adicione uma conta do Instagram para gerar tokens de acesso. Antes
  de prosseguir, atribua a função de Testador do Instagram à conta na aba Funções."
- **3. Configurar webhooks** — "Adicione um URL de callback e verifique o token. Depois, assine os
  campos de webhook do Instagram de que seu app precisa."
- **4. Conclua a análise do app** — "Para que seu app acesse dados ao vivo, o Instagram exige que o
  processo de análise do app seja realizado. Passe por esse processo para ter acesso avançado às
  permissões do Instagram. Envie sua solicitação de análise do app quando tudo estiver pronto."
- Ícone de notificações com badge "1".

**Interpretação:** o app está no caminho **Unified Login** com SUAT sem expiração. Falta:
cadastrar a redirect URI HTTPS, gerar token de teste, configurar webhook e concluir o App Review.

## 3. Vídeo `API/docs/video.mp4`

- **Duração:** 65,9 s; vertical 720×1280; 30 fps; com áudio narrado em pt-BR.
- **Conteúdo narrado:** demonstração de comment-to-DM no ManyChat.
- **Transcrição completa:** `anexos/transcricao-video.md`.
- **Limitação:** a análise visual dos frames não foi concluída nesta rodada por indisponibilidade dos
  modelos de visão (cota gratuita esgotada / saldo insuficiente). O áudio foi transcrito com Whisper
  (Groq). Se necessário, os frames podem ser analisados depois por um modelo multimodal com chave do
  projeto (custo estimado baixo).

### Resumo do vídeo
1. Gancho: "alguém comenta e recebe o link na hora no direct".
2. Problema: responder 500 pessoas manualmente é inviável.
3. Solução: ManyChat, parceiro oficial da Meta.
4. Passo a passo: dashboard → **Automação** → **Nova automação** → **"quando alguém comentar no meu
   Reels"** → palavra-chave (`link` ou `eu quero`) → mensagem no direct com **botão e link**.
5. Novidade: mensagem de boas-vindas para cada novo seguidor (apresentação, cupom ou link).
6. Resultado: clique, venda e conexão.
7. CTA: testar o Plano Pro por 30 dias grátis comentando "link".

> **Nota técnica:** "boas-vindas para cada novo seguidor" não é um evento disponível na API do
> Instagram. Implementar como **primeiro contato** + follow gate opcional (RN-014).

## 4. Documentação oficial da Meta consultada

| Documento | URL |
|---|---|
| Instagram Platform — Overview | https://developers.facebook.com/documentation/instagram-platform/overview |
| Instagram API with Unified Login | https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-unified-login |
| Unified Login — Get Started | https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-unified-login/get-started |
| Unified Login — Authentication/tokens | https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-unified-login/authentication |
| Unified Login — Permissions | https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-unified-login/permissions |
| Messaging API (Send) | https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login/messaging-api |
| User Profile API | https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login/messaging-api/user-profile |
| Quick Replies | https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login/messaging-api/quick-replies |
| Generic Template | https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login/messaging-api/generic-template |
| Button Template | https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login/messaging-api/button-template |
| Ice Breakers | https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login/messaging-api/ice-breakers |
| Persistent Menu | https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login/messaging-api/persistent-menu |
| Conversations API | https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login/conversations-api |
| Private Replies | https://developers.facebook.com/documentation/instagram-platform/private-replies |
| Comment Moderation | https://developers.facebook.com/documentation/instagram-platform/comment-moderation |
| Webhooks | https://developers.facebook.com/documentation/instagram-platform/webhooks |
| Webhooks — Setup | https://developers.facebook.com/documentation/instagram-platform/webhooks/setup |
| Webhooks — Fields/permissions | https://developers.facebook.com/documentation/instagram-platform/webhooks/fields |
| Webhooks — Examples | https://developers.facebook.com/documentation/instagram-platform/webhooks/examples |
| App Review | https://developers.facebook.com/documentation/instagram-platform/app-review |
| Error Codes | https://developers.facebook.com/documentation/instagram-platform/instagram-graph-api/reference/error-codes |
| Instagram Platform — Índice completo | https://developers.facebook.com/documentation/instagram-platform/llms.txt |

### Fatos-chave confirmados
- Unified Login usa `graph.facebook.com` + SUAT e **não exige Página**.
- Permissões do MVP: `instagram_basic`, `instagram_manage_messages`, `instagram_manage_comments`.
- `comments`/`live_comments` exigem **Advanced Access**.
- Janela padrão 24h; CTD até 7 dias; `HUMAN_AGENT` 7 dias (humano).
- Private reply: 1 por comentário, 7 dias (live durante a live).
- Texto 1000 bytes; quick replies 13×20; botões até 3.
- Limites: 100/s (texto), 10/s (áudio/vídeo), 750/h private replies, 100/s live, 2/s conversations.
- Webhooks: verificação via `hub.challenge`, assinatura `X-Hub-Signature-256`, retries até 36h,
  lotes até 1000, dedupe obrigatório.
- Perfil exige consentimento; foto expira.
- Não existe webhook de novo seguidor; não há grupos; não é possível editar/apagar mensagem enviada.

## 5. Observações sobre o ManyChat (para paridade funcional)

Recursos públicos do produto que inspiram o escopo (sem copiar marca/design):
- Flow Builder com gatilhos, condições, delays, randomizador, A/B.
- Automações rápidas e templates por objetivo.
- Growth tools (comment-to-DM, follow-to-DM, link na DM, sorteios).
- Contatos com tags, campos personalizados, segmentos e importação/exportação.
- Broadcasts e sequências.
- Inbox compartilhada com atribuição e respostas rápidas.
- Analytics e relatórios.
- IA conversacional e geração de fluxos.
- Integrações (Zapier, Make, Sheets, CRMs) e API.
- Multi-conta para agências.

**O que não copiar:** identidade visual, textos, preços, nomes de recursos proprietários e qualquer
implementação que viole as políticas da Meta.

## 6. Ferramentas usadas na pesquisa

- `webfetch` para páginas e documentação.
- `ffmpeg` para extrair áudio (16 kHz mono) e frames do vídeo.
- Groq Whisper (`whisper-large-v3-turbo`) para transcrição do áudio.
- Leitura do repositório (`API/src`) para arquitetura e padrões existentes.
