# Administração, planos e controle de acesso — Kalisto

Documento de arquitetura do ambiente administrativo, do catálogo de planos, dos recursos
liberados por plano e do controle de usuários. Vale para a API (`API/`) e para o front (`FRONT/`).

## 1. Princípios

- **O plano é a fonte da verdade.** O acesso é resolvido no banco (`tb_users.plan` +
  `tb_plans.resources`), nunca a partir de dados do JWT ou do `localStorage`.
- **Defesa em duas camadas.** O front esconde/desabilita e mostra a tela de upgrade; a API
  revalida o recurso em cada rota protegida. Chamar a API direto não contorna o plano.
- **Admin não fica preso ao próprio plano.** Rotas de gestão usam os mesmos middlewares, mas
  administradores passam nas verificações de recurso. A exportação é a exceção: continua exigindo
  `exportData` no plano, para respeitar a regra de produto.
- **Cálculos e arquivos no navegador.** PDF/CSV/Excel são gerados no cliente. A API só entrega
  dados brutos e verifica se o usuário pode exportar.

## 2. Modelo de dados

### 2.1 `tb_users`

| Campo | Tipo | Observação |
| --- | --- | --- |
| `id` | string (uuid) | id interno |
| `name` | string | nome |
| `email` | string | único, minúsculo |
| `passwordHash` | string | bcrypt |
| `type` | `user` \| `admin` | admin não paga plano e tem todos os recursos; `role` antigo é migrado para cá |
| `status` | `active` \| `inactive` \| `blocked` | `inactive` = cadastro aguardando confirmação; `blocked` não loga e o token antigo é recusado |
| `emailVerified` | boolean | `false` até clicar no link de confirmação |
| `emailVerificationTokenHash` | string \| null | hash SHA-256 do código (nunca o código puro) |
| `emailVerificationExpires` | Date \| null | validade de 30 minutos; limpo na ativação/expiração |
| `plan` | string | código do plano (`free`, `basic`, `pro` ou plano customizado) |
| `manualAccess` | boolean | liberação manual do admin; sobrevive a assinatura vencida |
| `planSource` | `default` \| `admin` \| `webhook` | origem da última mudança |
| `planUpdatedAt` | Date \| null | auditoria simples |
| `resetTokenHash`, `resetTokenExpires` | — | recuperação de senha |

`plus` é o nome antigo do Basic. A migração troca usuários e planos para `basic`; o código
`normalizePlanCode()` também trata `plus` em qualquer leitura.

### 2.2 `tb_plans`

| Campo | Tipo | Observação |
| --- | --- | --- |
| `id` | string (uuid) | |
| `code` | string | slug único; é o valor salvo em `user.plan` |
| `name` | string | rótulo exibido |
| `tagline` | string | descrição curta |
| `priceMonthly` | number | 0 = grátis |
| `features` | string[] | benefícios exibidos na tela de planos |
| `resources` | objeto de booleanos | catálogo abaixo |
| `highlight` | boolean | “Recomendado” |
| `position` | number | ordenação |
| `active` | boolean | plano vendido/exibido; inativo continua valendo para quem já está nele |

### 2.3 Catálogo de recursos (`PLAN_RESOURCE_LABELS`)

| Chave | Rótulo | Free padrão | Basic/Pro padrão |
| --- | --- | --- | --- |
| `transactions` | Lançamentos | ✅ | ✅ |
| `budgets` | Orçamentos | ✅ | ✅ |
| `goals` | Metas | ✅ | ✅ |
| `projects` | Projetos e tarefas | ✅ | ✅ |
| `simulators` | Simuladores | ✅ | ✅ |
| `projections` | Projeções | ✅ | ✅ |
| `library` | Biblioteca | ✅ | ✅ |
| `videos` | Vídeos | ✅ | ✅ |
| `store` | Loja de serviços | ✅ | ✅ |
| `exportData` | Exportação de dados | ❌ | ✅ |

Os padrões são apenas o ponto de partida: o admin pode ligar/desligar qualquer recurso em
qualquer plano. Planos novos herdam os padrões do código; o admin ajusta no painel.

### 2.4 `tb_subscriptions`

| Campo | Observação |
| --- | --- |
| `userId` | dono da assinatura |
| `provider` | `perfectpay`, `cakto`, `stripe`, `test`… |
| `externalSubscriptionId` | id no provedor; índice único parcial |
| `planType` | código do plano (`basic`, `pro`, custom) |
| `status` | `active`, `trialing`, `canceled`, `past_due`, `unpaid`, `incomplete` |
| `currentPeriodStart` / `currentPeriodEnd` | período pago |
| `cancelAtPeriodEnd` | cancelou, mas mantém até o fim |
| `lastEventAt` | recência do último evento aplicado |

`getPlanAccess()` considera a assinatura mais recente. Assinatura ativa/trial/past_due com
período válido (tolerância de 24h) libera os recursos. Cancelada com `cancelAtPeriodEnd` libera
até o fim do período. Vencida corta todos os recursos do plano pago, exceto se `manualAccess=true`.

### 2.5 `tb_webhookEvents`

| Campo | Observação |
| --- | --- |
| `provider` | provedor do webhook |
| `providerEventId` | id do evento no provedor |
| `type` | tipo normalizado |
| `payload` | payload normalizado (sem segredo) |
| `processedAt` | null = ainda não aplicado; permite retry |

Índice único `(provider, providerEventId)`. Reentrega do mesmo evento processado responde
`{ duplicate: true }`; evento registrado mas não processado é reprocessado.

## 3. Fluxo de acesso

### API

1. `authMiddleware` valida o JWT, busca o usuário no banco e recusa:
   - token inválido/expirado → 401;
   - usuário inexistente → 401;
   - `status = blocked` → 403 “Conta bloqueada”.
   - `emailVerified = false` → 403 “Confirme seu e-mail”.
   - `status = inactive` → 403 “Conta inativa”.
   O `type` usado nas permissões vem do banco, não do token.
2. `getPlanAccess(userId)` resolve:
   - plano normalizado (`plus` → `basic`);
   - `resources` do plano, preenchendo chaves ausentes com os padrões;
   - assinatura mais recente e validade;
   - `manualAccess`.
3. `requirePlanResource(resource)` bloqueia com 403 quando o recurso está `false`.
   - `allowAdmin` é `true` por padrão: administrador nunca paga e acessa todos os recursos.
4. Rotas protegidas:
   - `/transactions` → `transactions`
   - `/budgets` → `budgets`
   - `/goals` → `goals`
   - `/projects` → `projects`
   - `/library/books` → `library`
   - `/library/videos` → `videos`
   - `/catalog/products*` e criação/cancelamento de pedidos → `store`
   - `/export/all` → `exportData`
   - `/plan/access` e `/plan/resources` são informativos.

### Front

- `usePlanAccess()` busca `GET /plan/access` (cache de 60s).
- `AppShell` mostra um cadeado nos itens de menu com recurso bloqueado.
- `RequirePlanResource` envolve as rotas e mostra `PlanUpgradeGate` quando o recurso é `false`.
  Enquanto o acesso carrega, não bloqueia (evita piscar); a API continua validando.
- `Admin` usa `GET /plan/resources` para montar os switches de recursos do plano.

### Admin e vencimento de assinatura

- **Admin** (`type = admin`): `getPlanAccess()` devolve todos os recursos, `isAdmin = true`,
  `canExport = true`. O webhook não altera o plano do admin; a rotina diária ignora admin.
- **Usuário comum com plano pago**:
  - assinatura válida **ou** `manualAccess = true` → recursos do plano;
  - assinatura vencida/ausente → `plan = free`, `expired = true` e recursos do **Free**. O usuário
    continua usando a plataforma, mas perde os extras do plano pago.
- **Rotina diária** `expireOverdueSubscriptions()`:
  - roda no boot e a cada 24h em servidor fixo (`server.ts`);
  - `POST /plan/expire` (admin) e `POST /plan/expire-cron` (segredo) permitem disparo manual/cron;
  - rebaixa para Free quem venceu além da tolerância de 24h, preservando admin e `manualAccess`;
  - atualiza as assinaturas vencidas para `unpaid`.

## 4. Endpoints

### Planos

| Método | Rota | Acesso |
| --- | --- | --- |
| GET | `/catalog/plans` | público (ativos); `?all=1` + admin inclui inativos |
| POST | `/catalog/plans` | admin |
| PUT | `/catalog/plans/:planId` | admin (nome, preço, features, resources, ativo, posição) |
| DELETE | `/catalog/plans/:planId` | admin; com usuários = arquiva (`active:false`), sem usuários = exclui |
| GET | `/plan/resources` | público (rótulos) |
| GET | `/plan/access` | autenticado (plano + recursos efetivos) |
| POST | `/plan/expire` | admin: executa a verificação de assinaturas agora |
| POST | `/plan/expire-cron` | cron externo: mesmo efeito, autenticado por `x-webhook-secret` |

`DELETE` nunca exclui o plano `free`. O código do plano não muda após a criação.

### Usuários (admin)

| Método | Rota | Descrição |
| --- | --- | --- |
| GET | `/users` | lista com `status`, `emailVerified`, `plan`, `type`, `createdAt` |
| POST | `/users` | cria conta (nome, e-mail, senha, tipo, plano, status) e categorias padrão |
| PUT | `/users/:userId` | atualiza nome, e-mail, senha (opcional), tipo, plano e status |
| PATCH | `/users/:userId/password` | admin: redefine a senha do usuário (suporte/emergência) |
| PATCH | `/users/:userId/plan` | troca só o plano |
| PATCH | `/users/:userId/status` | `active`, `inactive` ou `blocked` |
| GET | `/users/me` | perfil autenticado |
| PUT | `/users/me` | próprio nome |
| PUT | `/users/me/password` | própria senha |
| DELETE | `/users/me` | exclui a própria conta e os dados |

Regras: e-mail único; senha mínima de 8; admin não desativa nem remove o próprio acesso de
administrador; conta `blocked` não loga e perde acesso imediato mesmo com token antigo. Admin
(`type=admin`) não paga plano e tem todos os recursos liberados.

**Origem dos administradores.** O cadastro público (`POST /auth/register`) cria sempre
`type=user` no plano Free — nunca concede acesso à gestão. A promoção a admin vem de:

- `ADMIN_EMAILS` (lista separada por vírgula, padrão `pedroorf@gmail.com`): aplicada na
  inicialização e no login; o dono também recebe Pro e `manualAccess`;
- painel de gestão, por um admin já existente.

Contas que tenham virado admin pelo antigo comportamento “primeiro usuário vira admin” são
rebaixadas automaticamente quando estão fora da lista e não têm concessão manual do painel.
Com `ADMIN_STRICT=true`, qualquer admin fora de `ADMIN_EMAILS` volta a ser usuário comum.

### Confirmação de e-mail

1. `POST /auth/register` cria a conta com `status=inactive`, `emailVerified=false`, plano Free e
   um código aleatório (32 bytes). O banco guarda apenas o hash SHA-256 e a validade de **30
   minutos**; a resposta não devolve token de sessão.
2. O e-mail aponta para `APP_URL/validate?token=...` (front). A tela `/validate` chama
   `POST /auth/verify-email`, que ativa a conta (`status=active`, `emailVerified=true`), apaga o
   código e já devolve uma sessão.
3. Código vencido é apagado do banco: na tentativa de uso, no reenvio, no cadastro e na limpeza
   periódica do boot/24h. Ele nunca pode ser reutilizado.
4. Enquanto não confirmar, o login responde `403` com `code: "EMAIL_NOT_VERIFIED"` e o e-mail —
   a tela de login mostra o aviso e o botão **“Reenviar link de confirmação”**.
   `POST /auth/resend-verification` responde de forma genérica para não revelar contas; só não
   reenvia para e-mail já confirmado ou conta `blocked`.
5. O hook `authMiddleware` (aplicado a todas as rotas autenticadas) relê do banco a cada
   requisição: `status`, `emailVerified`, `type` e `plan`. Conta `blocked`, não confirmada ou
   inativa recebe `403` com código estável; o acesso por recurso continua em
   `requirePlanResource`, e o nível em `requireAdmin`.
6. Contas criadas pelo painel do admin já nascem confirmadas (`emailVerified=true`) e ativas.
   Contas antigas (sem o campo) são marcadas como confirmadas na migração para não perder acesso.

### Exportação

| Método | Rota | Acesso |
| --- | --- | --- |
| GET | `/export/capabilities` | autenticado; retorna `canExport`, `resources`, plano e assinatura |
| GET | `/export/all` | `exportData` (sem bypass de admin); retorna todos os dados do usuário |

### Webhook

`POST /webhooks/payments/:provider`

- Autenticação por `x-webhook-secret` (ou `secret` no corpo) comparado em tempo constante.
- Em produção, sem `PAYMENT_WEBHOOK_SECRET` o endpoint responde 503.
- Payload normalizado:

```json
{
  "eventId": "evt_123",
  "type": "subscription.activated",
  "email": "cliente@exemplo.com",
  "plan": "basic",
  "status": "active",
  "currentPeriodStart": "2026-12-08T00:00:00.000Z",
  "currentPeriodEnd": "2027-01-08T00:00:00.000Z",
  "externalSubscriptionId": "sub_123"
}
```

Tipos:

| Tipo | Efeito |
| --- | --- |
| `subscription.activated`, `subscription.renewed`, `payment.succeeded` | cria/atualiza assinatura, aplica `plan`, `manualAccess=false`, `planSource=webhook` |
| `subscription.canceled` | `status=canceled`, `cancelAtPeriodEnd=true`; mantém o plano até o fim do período |
| `subscription.expired`, `subscription.revoked`, `payment.refunded`, `payment.chargeback` | revoga para `free`; se `manualAccess=true`, preserva a liberação manual |

O campo `plan` do webhook pode ser `basic`, `pro` ou qualquer plano customizado cadastrado em
`tb_plans` (exceto `free`, que não é ativado por webhook).

#### Compra de quem ainda não tem conta

Quando chega um evento de ativação com e-mail que não existe, a conta é criada na hora:

- plano pago já aplicado, `status=active`, `emailVerified=true`, `planSource=webhook`;
- categorias padrão criadas (`seedDefaultCategories`);
- senha provisória **`12345678`** (`DEFAULT_PURCHASE_PASSWORD` em
  `paymentWebhookController.ts`), com hash bcrypt;
- e-mail de credenciais (`sendAccessCredentialsEmail`) com e-mail, senha provisória, botão
  “Entrar no Kalisto” (`APP_URL/login`) e o aviso para trocar a senha em Configurações.

O envio não bloqueia a resposta do webhook e não desfaz a conta se falhar — a API registra
`[webhook] e-mail de credenciais enviado/NÃO entregue` no log para o suporte reenviar ou definir
a senha pelo admin (`PATCH /users/:userId/password`).

Se o usuário encontrado for `type=admin`, a assinatura é registrada mas o plano/acesso do admin
não é alterado: admin nunca paga e nunca perde recursos por webhook.

O evento é registrado antes de aplicar. Falha de aplicação deixa `processedAt=null` e uma nova
entrega do mesmo `eventId` tenta de novo. `GET /webhooks/payments/events` (admin) lista os últimos
eventos para diagnóstico.

## 5. Ambiente administrativo (front)

Rota `/gestao` (somente `admin`), com navegação por abas:

| Aba | Conteúdo |
| --- | --- |
| Serviços | CRUD do catálogo da loja |
| Pedidos | confirmação de pagamento e status |
| Usuários | cadastro, edição, ativação/desativação e plano |
| Planos | CRUD de planos, ativar/desativar, excluir/arquivar e recursos |
| Webhooks | últimos eventos de pagamento (na aba Planos) |

Cards de topo: total de usuários, ativos, desativados e planos ativos.

### Planos

- “Novo plano”: nome, código, descrição, preço, posição, benefícios e **switches de recursos**.
- Editar: mesmos campos (código travado) e recursos.
- Ativar/desativar: botão de energia na linha.
- Excluir: se houver usuários, arquiva; se não, remove.
- `free` não pode ser excluído.
- **Verificar assinaturas**: executa `POST /plan/expire` na hora e mostra quantas contas voltaram
  ao Free (admins e liberações manuais são preservados).

### Usuários

- “Novo usuário”: nome, e-mail, senha inicial, **tipo** (`Usuário comum`/`Administrador`), plano e
  status.
- Editar: nome, e-mail, senha opcional, tipo, plano e status.
- O próprio admin não pode remover o próprio tipo de administrador nem se desativar.
- Admin não paga plano e tem todos os recursos; o tipo é o campo `type` do usuário.
- Troca rápida de plano no seletor da linha.
- Ativar/desativar com um clique.
- Desativado: login retorna “Conta desativada” e tokens antigos recebem 403.

## 6. Exportação (PDF/CSV)

Página `/exportar`:

- **Free**: botões desabilitados e aviso de upgrade.
- **Basic/Pro/Admin**: baixa PDF completo (seções) ou CSV completo (coluna `secao`).
- `assertCanExport(plan, allowed)` é chamado dentro das funções de geração, além do botão e da API.
- Usuário com plano pago vencido cai para o Free e perde a exportação até regularizar.

Conteúdo: conta, categorias, lançamentos, orçamentos, metas, projetos/tarefas, compras e
assinatura. As exportações antigas de Excel/PDF do Painel e de Lançamentos também passam pelo
mesmo gate.

## 7. Migração e configuração

- `migratePlanCatalog()` roda no boot/primeira requisição:
  - `plus` → `basic`;
  - move usuários `plus` para `basic`;
  - converte `entitlements.exportData` em `resources`;
  - preenche todos os recursos e remove o campo antigo.
- `migrateUserTypes()` converte o antigo `role` em `type` (`admin`/`user`) e remove `role`.
- `expireOverdueSubscriptions()` roda no boot e a cada 24h em servidor fixo; em serverless, use
  `POST /plan/expire-cron` (cron externo) com `PAYMENT_WEBHOOK_SECRET`.
- `PAYMENT_WEBHOOK_SECRET` deve ser definido em produção.
- O primeiro usuário cadastrado vira `admin` (`type=admin`); o dono (`pedroorf@gmail.com`) está no
  `pro` com `manualAccess=true` e tipo admin.

## 8. Arquivos principais

API:

```
src/constants/planAccess.ts                 catálogo de recursos e defaults
src/domain/schemas/tb_users.ts              type, status, plan, manualAccess
src/domain/schemas/tb_plans.ts              resources
src/domain/schemas/tb_subscriptions.ts      assinaturas
src/domain/schemas/tb_webhookEvents.ts      idempotência
src/middleware/auth.middleware.ts           JWT + type/status no banco
src/modules/plans/planAccessService.ts      getPlanAccess/requirePlanResource
src/modules/plans/planRouter.ts             /plan/resources, /plan/access, /plan/expire
src/modules/plans/subscriptionExpirationService.ts  rotina diária
src/modules/catalog/catalogController.ts    CRUD de planos e produtos
src/modules/users/userController.ts         CRUD/type/status de usuários
src/modules/users/userMigration.ts          role → type
src/modules/export/exportController.ts      exportação completa
src/modules/webhooks/paymentWebhookController.ts  webhook normalizado
```

Front:

```
src/hooks/usePlanAccess.ts                  acesso efetivo
src/components/PlanGate.tsx                 gate de rota + tela de upgrade
src/components/AppShell.tsx                 cadeado nos itens de menu
src/pages/Admin.tsx                         ambiente administrativo
src/pages/Export.tsx                        exportação PDF/CSV
src/lib/catalog.ts                          labels e canAccessResource
src/lib/exportAll.ts                        geração dos arquivos
src/types.ts                                contratos de plano/recurso
```

## 9. Checklist de verificação

- Free: `GET /export/all` = 403; botões de exportação desabilitados; `/lancamentos` etc. liberados
  conforme os recursos padrão.
- Basic/Pro: exportação 200 e PDF/CSV com os dados.
- Admin desliga um recurso: `GET /plan/access` reflete `false`, a rota protegida mostra a tela de
  upgrade e a API responde 403.
- Admin cria usuário, desativa (login e token antigo bloqueados), reativa e troca o plano.
- Admin cria usuário com `type=admin`: ele não paga e acessa todos os recursos, em qualquer plano.
- Assinatura vencida: `GET /plan/access` retorna `plan=free`, `expired=true` e recursos do Free; a
  plataforma continua acessível. A rotina diária rebaixa o plano salvo para Free.
- Admin cria plano customizado, atribui a um usuário, exclui (arquiva) e confere os recursos.
- Webhook: ativa, duplica, cancela, expira e reenvia evento não processado; admin não é alterado.
- `tsc`, build e testes da API sem erros.
