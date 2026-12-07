# 07 — Integração Meta / Instagram (fonte da verdade técnica)

> Baseado na documentação oficial da Meta consultada em **03/12/2026** (links em `14-referencias.md`)
> e nas capturas do App Dashboard enviadas pelo dono do produto.
> Versão da Graph API usada nos exemplos: **v27.0** (configurável em `META_GRAPH_VERSION`).

## 1. Situação do app do cliente (capturas do App Dashboard)

O app já está criado no **Meta for Developers**, com o caso de uso
**"Gerenciar mensagens e conteúdo no Instagram"** (`Manage messaging & content on Instagram`).

Configuração exibida:

| Item | Valor |
|---|---|
| Produto | API do Instagram (aba "API do Instagram") |
| Configuração | **API do Instagram com login unificado** (a Meta informa: "A configuração da API com login do Instagram não está disponível para apps mais recentes. Seu app usa a configuração da API com login unificado.") |
| Variação de login | **Geral** |
| Token de acesso | **Token de acesso do usuário do sistema (SUAT)** — Business Integration System User Access Token |
| Expiração | **Nunca** (token de usuário do sistema) |
| Ativos de negócios | **Conta do Instagram (obrigatório)**; **Conta de anúncios (opcional)** |
| Permissões | `ads_management`, `ads_read`, `instagram_basic`, `instagram_manage_messages`, `instagram_manage_comments`, `instagram_content_publish` |
| URL de redirecionamento | campo vazio com placeholder `https://seudominio.com/auth/retornodeligação` → **precisa ser cadastrada (HTTPS)** |
| Etapas pendentes | 1. Configurar app; 2. Gerar tokens de acesso (adicionar conta e função de **Testador do Instagram**); 3. Configurar webhooks (URL de callback + verify token); 4. Concluir a análise do app (App Review) |

**Conclusão:** seguiremos o caminho **Instagram API with Unified Login** (`graph.facebook.com`,
SUAT, `config_id`), que é o recomendado pela Meta para novas integrações e o que o app já usa.

> Observação de menor privilégio: o app tem `ads_management` e `ads_read` porque é o padrão da
> configuração. Para o DirectFlow não precisamos de anúncios (a não ser para atribuição futura).
> Recomendação: editar a configuração e **remover permissões de ads** antes do App Review, reduzindo
> justificativas e risco. Se mantiver, documentar o uso.

## 2. Qual caminho de API usar

| Caminho | Host | Token | Page obrigatória | Uso |
|---|---|---|---|---|
| **Unified Login (escolhido)** | `graph.facebook.com` | SUAT (Business Integration System User) | Não | Recomendado para novos apps |
| Instagram Login | `graph.instagram.com` | Instagram User token (60 dias) | Não | Integrações já existentes |
| Facebook Login | `graph.facebook.com` | Page/Facebook User token | Sim | Integrações antigas |

O DirectFlow **não** deve misturar hosts/tokens. Toda chamada usa `graph.facebook.com` + SUAT.

## 3. Permissões e features

### 3.1 Necessárias para o MVP
| Permissão | Para quê |
|---|---|
| `instagram_basic` | Ler perfil e mídias da conta profissional; descobrir contas (`/me/assigned_instagram_accounts`). |
| `instagram_manage_messages` | Receber/enviar DMs, perfil do usuário, reações, postbacks. |
| `instagram_manage_comments` | Webhooks de comentários, responder/hide/delete, private replies. |

### 3.2 Opcionais
| Permissão/feature | Uso |
|---|---|
| `instagram_manage_insights` | Métricas de conta/mídia (P2). |
| `instagram_content_publish` | Publicar conteúdo (fora de escopo). |
| `ads_read` / `ads_management` | Atribuição de anúncios / Click-to-Direct (P2). |
| **Human Agent** (feature) | Responder até 7 dias via tag `HUMAN_AGENT` — **somente atendimento humano**. |
| `business_management` | Gerenciar/refresh de SUAT via API de gestão de tokens. |

### 3.3 Access levels
- **Standard Access:** suficiente para contas com papel no app (desenvolvimento/teste).
- **Advanced Access:** obrigatório para atender contas de terceiros; exige **App Review** e
  **Business Verification**; app em modo **Live**.
- `comments` e `live_comments` exigem **Advanced Access** para produção.

## 4. Fluxo de conexão (OAuth + SUAT)

### 4.1 Criar a configuração no App Dashboard
1. **Casos de uso → Gerenciar mensagens e conteúdo no Instagram → Personalizar.**
2. Aba **API setup with Unified login** → **Criar nova configuração**.
3. Selecionar ativos: **Conta do Instagram (obrigatório)**; conta de anúncios (pular).
4. Permissões: `instagram_basic`, `instagram_manage_messages`, `instagram_manage_comments`
   (remover ads se possível).
5. **URL de redirecionamento:** `https://api.<dominio>/api/v1/instagram/callback` (HTTPS, registrar
   exatamente igual ao usado no OAuth).
6. Copiar o **Login URL** (contém `client_id`, `config_id`, `redirect_uri`) e o `config_id`.

### 4.2 URL de login
```
https://www.facebook.com/dialog/oauth
  ?client_id=<META_APP_ID>
  &config_id=<META_CONFIG_ID>
  &redirect_uri=<META_REDIRECT_URI>
  &response_type=code
  &display=popup
  &prompt=login
  &state=<state assinado, single-use>
```
`state` deve ser um JWT curto (10 min) com `workspaceId`, `userId` e nonce; validar no callback para
evitar CSRF.

### 4.3 Troca do `code` por token (server-to-server)
```http
GET https://graph.facebook.com/v27.0/oauth/access_token
  ?client_id=<META_APP_ID>
  &client_secret=<META_APP_SECRET>
  &code=<CODE>
```
Resposta: `access_token` (SUAT), `token_type`, `expires_in?`.

**Nunca** fazer essa chamada no front. O App Secret fica só no servidor.

### 4.4 Descobrir negócio e contas
```http
GET https://graph.facebook.com/v27.0/me?fields=client_business_id&access_token=<SUAT>
GET https://graph.facebook.com/v27.0/me/assigned_instagram_accounts?fields=id,username&access_token=<SUAT>
```
- `client_business_id` é necessário para refresh/gestão futura do SUAT.
- Uma conta pode ter **várias** contas IG; o usuário escolhe qual conectar.
- `/me` **não** representa a conta IG nesse caminho — sempre usar o `id` retornado nas rotas.

### 4.5 Assinar webhooks da conta
```http
POST https://graph.facebook.com/v27.0/<IG_ACCOUNT_ID>/subscribed_apps
  ?subscribed_fields=comments,messages,messaging_postbacks,messaging_seen,message_reactions,messaging_referral
  &access_token=<SUAT>
```
Resposta `{ "success": true }`. Repetir ao reconectar e em job diário de verificação.

### 4.6 Token: armazenamento, expiração e refresh
- O SUAT pertence ao **business portfolio** do cliente; continua válido se a pessoa que conectou sair,
  desde que o app não seja removido.
- Expiração depende da configuração (pode ser "Nunca"). Armazenar `tokenExpiresAt` quando houver.
- Se o cliente remover o app do portfólio ou mover a conta de negócio, o token para de funcionar:
  **não retentar**; marcar `needs_reauth` e pedir reconexão.
- Renovação/gestão via **Business Integration System User Access Token Management API** (requer
  `business_management`) — implementar no P1; no MVP, validar periodicamente com uma chamada leve.
- Criptografar em repouso (ADR-005/RN-070) e nunca logar.

### 4.7 Erros de conexão comuns
| Sintoma | Causa provável | Ação |
|---|---|---|
| `Invalid redirect_uri` | URL não cadastrada ou diferente | Cadastrar exatamente a mesma |
| `Invalid scopes` | Permissão não existe/renomeada | Conferir família `instagram_*` |
| Nenhuma conta em `assigned_instagram_accounts` | Cliente não selecionou a conta no diálogo ou não é admin do portfólio | Refazer login e marcar a conta |
| Token inválido (190) | App removido / conta movida | `needs_reauth` + reconectar |
| `(#200)` permissão | Permissão não concedida | Mostrar diagnóstico F-14 |

## 5. Webhooks

### 5.1 Verificação (GET)
A Meta envia:
```
GET /webhooks/meta/instagram?hub.mode=subscribe&hub.challenge=123&hub.verify_token=xyz
```
Responder **texto puro** `123` com status 200 se `xyz === WEBHOOK_VERIFY_TOKEN`; senão 403.

### 5.2 Eventos (POST)
- Validar `X-Hub-Signature-256: sha256=<hex>` = HMAC-SHA256(bodyBruto, AppSecret).
- Responder 200 rápido; processar depois (ADR-003).
- Deduplicar por `mid` (mensagens) e `comment_id` (comentários). A Meta pode reenviar por até 36 h.
- Payloads podem vir agrupados (até 1000 updates).

### 5.3 Campos (Unified Login)
| Campo | Permissão | Uso |
|---|---|---|
| `comments` | `instagram_manage_comments` | Comentários em posts/Reels; base do comment-to-DM. |
| `live_comments` | `instagram_manage_comments` | Comentários de live (P2). |
| `messages` | `instagram_manage_messages` | DMs recebidas, echoes, mídias, story replies. |
| `messaging_postbacks` | `instagram_manage_messages` | Cliques em botões/icebreakers/menu. |
| `messaging_referral` | `instagram_manage_messages` | `ref` de links `ig.me`/anúncios. |
| `messaging_seen` | `instagram_manage_messages` | Marcação de leitura. |
| `message_reactions` | `instagram_manage_messages` | Reações (❤️ etc.). |
| `mentions` | `instagram_manage_comments` | Menções (P1). |
| `story_insights` | `instagram_manage_insights` | Métricas de story (P2). |

### 5.4 Exemplo — comentário
```json
{
  "object": "instagram",
  "entry": [{
    "id": "<IG_ACCOUNT_ID>",
    "time": 1768000000000,
    "changes": [{
      "field": "comments",
      "value": {
        "from": { "id": "<IGSID>", "username": "ana" },
        "comment_id": "<COMMENT_ID>",
        "parent_id": "<PARENT_COMMENT_ID?>",
        "text": "EU QUERO",
        "media": { "id": "<MEDIA_ID>", "media_product_type": "REELS" }
      }
    }]
  }]
}
```

### 5.5 Exemplo — mensagem
```json
{
  "object": "instagram",
  "entry": [{
    "id": "<IG_ACCOUNT_ID>",
    "time": 1768000000000,
    "messaging": [{
      "sender": { "id": "<IGSID>" },
      "recipient": { "id": "<IG_ACCOUNT_ID>" },
      "timestamp": 1768000000000,
      "message": {
        "mid": "<MID>",
        "text": "quero o link",
        "is_echo": false,
        "quick_reply": { "payload": "quero_link" },
        "reply_to": { "mid": "<MID_STORY>" }
      }
    }]
  }]
}
```
Normalizar:
- `is_echo === true` ou `sender.id === igAccountId` → `direction: outbound`, `source: echo`, **não**
  disparar automação (RN-016).
- `reply_to.mid` de story → `type: story_reply`.
- `attachments[]` → `type` conforme `image/video/audio/file/share`.
- `reaction` → evento de reação (não mensagem).

### 5.6 Limitação temporária (importante)
Se o cliente compartilhar a conta IG **sem** a Página do Facebook vinculada, o app pode **não receber**
`messages` (e outros eventos que exigem `instagram_manage_messages`). Workaround oficial: criar uma
configuração separada que peça a Página + `pages_show_list` (login com Facebook) para esses clientes.
Monitorar `webhookLastEventAt` e avisar no diagnóstico (F-14). A assinatura retornar sucesso **não**
garante entrega.

## 6. Envio de mensagens (Send API)

### 6.1 Endpoint
```
POST https://graph.facebook.com/v27.0/<IG_ACCOUNT_ID>/messages
Authorization: Bearer <SUAT>
Content-Type: application/json
```
Corpo base:
```json
{
  "recipient": { "id": "<IGSID>" },
  "message": { "text": "Olá!" }
}
```
Resposta: `{ "recipient_id": "...", "message_id": "..." }`.

### 6.2 Regras
- Só é possível enviar **após** o usuário ter enviado uma mensagem (ou private reply/icebreaker).
- Respeitar a janela (RN-002/003/004).
- Texto ≤ **1000 bytes UTF-8**.
- `messaging_type`: usar `RESPONSE` (padrão) para respostas; `UPDATE` apenas quando aplicável.
- Tag `HUMAN_AGENT` só para humano (RN-004).

### 6.3 Tipos suportados
| Tipo | Payload |
|---|---|
| Texto/link | `message.text` |
| Imagem | `message.attachment { type:"image", payload:{ url } }` |
| Vídeo | `type:"video"` |
| Áudio | `type:"audio"` |
| PDF | `type:"file"` |
| Coleção de imagens | `message.attachments: [ ... ]` (até 10) |
| Post do próprio perfil | `type:"MEDIA_SHARE", payload:{ id }` |
| Reação | `sender_action:"react"`, `payload:{ message_id, reaction }` |
| Remover reação | `sender_action:"unreact"` |
| Reply a mensagem | `reply_to:{ mid }` |
| Sticker coração | `type:"like_heart"` |
| Botões | `message.attachment { type:"template", payload:{ template_type:"button", text, buttons:[...] } }` |
| Quick replies | `message.quick_replies:[{ content_type:"text", title, payload }]` |
| Template genérico | `template_type:"generic"` com elementos (imagem, título, subtítulo, botões) |

**Botões:** até 3; tipos `web_url` e `postback`.
**Quick replies:** até 13; `title` ≤ 20 chars; apenas texto.

### 6.4 Mídia
- Imagem ≤ 8 MB (PNG/JPEG); vídeo ≤ 25 MB; áudio ≤ 25 MB; PDF ≤ 25 MB.
- Para envios repetidos, usar **Attachment Upload API** e `attachment_id` (evita timeouts).
- Re-hospedar mídia no Bunny e enviar URL pública HTTPS.

### 6.5 Rate limits
| API | Limite |
|---|---|
| Send (texto/link/reação/sticker) | 100 chamadas/s por conta IG |
| Send (áudio/vídeo) | 10 chamadas/s por conta IG |
| Private replies (posts/Reels) | 750/hora por conta IG |
| Private replies (live) | 100/s por conta IG |
| Conversations API | 2 chamadas/s por conta IG |

Implementar token bucket por `igAccountId` + fila, e backoff exponencial em 429/613.

## 7. Comentários e private replies

### 7.1 Responder publicamente
```http
POST https://graph.facebook.com/v27.0/<COMMENT_ID>/replies
{ "message": "Te mandei no direct! 💌" }
```
### 7.2 Private reply (DM a quem comentou)
```http
POST https://graph.facebook.com/v27.0/<IG_ACCOUNT_ID>/messages
{
  "recipient": { "comment_id": "<COMMENT_ID>" },
  "message": { "text": "Aqui está o link: https://..." }
}
```
Regras (RN-005): **1 por comentário**, até **7 dias** (posts/Reels), **somente durante a live**
(comentários de live). A resposta vai para a caixa de entrada (ou Requests, se não segue). Continuação
só depois de o usuário responder (janela de 24h).

### 7.3 Moderar comentários
| Ação | Endpoint |
|---|---|
| Listar | `GET /<IG_MEDIA_ID>/comments` |
| Responder | `POST /<IG_COMMENT_ID>/replies` |
| Ocultar/exibir | `POST /<IG_COMMENT_ID>` com `hide=true/false` |
| Apagar | `DELETE /<IG_COMMENT_ID>` |
| Desativar comentários | `POST /<IG_MEDIA_ID>` com `comments_enabled=false` |

## 8. Perfil do usuário (User Profile API)

```http
GET https://graph.facebook.com/v27.0/<IGSID>
  ?fields=name,username,profile_pic,follower_count,is_user_follow_business,is_business_follow_user,is_verified_user
  &access_token=<SUAT>
```
- Exige **consentimento** (usuário enviou mensagem ou clicou em icebreaker/menu) — RN-015.
- `profile_pic` expira em poucos dias → espelhar (RN-051).
- Se o usuário bloqueou a conta, não retorna dados.

## 9. Conversations API

```http
GET https://graph.facebook.com/v27.0/<IG_ACCOUNT_ID>/conversations?fields=messages{id,created_time,from,to,message}
```
- Apenas **2 chamadas/s** por conta.
- Retorna IDs; detalhes somente das **20 mensagens mais recentes**.
- Conversas em Requests inativas há 30 dias não retornam.
- Usar para reconciliar mensagens perdidas por falha de webhook — não como fonte primária.

## 10. App Review (produção)

Para atender contas que não têm papel no app:
1. **Business Verification** do negócio dono do app.
2. App em modo **Live**.
3. Para cada permissão, solicitar **Advanced Access** com:
   - descrição do caso de uso;
   - **screencast** mostrando o fluxo completo (login, conexão, automação, inbox);
   - instruções de teste para o revisor (conta de teste, passos);
   - política de privacidade pública e termos.
4. `instagram_manage_messages`: demonstrar envio e recebimento reais.
5. `instagram_manage_comments`: demonstrar comment-to-DM e resposta pública.
6. Responder a eventuais rejeições com vídeo mais específico.

**Checklist antes de submeter:**
- [ ] Redirect URI HTTPS funcionando.
- [ ] Webhook verificado e recebendo eventos reais.
- [ ] App com ícone, categoria, política de privacidade e termos.
- [ ] Conta de teste profissional e pública.
- [ ] Screencast em inglês ou com legendas.
- [ ] Permissões de ads removidas (se não usadas).

## 11. Erros e troubleshooting

| Código Meta | Significado | Tratamento |
|---|---|---|
| 190 | Token inválido/expirado | Marcar `needs_reauth`, parar retentativas, alertar. |
| 200 / 10 | Permissão ausente | Diagnóstico de permissões; pedir reconexão. |
| 100 | Parâmetro inválido | Validar payload; não retentar. |
| 613 | Rate limit | Backoff + fila; monitorar. |
| 368 | Conta restrita/bloqueada | Alertar; pausar automações da conta. |
| 551 | Usuário indisponível | Marcar contato; não retentar. |
| 2018001 | Nenhum usuário correspondente | IGSID inválido/antigo; ignorar. |
| "Outside of allowed window" | Janela fechada | `blocked_window`; fallback. |
| "User consent is required" | Perfil sem consentimento | Não chamar perfil; aguardar mensagem. |

Sempre registrar `fbtrace_id` para suporte com a Meta.

## 12. Checklist de go-live da integração

- [ ] `META_APP_ID`, `META_APP_SECRET`, `META_CONFIG_ID`, `META_REDIRECT_URI` configurados.
- [ ] `WEBHOOK_VERIFY_TOKEN` forte e `META_WEBHOOK_URL` HTTPS.
- [ ] Assinatura `X-Hub-Signature-256` validada com corpo bruto.
- [ ] App Live + Advanced Access das 3 permissões do MVP.
- [ ] Business Verification concluída.
- [ ] Conta de teste profissional, pública e com tester aceito.
- [ ] Webhooks assinados por conta e monitorados.
- [ ] Token criptografado, sem exposição em logs.
- [ ] Rate limiter por conta e retentativas classificadas.
- [ ] Diagnóstico F-14 cobrindo todos os pré-requisitos.
- [ ] Monitoramento de `webhookLastEventAt` e erro 190.
