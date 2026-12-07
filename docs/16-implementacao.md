# 16 — Status da Implementação

> Atualizado em 03/12/2026. Este arquivo registra o que já existe no código, como rodar e o que falta.

## 1. Entregue nesta etapa

### 1.1 Frontend (`FRONT/`)
Scaffold completo, buildando e pronto para a Vercel:

| Tela | Rota | Estado |
|---|---|---|
| Login | `/login` | Funcional em modo demonstração |
| Criar conta | `/register` | Funcional em modo demonstração |
| Onboarding (4 passos) | `/onboarding` | Conexão simulada, objetivo, template e conclusão |
| Dashboard | `/` | KPIs, gráfico, alertas, top fluxos |
| Automações | `/flows` | Lista, busca, filtro, ativar/pausar, criar |
| Editor de fluxo | `/flows/:id` | React Flow, paleta, inspector, preview, publicar |
| Inbox | `/inbox` | Lista, thread, envio, etiquetas, janela 24h |
| Contatos | `/contacts` | Tabela, filtros, edição, opt-out |
| Métricas | `/analytics` | Cards, gráficos, ranking |
| Configurações | `/settings/*` | Perfil, workspace, equipe, Instagram, tags, integrações, billing |
| 404 | `*` | — |

**Modo demonstração:** sem `VITE_API_URL`, todas as chamadas usam dados mockados em memória e qualquer
e-mail/senha entra. Isso permite validar UX sem backend.

**Stack:** React 19, TypeScript, Vite 6, Tailwind, React Router 7, TanStack Query, Zustand,
React Hook Form + Zod, React Flow 12, Recharts, sonner, lucide.

**Build:** `npm install && npm run build` → `dist/` (testado, sem erros).
**Deploy:** `vercel.json` com rewrite SPA; definir `VITE_API_URL` em Production/Preview.

### 1.2 Backend (`API/src/modules/directflow/`)
Primeira fatia vertical da Fase 1, isolada do produto antigo e montada em `/api/v1/df`:

| Rota | Descrição |
|---|---|
| `POST /api/v1/df/auth/register` | Cria usuário + workspace + membership + trial |
| `POST /api/v1/df/auth/login` | Login e emissão de JWT |
| `GET /api/v1/df/auth/me` | Usuário + workspace |
| `GET /api/v1/df/workspaces/current` | Workspace, papel e uso |
| `PATCH /api/v1/df/workspaces/current` | Nome, fuso, opt-out, horário |
| `GET /api/v1/df/instagram/connect` | Gera URL de login da Meta com `state` assinado |
| `GET /api/v1/df/instagram/callback` | Troca `code` por SUAT, descobre contas, assina webhooks |
| `GET /api/v1/df/instagram/accounts` | Lista contas (sem token) |
| `POST /api/v1/df/instagram/accounts/:id/subscribe` | Reassina webhooks |
| `POST /api/v1/df/instagram/accounts/:id/diagnostics` | Checklist de saúde |
| `DELETE /api/v1/df/instagram/accounts/:id` | Desconecta |
| `GET /api/v1/df/contacts` | Lista com busca/tag/paginação |
| `GET/PATCH/DELETE /api/v1/df/contacts/:id` | Detalhe, edição, exclusão LGPD |
| `GET /api/v1/df/conversations` | Lista conversas com janela e contato |
| `GET /api/v1/df/conversations/:id/messages` | Histórico |
| `POST /api/v1/df/conversations/:id/messages` | Envio manual com validação de janela |
| `POST /api/v1/df/conversations/:id/read` | Marca lida |
| `POST /api/v1/df/conversations/:id/assign` | Atribui agente |
| `POST /api/v1/df/conversations/:id/takeover` | Pausa automação por 24h |
| `POST /api/v1/df/conversations/:id/release` | Devolve automação |
| `GET/POST /api/v1/df/flows` | Lista e cria fluxos (com template) |
| `GET/PUT/DELETE /api/v1/df/flows/:id` | Detalhe, rascunho (optimistic lock) e exclusão |
| `POST /api/v1/df/flows/:id/validate` | Validação do grafo |
| `POST /api/v1/df/flows/:id/publish` | Publica versão imutável |
| `POST /api/v1/df/flows/:id/pause` / `resume` | Ativa/pausa |
| `POST /api/v1/df/flows/:id/duplicate` | Duplica |
| `POST /api/v1/df/flows/:id/test` | Simulação sem enviar |
| `GET /api/v1/df/flows/:id/runs` | Execuções |
| `GET /api/v1/df/flows/:id/versions` | Histórico |
| `POST /api/v1/df/flows/:id/rollback` | Reverte versão |
| `POST /api/v1/df/internal/jobs/tick` | Processa jobs (protegido por `CRON_SECRET`) |
| `GET /api/v1/df/analytics/overview` | KPIs, série de 14 dias, top fluxos e alertas |
| `GET/POST/DELETE /api/v1/df/tags` | Catálogo de etiquetas com contagem por contato |
| `GET/POST/PATCH/DELETE /api/v1/df/custom-fields` | Campos personalizados |
| `GET /api/v1/df/flows/:id/runs/:runId` | Execução + passos detalhados |
| `GET/POST /webhooks/meta/instagram` | Verificação e ingestão de webhooks |

**Implementado no backend:**
- Schemas: `tb_workspaces`, `tb_workspaceMembers`, `tb_instagramAccounts`, `tb_contacts`,
  `tb_conversations`, `tb_messages`, `tb_metaWebhookEvents`.
- Criptografia AES-256-GCM de tokens (`crypto.ts`).
- Cliente Graph API (`meta.ts`): OAuth, contas, subscribe, perfil, envio, private reply.
- Janela de 24h (`window.ts`).
- Webhook com validação `X-Hub-Signature-256`, dedupe e normalização de comentários/mensagens/echo.
- Ingestão de contato/conversa/mensagem, atualização de janela e unread.
- Envio manual com checagem de janela, opt-out e tratamento de erro da Meta.

## 2. Como rodar localmente

### 2.1 API
```bash
cd API
npm install
npm run dev
```
Variáveis adicionais (exemplo em `API/.env.directflow.example`):
```env
META_APP_ID=
META_APP_SECRET=
META_CONFIG_ID=
META_REDIRECT_URI=http://localhost:3333/api/v1/df/instagram/callback
META_GRAPH_VERSION=v27.0
WEBHOOK_VERIFY_TOKEN=directflow-dev-verify
TOKEN_ENCRYPTION_KEY=<32 bytes em base64>
DF_APP_URL=http://localhost:5173
DF_API_URL=http://localhost:3333
```
O restante (`MONGO_URL`, `JWT_KEY`) já existe no `.env` do projeto.

### 2.2 Front
```bash
cd FRONT
npm install
npm run dev
```
Sem `VITE_API_URL`, roda em modo demonstração. Para conectar na API:
```env
VITE_API_URL=http://localhost:3333
```

### 2.3 Webhook local
A Meta exige HTTPS público. Opções: túnel (Cloudflare Tunnel/ngrok) apontando para
`http://localhost:3333/webhooks/meta/instagram` e cadastrar a URL no App Dashboard.

## 3. Configuração na Meta (passo a passo)

1. **Redirect URI:** `https://api.<dominio>/api/v1/df/instagram/callback` (HTTPS).
2. **Webhook URL:** `https://api.<dominio>/webhooks/meta/instagram`.
3. **Verify token:** o mesmo de `WEBHOOK_VERIFY_TOKEN`.
4. Assinar campos: `comments`, `messages`, `messaging_postbacks`, `messaging_seen`,
   `message_reactions`, `messaging_referral`.
5. Conectar uma conta profissional pública de teste.
6. Rodar o diagnóstico em `POST /accounts/:id/diagnostics`.

## 4. O que ainda falta (próximas tarefas)

### Fase 1 (concluir)
- [ ] Testes de integração com `mongodb-memory-server` e Graph API mockada.
- [ ] Migrar o processamento inline do webhook para a fila durável em produção.
- [ ] Refresh/validação periódica do SUAT e alerta de `needs_reauth`.
- [ ] Upload de mídia (Bunny) e envio de imagem/vídeo/PDF pela inbox.
- [ ] SSE/polling real do inbox (hoje o front é mock).
- [ ] Mapear 100% das respostas reais no cliente do front (contatos e conversas).
- [ ] Página de callback do front (`/settings/instagram`) lendo `connected`/`error`.

### Fase 2 (motor) — **entregue nesta etapa**
- [x] Schemas `tb_flows`, `tb_flowVersions`, `tb_flowRuns`, `tb_flowRunSteps`, `tb_jobs`.
- [x] CRUD, validação, versionamento, rollback, duplicação e teste de fluxos (`/api/v1/df/flows`).
- [x] Motor de execução P0: gatilho, mensagem, private reply, delay, condição, randomizador, tag, campo, pausa e fim.
- [x] Resolução de gatilhos por prioridade e matching de palavra-chave (sem acento/caixa, palavra inteira).
- [x] Templates comment-to-DM, keyword, boas-vindas, captura de e-mail e FAQ.
- [x] Fila de jobs com lease, retry/backoff, dead-letter e endpoint de tick.
- [x] Editor carregando, salvando e publicando o grafo real, com configuração de gatilho e forma de envio.
- [x] Testes unitários do motor (17 casos) passando.

### Fase 3
- [x] Tags e campos personalizados (endpoints + tela de tags).
- [x] Analytics reais (overview + dashboard).
- [x] Inbox real com polling de mensagens (5 s).
- [x] Imagem por URL no editor e envio pelo motor.
- [x] Condição no editor (campo/operador/valor) com dois caminhos.
- [x] Trava persistente de private reply (`tb_privateReplies`).
- [x] Webhook durável: `process_webhook_event` na fila (ou inline em dev).
- [ ] Billing/limites.
- [ ] Exportação e exclusão assíncrona.
- [ ] Convites e RBAC completo.

## 5. Limitações conhecidas

1. **Webhook** usa fila quando `DF_INLINE_JOBS=false`; em dev o padrão é inline. Configure
   `DF_WORKER_ENABLED=true` + `CRON_SECRET` em produção.
2. **Execução do fluxo é síncrona ao evento**; delays usam `tb_jobs` + worker/tick.
3. **Front em modo demonstração por padrão.** Editor, inbox, contatos, dashboard e tags já têm
   caminho real; broadcasts/IA ainda não existem.
4. **Testes de integração** existem via `npm run test:smoke` (Mongo isolado + stub da Meta).
5. **Mídia** suporta URL de imagem; upload próprio (Bunny) ainda não está na UI.
6. **Randomizador** existe no motor, mas não na paleta do editor.

## 6. Comandos de verificação

```bash
cd API && npm run build
cd API && npm test          # 75 testes unitários
cd API && npm run test:smoke
cd FRONT && npm run build
```

### Smoke de integração (`npm run test:smoke`)

O script `scripts/directflow-smoke.ts` conecta no cluster do `.env`, mas em um **banco separado**
(`directflow_test`) e **derruba apenas esse banco** no início e no fim. Ele não chama a Meta real:
`meta.sendMessage` é substituído por um stub.

Cobre:
1. Criação e publicação de fluxo por template.
2. Comentário → private reply, tag `lead` e métricas do fluxo.
3. Dedupe do mesmo evento (não reenvia).
4. Janela de 24h fechada → execução `blocked`.
5. Delay → execução `waiting` + job `resume_run`.
6. Publicação inválida rejeitada pela validação.

Resultado da execução em 03/12/2026: **✅ 3 execuções, 2 mensagens, 1 job** (banco limpo ao final).
