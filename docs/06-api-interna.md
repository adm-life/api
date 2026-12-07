# 06 — API Interna (REST)

Base: `https://api.<dominio>/api/v1` (dev: `http://localhost:3333/api/v1`).
Autenticação: `Authorization: Bearer <access_token>` exceto rotas públicas indicadas.
Multi-tenant: o workspace ativo vem do token (`wsp` claim) ou do header `X-Workspace-Id` validado
contra o vínculo do usuário. **Nunca** confiar em `workspaceId` do body para autorização.

## 1. Convenções

### Envelope de resposta
```json
{ "success": true, "data": { }, "meta": { } }
```
```json
{
  "success": false,
  "error": {
    "code": "FLOW_INVALID",
    "message": "O fluxo possui nós desconectados.",
    "details": [{ "nodeId": "n_3", "reason": "unreachable" }],
    "requestId": "req_..."
  }
}
```

### Paginação por cursor
`GET /contacts?limit=50&cursor=<opaque>` →
```json
{ "success": true, "data": [ ... ], "meta": { "nextCursor": "...", "hasMore": true } }
```
Limite máximo 100 (200 para mensagens). Ordenação padrão `createdAt desc` ou `lastMessageAt desc`.

### Filtros
Sintaxe simples: `?status=active&tagId=...&q=texto&from=2026-01-01&to=2026-12-31`.
Filtros complexos (segmentos) via `POST /contacts/search` com JSON.

### Idempotência
`POST` de envio e de criação de recurso aceita `Idempotency-Key`. Repetição devolve o mesmo resultado
por 24 h.

### Códigos de erro
| HTTP | code | Quando |
|---|---|---|
| 400 | `VALIDATION_ERROR` | payload inválido |
| 401 | `UNAUTHENTICATED` | token ausente/expirado |
| 403 | `FORBIDDEN` / `PLAN_LIMIT` / `ROLE_REQUIRED` | sem permissão ou limite |
| 404 | `NOT_FOUND` | recurso inexistente no workspace |
| 409 | `CONFLICT` | versão desatualizada / duplicado |
| 422 | `FLOW_INVALID` / `WINDOW_CLOSED` / `OPT_OUT` | regra de negócio |
| 429 | `RATE_LIMITED` | muitas requisições |
| 502 | `META_ERROR` | falha na Graph API (inclui `metaCode`) |
| 500 | `INTERNAL_ERROR` | inesperado |

Erros da Meta são normalizados:
```json
{ "code": "META_ERROR", "message": "...", "details": { "metaCode": 190, "metaSubcode": 463, "fbtraceId": "..." } }
```

## 2. Autenticação e sessão — `/auth`

| Método | Rota | Descrição | Público |
|---|---|---|---|
| POST | `/auth/register` | cria usuário + workspace + trial | sim |
| POST | `/auth/login` | e-mail/senha → access + refresh | sim |
| POST | `/auth/refresh` | rotaciona refresh token | sim |
| POST | `/auth/logout` | revoga refresh atual | não |
| POST | `/auth/logout-all` | revoga todos | não |
| POST | `/auth/forgot-password` | envia e-mail | sim |
| POST | `/auth/reset-password` | troca senha com token | sim |
| GET | `/auth/me` | usuário + workspaces + papel | não |
| PATCH | `/auth/me` | nome, avatar, preferências | não |

**POST /auth/register**
```json
{ "name": "Ana", "lastName": "Souza", "email": "ana@ex.com", "password": "•••", "workspaceName": "Ana Creator" }
```
Resposta: `{ user, workspace, tokens: { access, refresh } }`.

## 3. Workspaces e membros — `/workspaces`

| Método | Rota | Papel mínimo | Descrição |
|---|---|---|---|
| GET | `/workspaces` | member | lista workspaces do usuário |
| POST | `/workspaces` | autenticado | cria workspace |
| GET | `/workspaces/:id` | member | detalhes |
| PATCH | `/workspaces/:id` | admin | nome, fuso, horário, opt-out, divulgação |
| DELETE | `/workspaces/:id` | owner | soft delete + agendamento LGPD |
| GET | `/workspaces/:id/members` | member | equipe |
| POST | `/workspaces/:id/invites` | admin | convida por e-mail |
| POST | `/invites/:token/accept` | autenticado | aceita convite |
| PATCH | `/workspaces/:id/members/:memberId` | admin | muda papel |
| DELETE | `/workspaces/:id/members/:memberId` | admin | remove (não pode remover owner) |
| GET | `/workspaces/:id/usage` | member | consumo do ciclo |
| GET | `/workspaces/:id/audit-logs` | admin | auditoria (paginada) |

## 4. Instagram — `/instagram`

| Método | Rota | Descrição |
|---|---|---|
| GET | `/instagram/connect` | retorna `{ loginUrl }` (monta URL com `config_id`, state assinado) |
| GET | `/instagram/callback` | **público**; recebe `code`/`state`, troca por SUAT, descobre contas, salva conexão pendente |
| GET | `/instagram/accounts` | lista contas do workspace + saúde |
| POST | `/instagram/accounts` | confirma seleção de conta após callback |
| POST | `/instagram/accounts/:id/refresh` | renova/valida token |
| POST | `/instagram/accounts/:id/subscribe` | (re)assina webhooks |
| POST | `/instagram/accounts/:id/diagnostics` | roda checklist F-14 |
| DELETE | `/instagram/accounts/:id` | desconecta |

**GET /instagram/connect** → `{ loginUrl: "https://www.facebook.com/dialog/oauth?client_id=...&config_id=...&redirect_uri=...&response_type=code&state=..." }`

**GET /instagram/callback?code=...&state=...** → troca server-to-server, retorna HTML de fechamento
(popup) ou redireciona para `${APP_URL}/onboarding/instagram?session=<id>`. Nunca expor token no front.

**GET /instagram/accounts** (exemplo)
```json
{
  "success": true,
  "data": [{
    "igAccountId": "178414...",
    "username": "ana.creator",
    "name": "Ana Creator",
    "profilePicUrl": "https://...",
    "accountType": "creator",
    "followersCount": 48210,
    "status": "connected",
    "tokenExpiresAt": null,
    "webhook": { "subscribedFields": ["comments","messages","messaging_postbacks"], "lastEventAt": "2026-12-03T13:40:00Z" },
    "permissions": ["instagram_basic","instagram_manage_messages","instagram_manage_comments"],
    "health": { "ok": true, "warnings": [] }
  }]
}
```

## 5. Contatos — `/contacts`

| Método | Rota | Descrição |
|---|---|---|
| GET | `/contacts` | lista com filtros `q`, `tagId`, `source`, `optOut`, `from`, `to` |
| POST | `/contacts/search` | filtro JSON (segmentos) |
| GET | `/contacts/:id` | detalhe + tags + campos + estatísticas |
| PATCH | `/contacts/:id` | nome, notas, campos, opt-out manual |
| DELETE | `/contacts/:id` | exclusão LGPD (assíncrona) |
| POST | `/contacts/:id/tags` | adiciona tags `{ tagIds: [] }` |
| DELETE | `/contacts/:id/tags/:tagId` | remove tag |
| GET | `/contacts/:id/timeline` | eventos (mensagens, execuções, tags) |
| POST | `/contacts/export` | gera CSV assíncrono |
| GET | `/contacts/export/:jobId` | status/link |

**PATCH /contacts/:id**
```json
{ "name": "Ana", "notes": "Lead quente", "fields": { "<fieldId>": "ana@ex.com" }, "version": 3 }
```
Conflito de versão → `409 CONFLICT`.

## 6. Tags e campos — `/tags`, `/custom-fields`

| Método | Rota | Descrição |
|---|---|---|
| GET/POST | `/tags` | lista/cria |
| PATCH/DELETE | `/tags/:id` | edita/exclui (remove de contatos em job) |
| GET/POST | `/custom-fields` | lista/cria |
| PATCH/DELETE | `/custom-fields/:id` | edita/exclui (bloqueado se `system`) |
| GET | `/custom-fields/:id/usage` | contagem de preenchimento |

## 7. Inbox — `/conversations`

| Método | Rota | Descrição |
|---|---|---|
| GET | `/conversations` | lista; filtros `status`, `assignedUserId`, `tagId`, `unread`, `window` |
| GET | `/conversations/:id` | detalhe + contato + janela |
| GET | `/conversations/:id/messages` | mensagens (cursor, `before`/`after`) |
| POST | `/conversations/:id/messages` | envia mensagem manual |
| POST | `/conversations/:id/read` | zera não lidas |
| POST | `/conversations/:id/assign` | `{ userId }` ou `null` |
| POST | `/conversations/:id/takeover` | pausa automação (RN-041) |
| POST | `/conversations/:id/release` | devolve automação |
| POST | `/conversations/:id/archive` | arquiva |
| POST | `/conversations/:id/tags` | adiciona/remove etiquetas |
| GET | `/conversations/events` | SSE (P1) ou long-poll |

**POST /conversations/:id/messages**
```json
{
  "type": "text",
  "text": "Oi Ana! Vou te ajudar agora.",
  "quickReplies": [{ "title": "Preço", "payload": "preco" }],
  "humanAgent": false
}
```
Regras: valida janela (RN-002); se fechada → `422 WINDOW_CLOSED`; `humanAgent: true` exige papel
`agent+`, confirmação explícita e justificativa (auditada). Retorna a mensagem criada com `status`.

## 8. Fluxos — `/flows`

| Método | Rota | Descrição |
|---|---|---|
| GET | `/flows` | lista com status, gatilho e stats |
| POST | `/flows` | cria rascunho (pode vir de template `templateKey`) |
| GET | `/flows/:id` | fluxo + draftGraph + versão publicada |
| PUT | `/flows/:id` | salva rascunho (optimistic lock `version`) |
| POST | `/flows/:id/validate` | retorna erros/avisos |
| POST | `/flows/:id/publish` | valida e publica (cria versão) |
| POST | `/flows/:id/pause` | pausa |
| POST | `/flows/:id/resume` | reativa |
| POST | `/flows/:id/duplicate` | duplica |
| GET | `/flows/:id/versions` | histórico |
| POST | `/flows/:id/rollback` | `{ versionId }` |
| POST | `/flows/:id/test` | executa em modo teste |
| GET | `/flows/:id/runs` | execuções (cursor, filtro status) |
| DELETE | `/flows/:id` | exige confirmação se houver runs ativos |

**POST /flows**
```json
{ "name": "Link do Reels", "templateKey": "comment_to_dm", "trigger": { "type": "comment", "config": { "keywords": ["link"] } } }
```

**POST /flows/:id/publish** → `{ versionNumber, publishedAt, warnings: [] }`.
Erros de validação: `422 FLOW_INVALID` com `details[]`.

## 9. Broadcasts (P1) — `/broadcasts`

| Método | Rota | Descrição |
|---|---|---|
| GET | `/broadcasts` | lista |
| POST | `/broadcasts` | cria rascunho |
| GET | `/broadcasts/:id` | detalhe + estatísticas |
| POST | `/broadcasts/:id/audience/preview` | estima elegíveis (janela/opt-out) |
| POST | `/broadcasts/:id/schedule` | agenda |
| POST | `/broadcasts/:id/pause` | pausa |
| POST | `/broadcasts/:id/cancel` | cancela |
| GET | `/broadcasts/:id/recipients` | por status |

Elegibilidade sempre recalculada no envio (RN-002, RN-022).

## 10. Analytics — `/analytics`

| Método | Rota | Descrição |
|---|---|---|
| GET | `/analytics/overview?from&to` | cards + série temporal |
| GET | `/analytics/flows?from&to` | ranking de fluxos |
| GET | `/analytics/messages?from&to&groupBy=day` | enviadas/recebidas/falhas |
| GET | `/analytics/contacts?from&to` | novos, opt-outs, origens |
| GET | `/analytics/funnel?funnelId` | funil (P1) |
| POST | `/analytics/export` | CSV/PDF assíncrono |

## 11. Configurações e integrações

| Método | Rota | Descrição |
|---|---|---|
| GET/PATCH | `/settings` | horário, opt-out, divulgação, fallback |
| GET/POST | `/integrations` | webhooks de saída, sheets, IA |
| PATCH/DELETE | `/integrations/:id` | edita/remove |
| POST | `/integrations/:id/test` | dispara evento de teste |
| GET | `/integrations/:id/deliveries` | últimas entregas |

## 12. Billing — `/billing`

| Método | Rota | Descrição |
|---|---|---|
| GET | `/billing/plans` | catálogo e limites |
| GET | `/billing/subscription` | assinatura atual + uso |
| POST | `/billing/checkout` | cria sessão Stripe (`planKey`, `cycle`) |
| POST | `/billing/portal` | portal do cliente |
| POST | `/billing/cancel` | cancela ao fim do ciclo |
| GET | `/billing/invoices` | histórico |

## 13. Webhooks públicos

### 13.1 Meta
```
GET  /webhooks/meta/instagram?hub.mode=subscribe&hub.verify_token=...&hub.challenge=...
POST /webhooks/meta/instagram
```
- GET: comparar `hub.verify_token` com `WEBHOOK_VERIFY_TOKEN`; responder **texto puro** com
  `hub.challenge` e status 200.
- POST: validar `X-Hub-Signature-256` com corpo bruto; gravar `tb_metaWebhookEvents`; enfileirar;
  responder `200` imediatamente. Se assinatura inválida → `401` e descartar.
- Suportar `object: "instagram"` com `entry[].changes[]` (comments) e `entry[].messaging[]`
  (messages, postbacks, reactions, seen, referrals).

### 13.2 Stripe
`POST /webhooks/stripe` (já existente) — manter validação de assinatura e idempotência.

### 13.3 Internos (protegidos por `CRON_SECRET`)
| Rota | Descrição |
|---|---|
| `POST /internal/jobs/tick` | processa até N jobs prontos (cron a cada minuto) |
| `POST /internal/maintenance/daily` | limpeza, contadores, refresh de tokens, métricas |
| `GET /internal/health` | fila, lag, últimas execuções |

## 14. Exemplo de webhook recebido (comentário)

```json
{
  "object": "instagram",
  "entry": [{
    "id": "17841400000000000",
    "time": 1768000000000,
    "changes": [{
      "field": "comments",
      "value": {
        "from": { "id": "178414...", "username": "ana" },
        "comment_id": "179...",
        "text": "EU QUERO",
        "media": { "id": "179...", "media_product_type": "REELS" }
      }
    }]
  }]
}
```
Normalização: `field=comments`, `igAccountId=entry.id`, `dedupeKey=comments:<comment_id>`.

## 15. Boas práticas de contrato

1. Nunca retornar `accessTokenEnc`, `_id` do Mongo ou campos internos.
2. Datas sempre ISO 8601 UTC.
3. IDs sempre strings.
4. Toda listagem tem `limit` máximo e cursor.
5. Toda mutação registra `updatedAt` e, quando sensível, auditoria.
6. Versionar breaking changes em `/api/v2`; nunca remover campo sem depreciação.
