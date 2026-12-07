# 05 — Modelo de Dados

## 1. Convenções

- MongoDB (Mongoose), uma coleção por agregado, prefixo `tb_`.
- Chave de negócio em UUID (`<entidade>Id`), além do `_id` do Mongo. Motivo: IDs legíveis/estáveis para
  API, exportação e idempotência.
- Todo documento de negócio tem `workspaceId` (exceto `tb_users` e catálogos globais).
- `createdAt` / `updatedAt` automáticos; `deletedAt` para soft delete quando fizer sentido.
- `version` (Number) para concorrência otimista em documentos editáveis (fluxos, contatos).
- Enums em inglês, `snake_case` em valores; texto de UI em pt-BR.
- Índices **sempre** iniciando por `workspaceId` quando a consulta é multi-tenant.
- Dados sensíveis (tokens) **nunca** em texto puro (ver `10-seguranca-lgpd.md`).

## 2. Relacionamentos

```
tb_users 1─N tb_workspaceMembers N─1 tb_workspaces
tb_workspaces 1─N tb_instagramAccounts
tb_instagramAccounts 1─N tb_contacts
tb_contacts 1─N tb_conversations 1─N tb_messages
tb_workspaces 1─N tb_flows 1─N tb_flowVersions
tb_flows 1─N tb_flowRuns 1─N tb_flowRunSteps
tb_workspaces 1─N tb_tags / tb_customFields / tb_segments
tb_workspaces 1─N tb_broadcasts 1─N tb_broadcastRecipients
tb_workspaces 1─N tb_usageCounters / tb_auditLogs / tb_integrations
tb_webhookEvents (global, referência por igAccountId)
tb_jobs (global, payload com workspaceId)
```

## 3. Coleções reaproveitadas do projeto atual

| Coleção | Ajuste |
|---|---|
| `tb_users` | Manter; adicionar `defaultWorkspaceId`, `lastLoginAt`, `twoFactorEnabled` (P1). O enum `level` atual (`free/basic/pro/enterprise/admin/gift`) será mapeado para os novos planos. |
| `tb_plans` | Substituir catálogo por `free/pro/business/agency` com `limits` JSON. |
| `tb_subscriptions` | Manter integração Stripe; adicionar `workspaceId` como dono da assinatura. |
| `tb_refreshTokens` | Manter, com rotação e revogação. |
| `tb_webhookEvents` | **Não reutilizar** o schema atual (específico de Stripe). Criar `tb_metaWebhookEvents`; manter o existente para Stripe. |
| `tb_payments`, `tb_invoices` | Manter para billing. |

## 4. Coleções novas

### 4.1 `tb_workspaces`

| Campo | Tipo | Notas |
|---|---|---|
| workspaceId | string (uuid) | único |
| name | string | 2–80 chars |
| slug | string | único global, usado em URLs |
| ownerUserId | string | FK `tb_users.userId` |
| planKey | enum `free/pro/business/agency` | denormalizado |
| timezone | string | padrão `America/Sao_Paulo` |
| locale | string | padrão `pt-BR` |
| quietHours | `{ start: "22:00", end: "08:00", enabled: boolean }` | RN-040 |
| automationDisclosure | `{ enabled: boolean, text: string }` | RN-021 |
| optOutKeywords | string[] | padrão `["sair","parar","cancelar","stop"]` |
| status | enum `active/suspended/cancelled` | |
| trialEndsAt | Date \| null | RN-062 |
| onboarding | `{ step: number, completedAt: Date \| null, checklist: object }` | F-07 |
| settings | Mixed | preferências diversas |
| deletedAt | Date \| null | |

**Índices:** `{ workspaceId: 1 }` (único), `{ slug: 1 }` (único), `{ ownerUserId: 1 }`.

### 4.2 `tb_workspaceMembers`

| Campo | Tipo | Notas |
|---|---|---|
| memberId | string | |
| workspaceId | string | |
| userId | string | |
| role | enum `owner/admin/agent/viewer` | F-03 |
| status | enum `active/invited/disabled` | |
| invitedByUserId | string \| null | |
| lastActiveAt | Date \| null | |

**Índices:** `{ workspaceId: 1, userId: 1 }` único; `{ userId: 1 }`.

### 4.3 `tb_workspaceInvites`

`inviteId`, `workspaceId`, `email`, `role`, `tokenHash`, `expiresAt`, `acceptedAt`, `invitedByUserId`.
**Índices:** `{ tokenHash: 1 }` único; TTL em `expiresAt` (após 30 dias).

### 4.4 `tb_instagramAccounts`

| Campo | Tipo | Notas |
|---|---|---|
| igAccountId | string | ID da conta profissional na Meta |
| workspaceId | string | |
| username | string | @ sem arroba |
| name | string | |
| profilePicUrl | string | URL Meta (volátil) |
| profilePicMirrorUrl | string | Bunny |
| accountType | enum `business/creator` | |
| followersCount | number | |
| clientBusinessId | string | necessário para refresh do SUAT |
| accessTokenEnc | string | AES-256-GCM (RN-070) |
| tokenType | enum `suat/instagram_user/facebook_page` | |
| tokenExpiresAt | Date \| null | SUAT pode ser `null` (nunca expira) |
| tokenLastRefreshedAt | Date \| null | |
| permissions | string[] | concedidas |
| configId | string | `config_id` usado |
| webhookSubscribedFields | string[] | |
| webhookSubscribedAt | Date \| null | |
| webhookLastEventAt | Date \| null | saúde (F-11) |
| status | enum `connected/needs_reauth/disconnected/error` | |
| lastError | `{ code, message, at }` \| null | |
| connectedByUserId | string | |
| connectedAt | Date | |
| deletedAt | Date \| null | |

**Índices:** `{ igAccountId: 1 }` único; `{ workspaceId: 1, status: 1 }`;
`{ status: 1, webhookLastEventAt: 1 }`.

### 4.5 `tb_contacts`

| Campo | Tipo | Notas |
|---|---|---|
| contactId | string | |
| workspaceId | string | |
| igAccountId | string | conta que recebeu o contato |
| igsid | string | Instagram-scoped ID |
| username | string | pode mudar; não é chave |
| name | string \| null | |
| profilePicUrl | string \| null | |
| profilePicMirrorUrl | string \| null | |
| followerCount | number \| null | |
| isUserFollowBusiness | boolean \| null | RN-042 |
| isBusinessFollowUser | boolean \| null | |
| isVerifiedUser | boolean \| null | |
| source | enum `comment/dm/story_reply/story_mention/ad/import/manual` | |
| sourceDetail | `{ postId?, commentId?, adId?, ref?, storyId? }` | |
| tags | string[] | `tagId` |
| fields | `Record<fieldId, string \| number \| boolean \| Date \| null>` | valores |
| optOutAt | Date \| null | RN-022 |
| optOutReason | string \| null | |
| automationPausedUntil | Date \| null | RN-041 |
| blockedAt | Date \| null | bloqueio manual |
| firstSeenAt | Date | |
| lastInboundAt | Date \| null | define janela |
| lastOutboundAt | Date \| null | |
| lastInteractionAt | Date \| null | |
| profileRefreshedAt | Date \| null | RN-051 |
| notes | string \| null | nota interna do contato |
| locale | string \| null | |
| version | number | concorrência |
| deletedAt | Date \| null | |

**Índices:**
- `{ workspaceId: 1, igAccountId: 1, igsid: 1 }` **único** (RN-050)
- `{ workspaceId: 1, username: 1 }`
- `{ workspaceId: 1, tags: 1, lastInteractionAt: -1 }`
- `{ workspaceId: 1, lastInteractionAt: -1 }`
- `{ workspaceId: 1, optOutAt: 1 }`
- `{ workspaceId: 1, "fields.<fieldId>": 1 }` (criado dinamicamente por campo pesquisável, P1)

### 4.6 `tb_tags`

`tagId`, `workspaceId`, `name`, `slug` (lowercase, sem acento), `color`, `description`,
`contactCount` (denormalizado), `createdByUserId`.
**Índices:** `{ workspaceId: 1, slug: 1 }` único; `{ workspaceId: 1, name: 1 }`.

### 4.7 `tb_customFields`

`fieldId`, `workspaceId`, `key` (slug), `label`, `type` enum `text/number/date/boolean/select`,
`options` string[], `required`, `defaultValue`, `system` (boolean; campos do sistema não editáveis),
`position`, `usageCount`.
**Índices:** `{ workspaceId: 1, key: 1 }` único.

Campos de sistema sugeridos: `email`, `phone`, `city`, `instagram_username`, `lead_score`.

### 4.8 `tb_segments` (P1)

`segmentId`, `workspaceId`, `name`, `filter` (JSON declarativo), `estimatedCount`, `lastComputedAt`.
**Índices:** `{ workspaceId: 1, name: 1 }` único.

Exemplo de `filter`:
```json
{
  "op": "and",
  "conditions": [
    { "field": "tags", "operator": "contains", "value": "<tagId>" },
    { "field": "fields.email", "operator": "exists", "value": true },
    { "field": "lastInteractionAt", "operator": "gte", "value": "2026-11-01" }
  ]
}
```

### 4.9 `tb_conversations`

| Campo | Tipo | Notas |
|---|---|---|
| conversationId | string | |
| workspaceId | string | |
| igAccountId | string | |
| contactId | string | |
| status | enum `open/archived/closed` | |
| assignedUserId | string \| null | |
| assignedAt | Date \| null | |
| tags | string[] | etiquetas da conversa |
| unreadCount | number | |
| lastMessageAt | Date | |
| lastMessagePreview | string | texto/mídia truncado |
| lastMessageDirection | enum `inbound/outbound` | |
| windowExpiresAt | Date \| null | RN-002 |
| windowType | enum `standard_24h/ctd_7d/human_agent_7d/none` | |
| automationPausedUntil | Date \| null | takeover |
| priority | enum `low/normal/high/urgent` | P1 |
| snoozedUntil | Date \| null | P1 |
| closedAt | Date \| null | |

**Índices:** `{ workspaceId: 1, contactId: 1, igAccountId: 1 }` único;
`{ workspaceId: 1, lastMessageAt: -1 }`; `{ workspaceId: 1, assignedUserId: 1, status: 1 }`;
`{ workspaceId: 1, tags: 1 }`.

### 4.10 `tb_messages`

| Campo | Tipo | Notas |
|---|---|---|
| messageId | string | interno |
| workspaceId | string | |
| igAccountId | string | |
| conversationId | string | |
| contactId | string | |
| mid | string \| null | ID da Meta (único quando existe) |
| direction | enum `inbound/outbound` | |
| source | enum `contact/automation/agent/broadcast/ai/echo/system` | |
| type | enum `text/image/video/audio/file/story_reply/share/reaction/postback/quick_reply/template/unsupported` | |
| text | string \| null | |
| attachments | `{ type, url, attachmentId?, mime?, size? }[]` | |
| buttons | `{ type, title, url?, payload? }[]` | |
| quickReplies | `{ title, payload }[]` | |
| payload | Mixed | evento bruto normalizado |
| replyTo | `{ mid, preview? }` \| null | |
| sentAt | Date | |
| deliveredAt / readAt | Date \| null | |
| status | enum `queued/sent/delivered/read/failed/blocked_window` | |
| error | `{ code, subcode?, message, type? }` \| null | |
| flowRunId | string \| null | |
| agentUserId | string \| null | |
| isTest | boolean | |
| deletedAt | Date \| null | (apenas local) |

**Índices:** `{ workspaceId: 1, conversationId: 1, sentAt: -1 }`; `{ mid: 1 }` único (sparse);
`{ workspaceId: 1, sentAt: -1 }`; `{ flowRunId: 1 }`; TTL opcional em `sentAt` (24 meses, RN-056).

### 4.11 `tb_flows`

| Campo | Tipo | Notas |
|---|---|---|
| flowId | string | |
| workspaceId | string | |
| name | string | |
| description | string \| null | |
| status | enum `draft/active/paused/archived` | |
| priority | number | RN-031 (maior vence) |
| trigger | `{ type, config }` | resumo denormalizado |
| draftGraph | `{ nodes, edges, viewport }` | editável |
| publishedVersionId | string \| null | |
| stats | `{ runs, completed, failed, messagesSent, clicks }` | denormalizado |
| lastPublishedAt | Date \| null | |
| createdByUserId / updatedByUserId | string | |
| version | number | |
| deletedAt | Date \| null | |

**Índices:** `{ workspaceId: 1, status: 1, priority: -1 }`; `{ workspaceId: 1, updatedAt: -1 }`;
`{ workspaceId: 1, "trigger.type": 1 }`.

### 4.12 `tb_flowVersions`

`flowVersionId`, `flowId`, `workspaceId`, `versionNumber`, `graph` (snapshot imutável), `trigger`,
`publishedByUserId`, `publishedAt`, `changelog`.
**Índices:** `{ flowId: 1, versionNumber: -1 }` único; `{ workspaceId: 1, publishedAt: -1 }`.

### 4.13 `tb_flowRuns`

| Campo | Tipo | Notas |
|---|---|---|
| flowRunId | string | |
| workspaceId | string | |
| flowId | string | |
| flowVersionId | string | |
| contactId | string | |
| conversationId | string \| null | |
| igAccountId | string | |
| status | enum `running/waiting/completed/failed/cancelled/blocked` | |
| currentNodeId | string \| null | |
| context | Mixed | variáveis, contadores, branch |
| stepsCount | number | guarda de loop (RN-038) |
| jumpDepth | number | |
| triggerEventId | string | dedupe |
| dedupeKey | string | único por evento |
| isTest | boolean | |
| startedAt / endedAt | Date | |
| nextRunAt | Date \| null | delay |
| error | `{ code, message, nodeId }` \| null | |

**Índices:** `{ workspaceId: 1, startedAt: -1 }`; `{ flowId: 1, status: 1 }`;
`{ contactId: 1, status: 1 }`; `{ dedupeKey: 1 }` único; `{ status: 1, nextRunAt: 1 }`.

### 4.14 `tb_flowRunSteps`

`stepId`, `flowRunId`, `workspaceId`, `nodeId`, `nodeType`, `status`
(`started/succeeded/failed/skipped/blocked`), `attempt`, `input`, `output`, `error`, `startedAt`,
`endedAt`.

**Índices:** `{ flowRunId: 1, startedAt: 1 }`; TTL 12 meses (RN-056).

### 4.15 `tb_jobs`

| Campo | Tipo | Notas |
|---|---|---|
| jobId | string | |
| type | enum `process_webhook_event/run_flow_step/send_message/send_broadcast/refresh_tokens/daily_maintenance` | |
| payload | Mixed | inclui workspaceId |
| status | enum `pending/processing/done/failed/cancelled` | |
| runAt | Date | agendamento/delay |
| attempts | number | |
| maxAttempts | number | padrão 5 |
| lockedBy | string \| null | worker id |
| lockedUntil | Date \| null | lease |
| idempotencyKey | string | único |
| lastError | string \| null | |
| completedAt | Date \| null | |

**Índices:** `{ status: 1, runAt: 1 }`; `{ idempotencyKey: 1 }` único;
`{ lockedUntil: 1 }` (recuperação de leases órfãos); TTL 7 dias para `done`.

### 4.16 `tb_metaWebhookEvents`

`eventId`, `source` (`instagram`), `objectType`, `field` (`comments/messages/...`), `igAccountId`,
`dedupeKey` (ex.: `comments:<commentId>` ou `messages:<mid>`), `payload` (bruto), `status`
(`received/processing/processed/failed/ignored`), `attempts`, `error`, `receivedAt`, `processedAt`.
**Índices:** `{ dedupeKey: 1 }` único; `{ status: 1, receivedAt: 1 }`;
`{ igAccountId: 1, receivedAt: -1 }`; TTL 90 dias.

### 4.17 `tb_broadcasts` (P1)

`broadcastId`, `workspaceId`, `igAccountId`, `name`, `status`
(`draft/scheduled/sending/sent/paused/cancelled/failed`), `audience`
(`{ segmentId?, filter?, estimatedCount }`), `message` (`{ type, text, buttons, attachments }`),
`scheduledAt`, `timezone`, `stats` (`{ targeted, sent, delivered, failed, replies, clicks, optOuts }`),
`createdByUserId`, `startedAt`, `finishedAt`.

**Índices:** `{ workspaceId: 1, createdAt: -1 }`; `{ status: 1, scheduledAt: 1 }`.

### 4.18 `tb_broadcastRecipients`

`recipientId`, `broadcastId`, `workspaceId`, `contactId`, `status`
(`pending/sent/failed/skipped`), `reason`, `messageId`, `sentAt`.
**Índices:** `{ broadcastId: 1, status: 1 }`; `{ broadcastId: 1, contactId: 1 }` único.

### 4.19 `tb_usageCounters`

`workspaceId`, `period` (`YYYY-MM`), `metric` (`messages_automated/contacts_active/flows_runs/ai_tokens`),
`value`, `updatedAt`.
**Índices:** `{ workspaceId: 1, period: 1, metric: 1 }` único.

### 4.20 `tb_auditLogs`

`logId`, `workspaceId`, `actorUserId`, `action` (ex.: `flow.publish`, `ig.disconnect`,
`contact.export`), `entityType`, `entityId`, `before`, `after`, `ip`, `userAgent`, `createdAt`.
**Índices:** `{ workspaceId: 1, createdAt: -1 }`; `{ entityType: 1, entityId: 1 }`; TTL 5 anos.

### 4.21 `tb_integrations` (P1)

`integrationId`, `workspaceId`, `type` (`webhook/sheets/zapier/ai`), `name`, `configEnc` (segredos
criptografados), `status`, `lastDeliveryAt`, `lastError`.
**Índices:** `{ workspaceId: 1, type: 1 }`.

### 4.22 `tb_aiKnowledge` (P1)

`articleId`, `workspaceId`, `title`, `content`, `sourceUrl`, `status`, `tokenCount`,
`embedding` (opcional; avaliar Atlas Vector Search).
**Índices:** `{ workspaceId: 1, status: 1 }`.

## 5. Formato do grafo de fluxo

```json
{
  "nodes": [
    {
      "id": "n_trigger",
      "type": "trigger.comment",
      "position": { "x": 0, "y": 0 },
      "config": {
        "mediaScope": "any",
        "keywords": ["link", "eu quero"],
        "match": "contains",
        "ignoreCase": true,
        "ignoreAccents": true,
        "includeReplies": false
      }
    },
    {
      "id": "n_msg_1",
      "type": "message.send",
      "position": { "x": 260, "y": 0 },
      "config": {
        "text": "Oi {{first_name}}! Aqui está o link:",
        "buttons": [{ "type": "web_url", "title": "Abrir", "url": "https://..." }],
        "quickReplies": []
      }
    },
    {
      "id": "n_delay",
      "type": "logic.delay",
      "position": { "x": 520, "y": 0 },
      "config": { "amount": 1, "unit": "day" }
    },
    {
      "id": "n_end",
      "type": "flow.end",
      "position": { "x": 780, "y": 0 },
      "config": {}
    }
  ],
  "edges": [
    { "id": "e1", "source": "n_trigger", "sourceHandle": "out", "target": "n_msg_1" },
    { "id": "e2", "source": "n_msg_1", "sourceHandle": "out", "target": "n_delay" },
    { "id": "e3", "source": "n_delay", "sourceHandle": "out", "target": "n_end" }
  ],
  "viewport": { "x": 0, "y": 0, "zoom": 1 }
}
```

Regras de integridade: todo nó alcançável a partir do gatilho; exatamente um `trigger.*` por fluxo;
sem ciclos não intencionais (permitido apenas com nó de espera e limite de voltas); `flow.end`
obrigatório em todo caminho.

> **Formato persistido na implementação:** o editor React Flow salva nós como
> `{ id, type: "flow", position, data: { kind, ... } }` e arestas `{ source, target, sourceHandle? }`.
> O motor normaliza os dois formatos (`nodeKind()`/`nodeConfig()` em `graph.ts`), portanto o formato
> semântico acima também é aceito. Templates e validação vivem em
> `API/src/modules/directflow/{templates,graph}.ts`.

## 6. Estratégia de índices e performance

1. **Paginação por cursor** (`lastMessageAt`/`_id`) nas listas grandes (mensagens, contatos).
2. **Índices compostos** cobrindo filtro + ordenação; revisar com `explain()` os top 10 queries.
3. **Contadores denormalizados** (`contactCount`, `unreadCount`, `stats`) atualizados com `$inc`.
4. **Agregações pesadas** (analytics) rodam em jobs diários e gravam em `tb_dailyMetrics` (P1),
   evitando `$group` em coleções grandes a cada request.
5. **Arquivamento**: mensagens > 12 meses podem ir para coleção fria (P2).
6. **Limite de documento:** mensagens guardam apenas o necessário; payload bruto fica em
   `tb_metaWebhookEvents` com TTL.

## 7. Seeds e dados de exemplo

- Workspace demo `demo` com conta IG fake (`igAccountId: "17841400000000000"`).
- 3 fluxos de exemplo (comment-to-DM, keyword, welcome) em `draft`.
- 20 contatos fictícios com tags `lead`, `cliente`, `vip`.
- Nunca commitar seeds com dados reais ou tokens.

## 8. Migrações

- Scripts em `API/migrations/NNNN-descricao.ts` executados em ordem, registrados em `tb_migrations`.
- Toda migração deve ser idempotente e ter rollback documentado.
- Criar índices via script separado (`npm run db:indexes`) após deploy do código.
- Nunca renomear campo em produção sem período de compatibilidade (ler os dois, escrever o novo).
