# 12 — Testes e QA

## 1. Estratégia

Pirâmide: muitos testes unitários no domínio (motor, regras), integração nas rotas e repositórios,
poucos E2E cobrindo os fluxos críticos. Nenhum teste depende da Meta real na CI: a Graph API é
**mockada** com fixtures reais capturadas.

| Nível | Ferramenta | Alvo |
|---|---|---|
| Unitário | `node:test` ou Vitest | domínio puro, sem I/O |
| Integração | Vitest + Supertest + MongoDB Memory Server | rotas, repos, jobs |
| Contrato | fixtures JSON + schema Zod | payloads da Meta |
| E2E | Playwright | jornadas de UI |
| Carga | k6 ou Artillery | webhook e fila |
| Segurança | testes dedicados + `npm audit` | IDOR, assinatura, replay |

Meta de cobertura: **≥ 70%** em `modules/engine`, `modules/flows`, `modules/instagram`,
`modules/contacts`; **≥ 50%** global.

## 2. Testes unitários obrigatórios

### 2.1 Matching de palavras-chave
| Caso | Esperado |
|---|---|
| `"quero o link!!"` vs `link` (contains) | ✅ |
| `"linkedin"` vs `link` (contains) | ❌ |
| `"LINK"` vs `link` (case-insensitive) | ✅ |
| `"não quero"` vs `nao quero` (acentos) | ✅ |
| `"  eu   quero  "` vs `eu quero` (espaços) | ✅ |
| `"link"` vs `link` (exact) | ✅ |
| `"link do produto"` vs `link` (exact) | ❌ |
| regex inválida | erro de validação, sem crash |
| texto de 10 KB | processa em < 50 ms |

### 2.2 Janela de mensagens
- inbound há 23h → permite.
- inbound há 25h → bloqueia.
- referral CTD há 5 dias → permite (janela 7d).
- `HUMAN_AGENT` há 6 dias + humano → permite; automação → bloqueia.
- nova mensagem do usuário reinicia a janela.
- delay que cruza o fim da janela → `blocked_window`.

### 2.3 Template/variáveis
- `{{first_name}}` ausente → "" (não "undefined").
- texto com 1001 bytes → erro de validação.
- link com query string preservado.
- emoji conta bytes corretamente (UTF-8).

### 2.4 Dedupe e idempotência
- mesmo `mid` duas vezes → 1 mensagem, 1 run.
- mesmo `comment_id` duas vezes → 1 private reply.
- job repetido com mesma `idempotencyKey` → 1 efeito.
- webhook reenviado após 36h → ignorado.

### 2.5 Guardas do motor
- loop de 201 passos → `failed loop_guard`.
- salto entre fluxos com profundidade 6 → bloqueado.
- fluxo sem `flow.end` → validação falha.
- nó órfão → validação falha.
- condição com campo inexistente → ramo `false`.

### 2.6 Segurança
- criptografia round-trip; ciphertext diferente para o mesmo texto (IV aleatório).
- assinatura HMAC inválida → 401.
- corpo alterado após assinatura → 401.
- acesso a contato de outro workspace → 404.
- agente tentando publicar fluxo → 403.
- viewer tentando enviar mensagem → 403.

## 3. Fixtures de webhook (obrigatórias)

Criar em `tests/fixtures/meta/`:

| Arquivo | Conteúdo |
|---|---|
| `comment.json` | comentário em Reels com keyword |
| `comment_reply.json` | resposta a comentário (`parent_id`) |
| `message_text.json` | DM de texto |
| `message_echo.json` | echo de mensagem enviada pelo app do Instagram |
| `message_story_reply.json` | reply de story |
| `message_attachment.json` | imagem/vídeo/áudio/PDF |
| `message_quick_reply.json` | clique em quick reply |
| `postback.json` | clique em botão |
| `reaction.json` | reação |
| `seen.json` | marcação de leitura |
| `referral.json` | `ref` de ig.me/anúncio |
| `profile.json` | resposta da User Profile API |
| `send_ok.json` | resposta de envio |
| `error_190.json` | token inválido |
| `error_window.json` | fora da janela |
| `error_rate_limit.json` | 429/613 |

Cada fixture tem um teste que valida o parser e o schema normalizado. Ao mudar o parser, atualizar a
fixture com um payload real anonimizado.

## 4. Integração (API)

Setup:
- `mongodb-memory-server` por suíte; índices criados no `beforeAll`.
- `nock`/`msw` interceptando `graph.facebook.com`.
- `supertest` no app Express (sem `listen`).
- Fila em modo síncrono (`processJobsInline = true`) para testes determinísticos.

Casos:
1. `GET /webhooks/meta/instagram` com token correto → challenge; incorreto → 403.
2. `POST` com assinatura válida → 200 + evento persistido + job criado.
3. `POST` duplicado → 200 + nenhum job novo.
4. Conexão: callback troca code, salva token criptografado, não expõe token.
5. Envio manual: janela aberta → chama Graph API; fechada → 422 sem chamada.
6. Fluxo: publicar inválido → 422; publicar válido → versão criada.
7. Execução: comentário → private reply chamada 1x; segundo evento → não repete.
8. Billing: limite atingido → 403 `PLAN_LIMIT` e automação pausada.
9. LGPD: excluir contato → PII anonimizada, mensagens sem texto, auditoria registrada.
10. Isolamento: usuário A não lê recurso de B.

## 5. E2E (Playwright)

Jornadas:
1. **Onboarding:** cadastro → conectar (mock OAuth) → template → publicar → dashboard com checklist.
2. **Comment-to-DM:** simular webhook → ver execução na UI → abrir inbox → ver mensagem.
3. **Editor:** criar fluxo do zero → adicionar mensagem → validar erro de texto → corrigir → publicar.
4. **Inbox:** receber mensagem → assumir → responder → devolver → ver automação retomar.
5. **Contatos:** filtrar por tag → editar campo → excluir (LGPD) → sumir da lista.
6. **Billing:** atingir limite → banner → upgrade (mock Stripe) → automação reativa.
7. **Responsivo:** inbox e dashboard em 390×844; editor mostra aviso no mobile.

Rodar contra staging com banco dedicado e Meta mockada por um "fake Graph API" (serviço local).

## 6. Carga e resiliência

- **Webhook:** 100 req/s por 5 min; p99 < 300 ms; zero perda; fila drena em < 5 min.
- **Envio:** 50 msg/s por conta; respeitar token bucket; sem duplicatas.
- **Falhas injetadas:** Graph API 500, timeout, 429, token 190; verificar retries e estados.
- **Worker:** matar processo no meio de um job; garantir que o lease expira e outro worker retoma sem
  duplicar envio.
- **Mongo:** simular latência; verificar timeouts e mensagens de erro amigáveis.

## 7. QA manual (pré-release)

Checklist por release:
- [ ] Cadastro/login/reset em desktop e mobile.
- [ ] Conexão com conta real de teste; desconexão e reconexão.
- [ ] Fluxo comment-to-DM real em post de teste.
- [ ] DM com texto, imagem, vídeo, PDF e botão.
- [ ] Janela fechada: mensagem manual bloqueada com explicação.
- [ ] Opt-out: contato para de receber automação.
- [ ] Inbox: assumir, responder, devolver, etiquetar, nota interna.
- [ ] Limites de plano e upgrade.
- [ ] Exclusão de contato e exportação.
- [ ] Textos em pt-BR sem jargão; erros acionáveis.
- [ ] Estados de loading/erro/vazio em todas as telas.
- [ ] Acessibilidade: navegação por teclado no formulário e no modal.

## 8. CI/CD

Pipeline em cada PR:
1. `lint` + `typecheck`.
2. Testes unitários e de integração.
3. `npm audit --audit-level=high`.
4. Build da API e do front.
5. E2E em preview (apenas em `main` ou label `e2e`).
6. Deploy automático em staging; produção com aprovação manual.

## 9. Dados de teste

- Builders (`makeContact`, `makeFlow`, `makeMessage`) com valores padrão e overrides.
- Nunca usar dados reais em fixtures; anonimizar nomes, IDs e URLs.
- Seed de demo separado (`npm run seed:demo`), jamais executado em produção.

## 10. Critérios de bloqueio de release

Não liberar se:
- Qualquer teste de segurança falhar.
- Cobertura do motor cair abaixo de 70%.
- Houver erro conhecido que envie mensagem fora da janela.
- Webhook puder processar evento sem assinatura válida.
- Regressão em comment-to-DM ou envio manual.
