# 04 — Arquitetura

## 1. Visão geral

Monólito modular em TypeScript (Express 5 + MongoDB), com um **worker** separado para processamento
assíncrono e um SPA React servido pela Vercel. A Meta entrega webhooks no menor tempo possível; o
trabalho pesado (motor de fluxos, envios, delays) roda fora do ciclo da requisição.

```
                         ┌──────────────────────────┐
                         │   Instagram / Meta       │
                         │  Webhooks  +  Graph API  │
                         └───────┬─────────▲────────┘
                       POST      │         │  Send API / Profile / Comments
                                 ▼         │
┌──────────────┐        ┌──────────────────┴───────────┐        ┌─────────────────┐
│  FRONT (SPA) │ HTTPS  │  API (Express / Vercel Fn)   │  TCP   │  MongoDB Atlas  │
│ React + Vite │───────▶│  - auth / REST / SSE         │───────▶│  (dados + jobs) │
│  Vercel      │        │  - webhook ingress (200 fast)│        └────────┬────────┘
└──────────────┘        └──────────────┬───────────────┘                 │
                                       │ enfileira                       │ claim
                                       ▼                                 ▼
                            ┌──────────────────────┐          ┌──────────────────────┐
                            │  Fila (tb_jobs)      │◀────────▶│  Worker (Node)       │
                            │  at-least-once       │          │  motor de fluxos,     │
                            └──────────────────────┘          │  envios, delays, IA   │
                                                               └──────────┬───────────┘
                                                                          │
                                          ┌───────────────┬──────────────┼──────────────┐
                                          ▼               ▼              ▼              ▼
                                     Bunny CDN       Stripe         SMTP/Resend     OpenAI/Groq
                                     (mídia)         (billing)      (e-mails)       (IA)
```

## 2. Decisões de arquitetura (ADRs)

### ADR-001 — Manter o monólito modular Express + Mongoose
**Contexto:** já existe uma API madura (auth, usuários, planos, Stripe, e-mails, uploads) com padrão
`repository → service → controller → router`.
**Decisão:** evoluir o mesmo projeto, criando novos módulos, em vez de reescrever. Um único processo
HTTP + um processo worker compartilhando o mesmo código de domínio.
**Consequências:** entrega mais rápida; exige disciplina para não acoplar HTTP ao domínio; worker
importa os mesmos services.

### ADR-002 — Multi-tenant por `workspaceId`
**Decisão:** todo documento de negócio tem `workspaceId`; repositórios exigem o escopo; nenhum endpoint
aceita `workspaceId` do cliente sem validar vínculo do usuário.
**Consequências:** isolamento testável; índices compostos começam por `workspaceId`.

### ADR-003 — Ingestão de webhook desacoplada (outbox)
**Decisão:** o endpoint `/webhooks/meta/instagram` apenas:
1. valida assinatura;
2. grava o evento bruto em `tb_metaWebhookEvents` com chave idempotente;
3. enfileira um job `process_webhook_event`;
4. responde `200` imediatamente.
**Consequências:** cumpre RN-011; permite replay; desacopla picos de eventos.

### ADR-004 — Fila persistente em MongoDB (`tb_jobs`)
**Contexto:** Vercel é serverless; não há processo longo. Precisamos de delays de dias e retentativas.
**Decisão:** coleção `tb_jobs` com claim atômico:
`findOneAndUpdate({ status:'pending', runAt: { $lte: now } }, { $set:{ status:'processing', lockedBy, lockedUntil } })`.
Worker roda em processo Node contínuo (Railway/Fly/VPS) **ou** em cron da Vercel a cada minuto
(`/internal/jobs/tick`, protegido por segredo) para volumes baixos.
**Consequências:** sem infraestrutura extra no MVP; migrar para SQS/QStash/Redis quando volume exigir.
**Regras:** lease de 60 s com heartbeat; máximo 5 tentativas; dead-letter em `status:'failed'`;
`idempotencyKey` única por job.

### ADR-005 — Criptografia de tokens em repouso
**Decisão:** AES-256-GCM com chave `TOKEN_ENCRYPTION_KEY` (32 bytes em base64) em env/KMS. Formato
`v1:<iv>:<tag>:<ciphertext>`; rotação versionada; nunca logar.
**Consequências:** perda da chave = reconexão obrigatória de todas as contas (documentar).

### ADR-006 — Tempo real sem Socket.io na Vercel
**Contexto:** o projeto atual usa Socket.io em `server.ts`, incompatível com funções serverless.
**Decisão:** MVP com **polling** (5 s) usando `GET /conversations?updatedSince=` e ETag. P1: SSE em
endpoint serverless (stream) ou serviço WebSocket separado (Railway) se necessário.
**Consequências:** simplicidade e custo baixo; latência de até 5 s aceitável para inbox.

### ADR-007 — Fluxo como grafo JSON versionado
**Decisão:** `tb_flows.draftGraph` (editável) e `tb_flowVersions.graph` (snapshot imutável ao publicar).
Nós têm `id`, `type`, `config`, `next`/`branches`. O motor interpreta o snapshot.
**Consequências:** execuções antigas permanecem válidas; rollback trivial; validação no backend.

### ADR-008 — Medição de uso por contadores
**Decisão:** `tb_usageCounters` com `(workspaceId, period 'YYYY-MM', metric)` e `$inc` atômico;
consulta de limite antes de enfileirar envio.
**Consequências:** leitura rápida; reconciliar mensalmente com contagem real.

### ADR-009 — Mídia espelhada no Bunny
**Decisão:** toda mídia enviada é armazenada no Bunny; fotos de perfil são baixadas e revalidadas
(URLs da Meta expiram). URLs públicas com hash.
**Consequências:** independência de URLs voláteis; custo de storage.

### ADR-010 — Front SPA React + Vite com React Flow
**Decisão:** React 19 + TypeScript + Vite, React Router, TanStack Query, Zustand, Tailwind + shadcn/ui,
`@xyflow/react` para o canvas, Recharts para gráficos. Deploy estático na Vercel com rewrite SPA.
**Consequências:** sem SSR (não há necessidade de SEO no app); build rápido; preview por PR.

### ADR-011 — API e worker no mesmo repositório, entrypoints diferentes
**Decisão:** `src/server.ts` (HTTP) e `src/worker.ts` (jobs). Build gera ambos. Deploy da API na Vercel
e do worker em Railway/Fly (recomendado a partir de ~50 contas ativas).
**Consequências:** código compartilhado; duas esteiras de deploy.

## 3. Estrutura de pastas proposta

```
API/
  src/
    config/            env, cors, constantes de limites
    domain/schemas/    coleções mongoose (tb_*)
    types/             tipos de domínio
    middleware/        auth, workspace, rbac, rateLimit, rawBody
    helpers/           cripto, datas/janela, normalização, erros
    providers/         mongoose, socket (legado), bunny, email, stripe, meta
    modules/
      auth/            login, refresh, reset
      workspaces/      workspace, membros, convites
      instagram/       conexão, tokens, webhooks, contas
      contacts/        contatos, tags, campos, segmentos
      conversations/   inbox, mensagens
      flows/           CRUD, versões, validação, publicação
      engine/          motor de execução (puro + orquestração)
      broadcasts/      campanhas e sequências
      analytics/       agregações
      billing/         planos, assinatura, uso
      integrations/    webhooks de saída, sheets
      admin/           backoffice
      jobs/            fila, tick, handlers
    webhooks/
      meta.ts          verificação + ingestão
      stripe.ts        (existente)
    server.ts
    worker.ts
  tests/
    unit/ integration/ e2e/ fixtures/
FRONT/
  src/
    app/               router, providers, layouts
    pages/             auth, dashboard, flows, inbox, contacts, ...
    features/          lógica por domínio (api hooks, components)
    components/ui/     design system
    lib/               http client, utils, formatters
    stores/            estado global
    types/             tipos compartilhados
  public/
  vercel.json
```

## 4. Deploy na Vercel

### 4.1 API
- **Runtime:** Node 22, Express como handler serverless.
- **Entrypoint:** `api/index.ts` exportando o app Express (ou build com `@vercel/node`). O
  `server.listen` só é usado em desenvolvimento local.
- **Limite de execução:** webhook deve terminar em < 5 s; qualquer trabalho pesado vai para a fila.
- **Cron:** `vercel.json` com `crons` chamando `/internal/jobs/tick` a cada minuto (plano Pro) e
  `/internal/maintenance/daily` 1x/dia. Proteger com `CRON_SECRET`.
- **Mongo:** usar Atlas com connection pooling adequado a serverless (`maxPoolSize` baixo por
  instância, reutilizar conexão global). Alternativa: MongoDB Atlas Data API (avaliar latência).
- **Não usar** `fs` local para dados persistentes; usar Bunny.
- **Variáveis de ambiente** na Vercel (Production/Preview/Development), nunca no repositório.

### 4.2 Front
- Build `vite build` → `dist/`.
- `vercel.json` com rewrite `/(.*) → /index.html` para SPA.
- Variável `VITE_API_URL` por ambiente.
- Preview deployments por PR; domínio próprio; HTTPS automático.

### 4.3 Worker (recomendado a partir do P1)
- Serviço Node contínuo (`node dist/worker.js`) em Railway/Fly/Render.
- Healthcheck `/health`; reinício automático; logs estruturados.
- Mesmo `.env` da API, com `ROLE=worker`.
- Escala horizontal com `lockedBy` (lease) — vários workers podem consumir a mesma fila.

## 5. Fluxos principais (sequência)

### 5.1 Conexão da conta
```
Front → GET /instagram/connect → redirect Facebook Login (config_id)
Meta → redirect_uri?code=... → API troca code por SUAT
API → GET /me?fields=client_business_id
API → GET /me/assigned_instagram_accounts
Front escolhe conta → POST /instagram/accounts {igId}
API → POST /{igId}/subscribed_apps (campos)
API → salva token criptografado + status
```

### 5.2 Comentário → DM
```
Meta → POST /webhooks/meta/instagram (comments)
API valida assinatura, grava evento, enfileira, 200
Worker: normaliza texto, acha fluxo ativo, verifica dedupe/cooldown
Worker: executa nó "private reply" (1 por comentário, ≤7 dias)
Meta → POST webhook (messages) quando o usuário responde
Worker: continua o fluxo na janela de 24h
```

### 5.3 Mensagem recebida
```
Webhook messages → evento → job
Worker: grava mensagem, atualiza contato/janela, verifica opt-out
Worker: resolve gatilho (keyword/first_contact) por prioridade
Worker: executa passos até delay ou fim; delays viram jobs
Envio: verifica janela + limite + plano → Send API → grava mensagem enviada
```

### 5.4 Delay de 2 dias
```
Nó delay → job run_at = agora + 2d
Worker (cron/loop) claim → verifica janela → envia ou marca blocked_window
```

## 6. Integração com o projeto atual (migração)

### 6.1 Reaproveitar
| Ativo | Uso |
|---|---|
| `tb_users`, auth JWT, refresh tokens | Login e identidade. |
| `tb_plans`, `tb_subscriptions`, Stripe | Billing (adaptar enum de planos). |
| E-mails (Handlebars/Resend/SMTP) | Boas-vindas, alertas. |
| Bunny provider | Upload de mídia e avatares. |
| Padrão repository/service/controller/router | Novos módulos. |
| `tb_webhookEvents` | Manter para Stripe; criar `tb_metaWebhookEvents` para a Meta. |

### 6.2 Criar
- `workspaces`, `workspaceMembers`, `instagramAccounts`, `contacts`, `tags`, `customFields`,
  `conversations`, `messages`, `flows`, `flowVersions`, `flowRuns`, `flowRunSteps`, `jobs`,
  `broadcasts`, `usageCounters`, `auditLogs`, `integrations`.

### 6.3 Isolar/remover depois
Módulos do produto antigo (protocolos, medicamentos, prontuários, finanças, comunidade, TTS) ficam
fora do novo roteador. Não apagar imediatamente: manter branch/tag e remover após o novo produto
estar estável. O `defaultRouter` novo registra apenas módulos do DirectFlow.

### 6.4 Banco
- Mesmo cluster Atlas, **database separado por ambiente** (`directflow_dev`, `directflow_prod`).
- Migrações versionadas (script `migrations/` com controle em `tb_migrations`).
- Índices criados por script idempotente no deploy.

## 7. Observabilidade

- **Logs:** JSON estruturado (`pino`) com `requestId`, `workspaceId`, `igAccountId`, `jobId`.
  Mascarar PII (RN-076).
- **Métricas:** webhooks recebidos/processados/falhos, lag da fila, tempo de execução de fluxo,
  erros por código da Meta, mensagens por plano.
- **Alertas:** fila > 5 min de atraso; taxa de erro de envio > 5%; token inválido; webhook sem eventos
  há 24h; falha de cobrança.
- **Tracing:** OpenTelemetry (P1) com correlação webhook → job → envio.
- **Healthchecks:** `/api/v1/health` (API), `/health` (worker).

## 8. Variáveis de ambiente (novas)

```env
# App / segurança
APP_URL=https://app.seudominio.com
API_URL=https://api.seudominio.com
JWT_KEY=...
JWT_REFRESH_KEY=...
TOKEN_ENCRYPTION_KEY=base64:32bytes
CRON_SECRET=...
WEBHOOK_VERIFY_TOKEN=...

# Meta
META_APP_ID=
META_APP_SECRET=
META_CONFIG_ID=
META_REDIRECT_URI=https://api.seudominio.com/api/v1/instagram/callback
META_GRAPH_VERSION=v27.0
META_WEBHOOK_URL=https://api.seudominio.com/webhooks/meta/instagram

# Banco / storage / billing (já existentes)
MONGO_URL=...
BUNNY_*=
STRIPE_*=
SMTP_* / RESEND_API_KEY=

# IA (P1)
OPENAI_API_KEY=
GROQ_API_KEY=
AI_PROVIDER=openai
```

## 9. Riscos técnicos e mitigação

| Risco | Impacto | Mitigação |
|---|---|---|
| Webhook lento/bloqueado | Perda de eventos e violação de SLA | Ingestão mínima + fila + monitoramento de lag |
| Limite de execução serverless | Jobs longos falham | Worker contínuo ou jobs pequenos com checkpoint |
| Rate limit da Meta | Envios falham | Token bucket por conta + backoff + priorização de respostas |
| Token revogado | Automações param | Detecção de erro 190 + alerta + fluxo de reconexão |
| Mudança de permissões/API | Quebra de integração | Versionamento `META_GRAPH_VERSION` + testes de contrato |
| Custos de IA | Prejuízo por plano | Limite de tokens por workspace + cache + modelo barato |
| Vazamento de token | Comprometimento da conta | Criptografia + rotação + auditoria + least privilege |
