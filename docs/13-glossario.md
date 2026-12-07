# 13 — Glossário

## Plataforma e produto

| Termo | Definição |
|---|---|
| **Workspace** | Conta/tenant na plataforma. Agrupa contas IG, contatos, fluxos, equipe e billing. |
| **Flow / Fluxo** | Automação composta por gatilho + grafo de nós. |
| **Flow Builder** | Editor visual de fluxos (canvas). |
| **Run / Execução** | Instância de um fluxo para um contato. |
| **Step / Passo** | Execução de um nó dentro de um run. |
| **Gatilho (trigger)** | Evento que inicia o fluxo (comentário, DM, primeiro contato...). |
| **Nó** | Bloco do fluxo (mensagem, delay, condição, ação). |
| **Template** | Fluxo pronto (comment-to-DM, boas-vindas etc.). |
| **Broadcast** | Envio de uma mensagem para um público (respeitando a janela). |
| **Sequência** | Série de mensagens com delays e critérios de parada. |
| **Inbox** | Caixa de entrada compartilhada da equipe. |
| **Takeover** | Agente assume a conversa e pausa a automação. |
| **Opt-out** | Contato pede para parar de receber mensagens. |
| **Segmento** | Filtro salvo de contatos. |
| **Tag** | Etiqueta livre aplicada a contatos/conversas. |
| **Campo personalizado** | Dado extra do contato (e-mail, cidade, plano...). |
| **Lead** | Contato qualificado para vendas. |
| **CTA** | Chamada para ação (botão/link). |
| **KPI** | Indicador-chave de desempenho. |
| **Churn** | Taxa de cancelamento. |
| **Trial** | Período de teste gratuito. |

## Instagram / Meta

| Termo | Definição |
|---|---|
| **Meta Graph API** | API da Meta em `graph.facebook.com`. |
| **Instagram API with Unified Login** | Configuração recomendada para novos apps; login com Instagram ou Facebook; token SUAT; sem Page obrigatória. |
| **Instagram API with Instagram Login** | Configuração que usa `graph.instagram.com` e Instagram User token. |
| **Instagram API with Facebook Login** | Configuração antiga que exige Página do Facebook e usa Page token. |
| **SUAT** | *Business Integration System User Access Token* — token de usuário do sistema, ligado ao portfólio de negócios; pode não expirar. |
| **config_id** | ID da configuração de login (permissões + ativos); não é segredo. |
| **App Review** | Processo de revisão da Meta para conceder Advanced Access. |
| **Standard Access** | Acesso limitado a quem tem papel no app (teste). |
| **Advanced Access** | Acesso para atender contas de terceiros; exige App Review + Business Verification. |
| **Business Verification** | Verificação do negócio dono do app na Meta. |
| **IGSID** | *Instagram-scoped ID* — ID do usuário específico para aquela conta profissional/app. |
| **IG Account ID** | ID da conta profissional do Instagram. |
| **Webhook** | Notificação HTTP enviada pela Meta quando algo acontece. |
| **Verify Token** | String combinada no App Dashboard para validar a assinatura do webhook. |
| **X-Hub-Signature-256** | Assinatura HMAC-SHA256 do payload com o App Secret. |
| **Send API** | Endpoint `/<IG_ID>/messages` para enviar DMs. |
| **Private Reply** | DM enviada a quem comentou (1 por comentário, até 7 dias). |
| **Comment-to-DM** | Automação que responde um comentário com uma DM. |
| **Quick Reply** | Botão de resposta rápida dentro da conversa (até 13, 20 chars). |
| **Postback** | Evento de clique em botão/menu com `payload`. |
| **Ice Breakers** | Perguntas de exemplo exibidas no início da conversa. |
| **Persistent Menu** | Menu fixo da conversa. |
| **Messaging Window** | Janela de 24h após a última mensagem do usuário para responder. |
| **HUMAN_AGENT** | Tag que permite responder até 7 dias, somente por humano. |
| **Click-to-Direct (CTD)** | Anúncio que abre a DM; pode abrir janela de 7 dias. |
| **Echo** | Mensagem enviada pela própria conta que retorna pelo webhook. |
| **Requests** | Pasta de mensagens de quem não segue a conta. |
| **Conversations API** | API para listar conversas/mensagens (limitada). |
| **User Profile API** | API de perfil do usuário (requer consentimento). |
| **App Secret** | Segredo do app; usado para assinar/validar webhooks. |
| **fbtrace_id** | ID de rastreamento de erro da Meta. |

## Engenharia

| Termo | Definição |
|---|---|
| **Tenant** | Cliente isolado em um sistema multi-tenant (aqui, workspace). |
| **RBAC** | Controle de acesso baseado em papéis. |
| **IDOR** | Falha que permite acessar recurso de outro usuário trocando o ID. |
| **Idempotência** | Propriedade de repetir uma operação sem duplicar efeitos. |
| **Dedupe** | Deduplicação de eventos/mensagens. |
| **At-least-once** | Entrega garantida ao menos uma vez (exige idempotência). |
| **Dead-letter** | Fila/estado de jobs que falharam definitivamente. |
| **Lease** | Bloqueio temporário de um job por um worker. |
| **Token bucket** | Algoritmo de limitação de taxa. |
| **Backoff exponencial** | Espera crescente entre retentativas. |
| **Job** | Tarefa assíncrona persistida. |
| **Outbox** | Padrão de gravar evento e enfileirar na mesma transação lógica. |
| **SSE** | Server-Sent Events (stream unidirecional). |
| **SPA** | Single Page Application. |
| **CDN** | Rede de distribuição de conteúdo. |
| **TTL** | Tempo de vida de um documento/índice. |
| **Soft delete** | Marcar como excluído sem apagar fisicamente. |
| **Optimistic lock** | Controle de concorrência por versão. |
| **Feature flag** | Chave que liga/desliga funcionalidade. |
| **PII** | Informação pessoal identificável. |
| **DPA** | Acordo de processamento de dados. |
| **LGPD** | Lei Geral de Proteção de Dados (Brasil). |
| **ANPD** | Autoridade Nacional de Proteção de Dados. |
| **DPO/Encarregado** | Responsável pela proteção de dados. |
| **HMAC** | Código de autenticação de mensagem com hash. |
| **AES-GCM** | Criptografia simétrica autenticada. |
| **KMS** | Serviço de gestão de chaves. |
