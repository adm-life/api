# 08 — Motor de Automação (Flow Engine)

## 1. Conceitos

| Conceito | Definição |
|---|---|
| **Fluxo (`flow`)** | Automação com um gatilho e um grafo de nós. |
| **Versão (`flowVersion`)** | Snapshot imutável do grafo no momento da publicação. |
| **Gatilho (`trigger`)** | Evento que inicia uma execução (comentário, DM, primeiro contato...). |
| **Execução (`flowRun`)** | Instância do fluxo para um contato, com contexto e estado. |
| **Passo (`flowRunStep`)** | Execução de um nó dentro de uma execução. |
| **Job** | Unidade persistente de trabalho (processar evento, enviar, acordar delay). |
| **Contexto** | Variáveis da execução (contato, campos, resultado de nós). |

O motor é **event-driven + state machine persistida**. Nada fica em memória entre passos: qualquer
worker pode retomar qualquer execução.

## 2. Gatilhos

| Tipo | Config | Quando dispara |
|---|---|---|
| `trigger.comment` | `mediaScope: any/specific`, `mediaIds[]`, `keywords[]`, `match`, `includeReplies`, `publicReply` | Webhook `comments` |
| `trigger.dm_keyword` | `keywords[]`, `match`, `caseSensitive` | Mensagem inbound que casa |
| `trigger.first_contact` | `onlyIfNoPreviousMessage` (sempre true) | Primeira mensagem do contato com a conta |
| `trigger.story_reply` | `keywords[]` (opcional), `anyStory` | Mensagem com `reply_to` de story |
| `trigger.postback` | `payloads[]` | Clique em botão/icebreaker/menu |
| `trigger.referral` | `refs[]` | `messaging_referral` (ig.me/anúncio) |
| `trigger.optin` | — | `messaging_optins` (P1) |
| `trigger.manual` | — | Disparo manual pelo inbox/teste |

### 2.1 Resolução de gatilho (ordem)
1. Filtrar fluxos `active` da conta IG que recebeu o evento.
2. Filtrar por tipo compatível com o evento.
3. Aplicar matching (palavra-chave/escopo/post).
4. Ordenar por `priority DESC`, depois especificidade (post específico > qualquer; palavra exata >
   contém; keyword > sem keyword), depois `createdAt ASC` (RN-031).
5. Executar o primeiro. Se o fluxo tiver `continueOtherFlows: true`, seguir para o próximo (P1).

### 2.2 Matching de palavra-chave
```
normalize(text):
  NFD → remove diacríticos → lowercase → substitui pontuação por espaço
  → colapsa espaços → trim
```
| Modo | Regra | Exemplo (keyword `link`) |
|---|---|---|
| `exact` | texto normalizado == keyword | "link" ✅, "quero link" ❌ |
| `contains` (padrão) | keyword como palavra/frase inteira | "quero o link!!" ✅, "linkedin" ❌ |
| `starts_with` | texto começa com keyword | "link do produto" ✅ |
| `regex` | regex com flags, timeout 50 ms | `^link\b` |
| `any` | sem keyword | qualquer mensagem |

Implementação `contains`: escapar keyword, montar `(^|\s)keyword(\s|$)` sobre texto normalizado.
Nunca usar `includes()` puro (evita "linkedin" casar com "link").

## 3. Catálogo de nós

> `config` é validado por schema Zod no backend. `next` é o handle de saída.

### 3.1 Mensagens

#### `message.send`
```json
{
  "text": "Oi {{first_name}}! Aqui está:",
  "attachments": [{ "type": "image", "url": "https://cdn.../banner.jpg" }],
  "buttons": [{ "type": "web_url", "title": "Abrir link", "url": "https://..." }],
  "quickReplies": [{ "title": "Quero outro", "payload": "outro" }],
  "delayTypingMs": 800
}
```
- Valida 1000 bytes, botões ≤ 3, quick replies ≤ 13, mídia.
- Suporta variáveis. Se `text` ficar vazio após render, erro de validação.
- Saída: `out`.

#### `message.private_reply`
Envia DM vinculada a um comentário. **1 por comentário, 7 dias, live somente durante** (RN-005).
- Saída `out`; `blocked` se já enviado/expirado.

#### `message.comment_reply`
Resposta pública no comentário. Texto ≤ 2200 caracteres (limite do Instagram) e sem links
desencorajados pela Meta. Saída `out`.

#### `message.template`
Template genérico com cards (P1): imagem, título, subtítulo, até 3 botões.

### 3.2 Lógica

#### `logic.delay`
```json
{ "amount": 2, "unit": "hours" }
```
- Cria job com `runAt`; run vira `waiting`.
- Ao acordar: verifica janela e horário de silêncio; se bloqueado → handle `timeout` (se existir) ou
  encerra `blocked_window`.
- Unidades: `seconds`, `minutes`, `hours`, `days` (máx. 30 dias).

#### `logic.condition`
```json
{
  "all": [
    { "left": "contact.tags", "op": "contains", "right": "<tagId>" },
    { "left": "contact.fields.email", "op": "exists" }
  ]
}
```
Operadores: `eq, neq, contains, not_contains, exists, not_exists, gt, gte, lt, lte, in, not_in,
matches`. Saídas: `true` / `false`.

#### `logic.random`
```json
{ "branches": [{ "id": "a", "weight": 50 }, { "id": "b", "weight": 50 }] }
```
Determinístico por `hash(runId + nodeId)` (RN-039). Saídas: `a`/`b`.

#### `logic.wait_for_reply` (P1)
Aguarda resposta por até N horas; saídas `replied` e `timeout`.

#### `logic.human_takeover` (P1)
Pausa automação e notifica equipe; saída `out`.

### 3.3 Ações

| Nó | Config | Efeito |
|---|---|---|
| `action.add_tag` | `tagIds[]` | Adiciona tags ao contato. |
| `action.remove_tag` | `tagIds[]` | Remove tags. |
| `action.set_field` | `fieldId`, `value` (template) | Define campo personalizado. |
| `action.assign_agent` | `userId` ou `strategy` | Atribui conversa. |
| `action.pause_automation` | `durationHours` | Pausa automações do contato. |
| `action.notify` | `channels[]`, `message` | Notifica equipe (in-app/e-mail). |
| `action.http_request` | `method`, `url`, `headers`, `body`, `secret` | Webhook de saída; timeout 10 s; sem retry em 4xx. |
| `action.ai_reply` | `prompt`, `knowledgeIds[]`, `model`, `maxTokens`, `fallbackText` | Chama provedor de IA e envia a resposta. |
| `action.go_to_flow` | `flowId` | Encerra atual e inicia outro (profundidade ≤ 5). |
| `action.opt_out` | — | Marca opt-out e encerra. |
| `flow.end` | `reason?` | Encerra como `completed`. |

### 3.4 Handles de erro
Todo nó que chama serviço externo (envio, HTTP, IA) tem saída opcional `error`. Se não configurada,
o run falha com `error` e é registrado.

## 4. Modelo de execução

### 4.1 Máquina de estados
```
[evento] → cria run (running)
   running ──(nó simples)──▶ running
   running ──(delay/wait)──▶ waiting ──(job)──▶ running
   running ──(fim)─────────▶ completed
   running ──(erro)────────▶ failed
   running ──(janela)──────▶ blocked (ou completed com motivo)
   waiting ──(cancelado)───▶ cancelled
```

### 4.2 Laço principal (pseudocódigo)
```
onEvent(event):
  ig = accountOf(event)
  candidates = flows.match(ig, event)
  for flow in candidates:
    if duplicate(runKey(flow, event)): continue
    run = createRun(flow.version, contact, event)
    enqueue(run.id)          # job run_flow_step
    if not flow.continueOtherFlows: break

processRun(runId):
  run = lockRun(runId)
  while run.status == 'running':
    if run.stepsCount++ > 200: fail('loop_guard')
    node = graph.node(run.currentNodeId)
    result = execute(node, run.context)
    step = saveStep(run, node, result)
    switch result.type:
      case 'next':   run.currentNodeId = edge(node, result.handle)
      case 'delay':  run.status = 'waiting'; run.nextRunAt = now + d
                     enqueue(run_flow_step, at=run.nextRunAt); return
      case 'end':    run.status = result.status; return
      case 'error':  run.status = 'failed'; return
  unlock(run)
```

### 4.3 Idempotência
- `tb_flowRuns.dedupeKey` único: `event:<eventId>:flow:<flowId>`.
- Envio: `tb_messages.mid` único e `Idempotency-Key` no Send API (quando disponível).
- Job: `idempotencyKey` único; reprocessar não duplica efeitos.
- Webhook: `tb_metaWebhookEvents.dedupeKey` único.

### 4.4 Janela de mensagens
```
windowExpiresAt = contact.lastInboundAt + 24h
se referral Click-to-Direct: max(windowExpiresAt, firstAdMessageAt + 7d)
se humanAgentTag: permitido até lastInboundAt + 7d (somente humano)
```
Antes de cada envio: `if now > windowExpiresAt → blocked_window`. Nunca tentar "forçar" (RN-002).

### 4.5 Retentativas
Classificação:
- **Retentável:** 429, 5xx, timeout, erro de rede → backoff 2 s / 10 s / 60 s (máx. 3).
- **Não retentável:** 400/100/200/190/551, janela fechada, opt-out, validação → falha definitiva.

### 4.6 Pausa por humano
`contact.automationPausedUntil` ou `conversation.automationPausedUntil`:
- Nenhum novo run inicia enquanto pausado.
- Runs `waiting` são retomados apenas após liberação; se a janela fechar, `blocked_window`.
- Liberação manual no inbox (F-43) ou timeout (padrão 24h).

## 5. Variáveis e renderização

| Variável | Origem |
|---|---|
| `{{first_name}}` | primeiro nome do contato (ou "você") |
| `{{name}}` | nome completo |
| `{{username}}` | @username |
| `{{email}}`, `{{phone}}` | campos de sistema |
| `{{field.<key>}}` | campo personalizado |
| `{{last_message}}` | última mensagem inbound (sanitizada) |
| `{{flow.name}}`, `{{ig.username}}` | contexto |
| `{{now}}`, `{{today}}` | data/hora no fuso do workspace |

Regras:
- Escapar HTML apenas onde houver HTML (não é o caso das mensagens).
- Variável ausente → string vazia (nunca "undefined").
- Texto final precisa respeitar 1000 bytes; se exceder, erro de validação no editor **e** no envio.
- Nunca interpolar dados sensíveis (tokens, IDs internos).

## 6. Exemplos completos

### 6.1 Comment-to-DM (template)
```json
{
  "nodes": [
    { "id": "t", "type": "trigger.comment", "config": { "mediaScope": "any", "keywords": ["link","eu quero"], "match": "contains" } },
    { "id": "m1", "type": "message.private_reply", "config": {
        "text": "Oi {{first_name}}! Aqui está o link que você pediu 👇",
        "buttons": [{ "type": "web_url", "title": "Abrir link", "url": "https://loja.com/produto" }]
      }
    },
    { "id": "tag", "type": "action.add_tag", "config": { "tagIds": ["<tag_lead>"] } },
    { "id": "fim", "type": "flow.end", "config": {} }
  ],
  "edges": [
    { "source": "t", "target": "m1" },
    { "source": "m1", "target": "tag" },
    { "source": "tag", "target": "fim" }
  ]
}
```
**Ponto crítico:** a private reply é **uma única mensagem** por comentário (RN-005). O template envia
texto **e** botão no mesmo payload; não se pode encadear um `message.send` imediatamente depois. O
segundo envio só é permitido depois que o usuário responder — nesse caso o fluxo continua pelo ramo
de resposta (novo evento `messages`), respeitando a janela de 24h.

### 6.2 Primeiro contato (boas-vindas)
```
trigger.first_contact
  → message.send (boas-vindas + quick replies: "Ver produtos" / "Falar com humano")
  → logic.condition (payload == "humano")
       true  → action.assign_agent + action.pause_automation(24h)
       false → message.send (catálogo) → action.add_tag("lead") → end
```

## 7. Modo teste

Duas modalidades:
1. **Simulação (dry-run):** executa o grafo sem chamar a Meta; renderiza as mensagens no painel de
   preview; valida janela, variáveis e limites. Não grava tags/campos reais.
2. **Teste real:** envia para a própria conta conectada (quando permitido) ou conta de teste; marca
   `isTest: true`; não conta métricas de produção.

## 8. Eventos analíticos emitidos

| Evento | Dados |
|---|---|
| `run.started` | flowId, versionId, contactId, trigger |
| `step.executed` | nodeId, type, durationMs, result |
| `message.sent` | messageId, nodeId, type, source |
| `button.clicked` | nodeId, payload |
| `tag.added` / `field.set` | tagId/fieldId |
| `run.completed` | durationMs, steps |
| `run.failed` | nodeId, errorCode |
| `run.blocked_window` | nodeId, windowExpiresAt |

Usados em `tb_flows.stats`, `tb_flowRuns` e analytics (F-80/81).

## 9. Anti-padrões proibidos

1. Enviar mensagem fora da janela "porque o fluxo mandou".
2. Usar `HUMAN_AGENT` em automação.
3. Disparar automação em echo (`is_echo`).
4. Reenviar private reply para o mesmo comentário.
5. Loops sem delay (bloqueados pelo guard).
6. Confiar em `username` como identidade.
7. Renderizar variável sem escapar quando o destino for HTML.
8. Fazer chamadas síncronas longas no webhook.
