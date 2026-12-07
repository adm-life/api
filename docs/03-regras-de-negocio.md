# 03 — Regras de Negócio

> Regras numeradas e **normativas**. O código deve referenciar o ID (`RN-xxx`) em comentários e testes.
> Quebrar uma regra da Meta pode resultar em erro de API, bloqueio de recursos ou banimento da conta
> do cliente. Em caso de conflito, a regra da Meta vence a regra de produto.

## 1. Plataforma Meta (restrições duras)

| ID | Regra | Como garantir |
|---|---|---|
| **RN-001** | Somente API oficial da Meta (`graph.facebook.com` / `graph.instagram.com`). Proibido scraping, automação de navegador, bibliotecas não oficiais ou envio em massa fora das janelas. | Revisão de código + bloqueio de dependências não oficiais no CI. |
| **RN-002** | A **janela padrão de mensagens é de 24 horas** a partir da última mensagem do usuário. Cada nova mensagem do usuário reinicia a janela. Fora dela, o envio falha. | `canSendMessage()` calcula `windowExpiresAt`; todo envio passa por ele. |
| **RN-003** | Quando o primeiro contato vem de um anúncio **Click-to-Direct**, a janela pode ser de até **7 dias** a partir da mensagem. | Persistir `windowType: 'ctd_7d'` quando houver referral de anúncio. |
| **RN-004** | A tag **`HUMAN_AGENT`** permite responder até **7 dias** após a última mensagem do usuário, mas **exclusivamente para atendimento humano**. Nunca usar em automação, broadcast ou marketing. | Endpoint de envio manual exige `confirmHumanAgent: true` e papel `agent+`; motor de automação não tem acesso à tag. |
| **RN-005** | **Private reply** (resposta privada a comentário): apenas **1 mensagem por comentário**, em até **7 dias** (posts/Reels) ou **durante a live** (comentários de live). Mensagens seguintes só depois de o usuário responder, respeitando a janela de 24h. | Dedupe por `commentId`; contador `privateReplySentAt`; bloqueio de segundo envio. |
| **RN-006** | Texto de mensagem: **até 1000 bytes UTF-8** (não 1000 caracteres). | Validação `Buffer.byteLength(text, 'utf8') <= 1000` no editor e no envio. |
| **RN-007** | Quick replies: **máximo 13**, título com **até 20 caracteres** (truncado pela Meta), apenas `content_type: "text"` (e-mail/telefone não são suportados no Instagram). | Contador no editor + validação no backend. |
| **RN-008** | Botões de template: **até 3**. Links devem ser URLs válidas. | Validação no editor e no payload. |
| **RN-009** | Mídia: imagem PNG/JPEG até **8 MB**; vídeo MP4/OGG/AVI/MOV/WEBM até **25 MB**; áudio AAC/M4A/WAV/MP4 até **25 MB**; arquivo PDF até **25 MB**. | Validação de MIME e tamanho antes do upload/send. |
| **RN-010** | Limites de envio por conta IG: **100 msg/s** para texto/links/reações/stickers; **10 msg/s** para áudio/vídeo; **750 private replies/hora** (posts/Reels) e **100/s** (live); Conversations API **2 req/s**. | Fila com token bucket por conta; backoff em 429/613. |
| **RN-011** | Webhooks: responder **200 em < 5 s**; a Meta reenvia em caso de falha por até **36 h** e pode agrupar até **1000 eventos**; portanto o processamento deve ser **idempotente**. | Resposta imediata + persistência do evento + processamento assíncrono; chave única por `mid`/`eventId`. |
| **RN-012** | Validar `X-Hub-Signature-256` (HMAC SHA-256 do corpo bruto com o App Secret) em **todo** POST de webhook. Rejeitar sem assinatura válida. | Middleware com `express.raw` antes do `express.json`. |
| **RN-013** | App precisa estar **Live** e com **Advanced Access** para atender contas de terceiros; `comments`/`live_comments` exigem Advanced Access. Conta precisa ser **profissional e pública** para receber notificações de comentário. | Checklist de diagnóstico (F-14) e bloqueio de ativação quando pré-requisitos não atendidos. |
| **RN-014** | **Não existe webhook de "novo seguidor"** na API do Instagram. O produto implementa "boas-vindas" como **primeiro contato** (primeira mensagem do usuário) e, opcionalmente, **follow gate** consultando `is_user_follow_business`. Jamais prometer detecção de follow em tempo real. | Gatilho `first_contact`; UI usa o termo "primeiro contato" com nota explicativa. |
| **RN-015** | Perfil do usuário (nome, foto, seguidor) só pode ser consultado com **consentimento**, que existe quando o usuário envia mensagem ou clica em icebreaker/menu. Perfil de quem apenas comentou não está disponível até haver mensagem. | Só chamar User Profile API após evento de mensagem/postback. |
| **RN-016** | Mensagens enviadas pela própria conta (inclusive pelo app do Instagram) chegam como **echo**. Devem ser armazenadas como `direction: 'outbound'` e **nunca** disparar automação. | Verificar `message.is_echo` e `sender.id == igAccountId`; ignorar para gatilhos. |
| **RN-017** | Não há suporte a **grupos**. Cada conversa é 1:1. | Modelo de conversa único por `(igAccountId, contactId)`. |
| **RN-018** | Conversas na pasta **Requests** sem atividade por **30 dias** não são retornadas pela API; apenas 20 mensagens mais recentes têm detalhes via Conversations API. | Não depender da API para histórico antigo; armazenar tudo que chega por webhook. |
| **RN-019** | Reações, stickers e compartilhamentos chegam com payload próprio; compartilhamento traz apenas a URL da mídia. | Normalizar em `message.type` e armazenar `rawPayload`. |
| **RN-020** | Não é possível **editar nem apagar** uma mensagem já enviada via API (apenas reações). A UI não deve oferecer "editar mensagem enviada". | Remover ação do produto. |
| **RN-021** | Divulgação de automação: quando exigido por lei (ex.: Califórnia/Alemanha) ou boas práticas, informar que é um atendimento automatizado no início da conversa. | Configuração `automationDisclosure` no workspace, incluída no primeiro envio por padrão. |
| **RN-022** | Opt-out: pedidos de parada (`sair`, `parar`, `cancelar`, `stop`, `não quero`) devem interromper automações e broadcasts imediatamente e ser registrados. | Processar antes de qualquer gatilho; `contact.optOutAt`. |

## 2. Motor de automação

| ID | Regra | Como garantir |
|---|---|---|
| **RN-030** | Cada contato pode ter **no máximo 1 execução ativa por fluxo**. Um novo gatilho do mesmo fluxo reinicia a execução anterior (comportamento configurável: `restart` ou `ignore`). | Índice único parcial em `tb_flowRuns (flowId, contactId, status=active)`. |
| **RN-031** | Conflito de gatilhos: prioridade definida pelo usuário; empate resolve pelo mais específico (post específico > qualquer post; palavra exata > contém) e depois pelo mais antigo. Apenas **um** fluxo responde por evento, salvo se o fluxo tiver ação "continuar outros fluxos". | Ordenação determinística e log de decisão. |
| **RN-032** | Normalização de palavras-chave: `trim`, colapsar espaços, minúsculas e remover acentos. Correspondência por **palavra/frase inteira** por padrão (`contém` = substring com limites de palavra), nunca por pedaço de palavra. Regex só em modo avançado, com timeout. | `normalizeText()` + `matchKeyword()` com testes unitários. |
| **RN-033** | Anti-spam de comentário: no máximo **1 private reply por comentário** e **1 private reply por contato/post a cada 24h** (proteção adicional). Respostas públicas opcionais, no máximo 1 por comentário. | Chaves de dedupe + cooldown. |
| **RN-034** | Delays são **persistentes** (jobs). Se a janela de 24h fechar durante o delay, o passo é marcado `blocked_window` e o fluxo segue para o ramo de fallback (se existir) ou encerra. Nunca enviar fora da janela. | Cálculo no worker antes de cada envio. |
| **RN-035** | Execuções usam a **versão publicada** no momento do início. Publicar nova versão não altera execuções em andamento. | `flowVersionId` imutável no run. |
| **RN-036** | Falhas de envio: retentar até 3 vezes com backoff exponencial (2 s, 10 s, 60 s) apenas para 429/5xx/timeout. Erros de política (janela fechada, permissão, destinatário inválido) **não** são retentados. | Classificador de erros + dead-letter. |
| **RN-037** | Modo teste não conta métricas de produção, não altera tags/campos reais (sandbox isolado) e é identificado na UI. | Flag `isTest` propagada no run. |
| **RN-038** | Guarda de loop: máximo **200 passos** por execução e profundidade máxima de **5** saltos entre fluxos. Excedeu → encerra com erro `loop_guard`. | Contadores no run. |
| **RN-039** | Randomizador/A-B: split determinístico por `hash(runId + nodeId)` para manter consistência em retentativas. | Função determinística. |
| **RN-040** | Horário de silêncio: respeitar `quietHours` do workspace para mensagens automáticas (exceto respostas imediatas a gatilho do usuário). | Verificação no agendador. |
| **RN-041** | Assumir conversa (`humanTakeover`) pausa automações daquele contato até devolução explícita ou timeout configurável (padrão 24h). | Campo `automationPausedUntil` no contato. |
| **RN-042** | Follow gate: só é possível verificar `is_user_follow_business` após consentimento (RN-015). Se `false`, oferecer botão "Já sigo" que revalida; nunca bloquear permanentemente. | Nó `follow_gate` com recheck. |

## 3. Contatos e dados

| ID | Regra | Como garantir |
|---|---|---|
| **RN-050** | Identidade do contato = `(igAccountId, igsid)`. O mesmo usuário em contas IG diferentes são contatos distintos. Nunca usar @username como chave (pode mudar). | Índice único composto. |
| **RN-051** | Dados de perfil (nome, foto, seguidor) devem ser atualizados no máximo 1x/dia por contato; a URL da foto expira em poucos dias → **espelhar** no storage (Bunny) quando usada em mensagens. | Cache + job de refresh + download. |
| **RN-052** | Tags são únicas por workspace, case-insensitive, com no máximo 50 caracteres. | Índice `(workspaceId, slug)` único. |
| **RN-053** | Campos personalizados: máximo por plano (Free 5, Pro 20, Business 50); nomes únicos; não permitir editar tipo após haver valor (criar novo campo). | Validação no service. |
| **RN-054** | Exclusão de contato (LGPD): apagar/anonimizar PII em até 15 dias; manter agregados anônimos; registrar auditoria. Conversas e mensagens associadas também são anonimizadas. | Job de exclusão + tombstone. |
| **RN-055** | Não é possível importar seguidores do Instagram (a API não expõe a lista). Importação é apenas de base própria (CSV) e não cria contatos "seguidores". | UI e docs explícitos. |
| **RN-056** | Retenção padrão: mensagens 24 meses; eventos de webhook 90 dias; logs de execução 12 meses; dados de billing 5 anos (obrigação fiscal). Configurável para baixo. | TTL indexes / jobs. |

## 4. Planos, limites e cobrança

| ID | Regra | Como garantir |
|---|---|---|
| **RN-060** | Limites por plano (valores iniciais, ajustáveis): **Free** 1 conta IG, 500 contatos, 1.000 mensagens automatizadas/mês, 2 membros; **Pro** 3 contas, 5.000 contatos, 20.000 msgs, 5 membros; **Business** 10 contas, 25.000 contatos, 100.000 msgs, 15 membros; **Agency** negociado. | Config central + `usageCounters`. |
| **RN-061** | Conta como "mensagem automatizada" toda mensagem **enviada** por automação, IA ou broadcast. Mensagens manuais do inbox **não** entram nesse contador (mas têm limite anti-abuso separado). | Incremento no worker de envio com `source`. |
| **RN-062** | Trial: 14 dias de Pro, uma vez por workspace (por e-mail/CNPJ), sem cartão. Ao expirar, aplica Free. | `trialEndsAt` + job diário. |
| **RN-063** | Downgrade: mantém dados; se contatos > limite, automações pausam e novos contatos continuam sendo recebidos (não descartar mensagens). | Estado `limit_exceeded`. |
| **RN-064** | Tolerância de 3 dias após falha de pagamento antes de pausar automações; inbox permanece. | Job de cobrança. |
| **RN-065** | Nunca cobrar excedente automaticamente sem opt-in explícito. | Bloqueio + CTA. |
| **RN-066** | Preços em BRL, impostos exibidos; nota fiscal via provedor (P1). | Config de billing. |

## 5. Segurança e privacidade

| ID | Regra | Como garantir |
|---|---|---|
| **RN-070** | Tokens da Meta são **criptografados em repouso** (AES-256-GCM, chave em env/KMS), nunca retornados ao front nem gravados em logs. | `encryptToken()`/`decryptToken()`; serializer remove campos sensíveis. |
| **RN-071** | Menor privilégio: solicitar apenas permissões usadas; escopos por configuração do app. | Config única documentada em `07-meta-instagram.md`. |
| **RN-072** | Isolamento de workspace em **toda** query (inclusive por ID). Testes automatizados tentam acesso cruzado. | Repositórios exigem `workspaceId`; middleware injeta. |
| **RN-073** | Rate limit nas rotas públicas (login, cadastro, webhooks de saída) e proteção contra força bruta. | `express-rate-limit` + lockout progressivo. |
| **RN-074** | Ações sensíveis geram auditoria imutável (quem, quando, IP, antes/depois). | `tb_auditLogs` append-only. |
| **RN-075** | Dados de menores e categorias sensíveis: não coletar intencionalmente; se detectado, orientar remoção. | Política + campo de denúncia. |
| **RN-076** | Logs de webhook podem conter PII: mascarar texto de mensagens em logs de aplicação; guardar payload completo apenas em coleção protegida com retenção. | Sanitização no logger. |

## 6. Regras de UX/produto

| ID | Regra | Como garantir |
|---|---|---|
| **RN-080** | Nenhuma automação é publicada sem validação (F-28). | Serviço de validação bloqueante. |
| **RN-081** | Toda tela de métrica deve indicar o período e o fuso. | Componente de período padrão. |
| **RN-082** | A UI nunca promete "sem risco de bloqueio"; informa conformidade com políticas da Meta e limites. | Copy revisada. |
| **RN-083** | Excluir fluxo com execuções ativas exige confirmação e encerra runs como `cancelled`. | Modal + service. |
| **RN-084** | Dados de exemplo em previews são fictícios e marcados como tal. | Seed de UI. |
