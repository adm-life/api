# 11 — Roadmap de Implementação

> Premissa de equipe: 2 desenvolvedores full-stack + 1 designer (parcial) + 1 product owner.
> Estimativas em semanas de trabalho focado; ajustar após a Fase 1.

## Fase 0 — Fundação documental e ambiente (1 semana)

| ID | Tarefa | Entregável |
|---|---|---|
| T-001 | Validar documentação e decisões abertas | `15-decisoes-abertas.md` respondido |
| T-002 | Criar `FRONT/` com Vite + TS + Tailwind + shadcn | app rodando local |
| T-003 | Configurar ESLint/Prettier, CI e hooks | pipeline verde |
| T-004 | Criar `directflow_dev` no Atlas e scripts de índices/migrations | banco pronto |
| T-005 | Configurar Vercel (API + front) e variáveis | deploy de "hello world" |
| T-006 | Registrar URLs no App Dashboard (redirect + webhook) | verificação da Meta OK |
| T-007 | Criar conta profissional de teste + tester | webhook recebendo evento |

**Aceite:** `GET /api/v1/health` responde em produção; webhook verification responde o challenge;
front abre na Vercel.

## Fase 1 — Núcleo: conta, conexão e inbox (3 semanas)

| ID | Tarefa |
|---|---|
| T-101 | Módulo `workspaces` (CRUD, membros, convites, RBAC) |
| T-102 | Adaptar `auth` para workspace + refresh rotativo |
| T-103 | Módulo `instagram`: connect/callback, SUAT, descoberta de contas, criptografia |
| T-104 | Assinatura de webhooks + diagnóstico F-14 |
| T-105 | Ingestão de webhooks (verificação, dedupe, fila `tb_jobs`) |
| T-106 | Normalização de eventos (comments/messages/echo/postback) |
| T-107 | Módulo `contacts` (upsert por IGSID, perfil, tags, campos) |
| T-108 | Módulo `conversations` + `messages` (inbox, envio manual, janela 24h) |
| T-109 | Telas: login, onboarding de conexão, dashboard básico, inbox |
| T-110 | Testes de isolamento de workspace e assinatura de webhook |

**Aceite (demo):**
1. Criar conta e workspace.
2. Conectar Instagram de teste via OAuth.
3. Enviar DM para a conta → aparece na inbox em < 5 s.
4. Responder pela inbox → mensagem chega no Instagram.
5. Desconectar e reconectar sem perder histórico.

## Fase 2 — Motor de automação + Flow Builder (4 semanas)

| ID | Tarefa |
|---|---|
| T-201 | Modelo `flows`/`flowVersions` + validação de grafo |
| T-202 | Motor de execução com estado persistido e guardas |
| T-203 | Nós P0: trigger.comment, trigger.dm_keyword, trigger.first_contact, message.send, message.private_reply, action.add_tag, logic.delay, logic.condition, logic.random, flow.end |
| T-204 | Resolução de gatilhos por prioridade e matching de keyword |
| T-205 | Fila de jobs com claim, lease, retry e dead-letter |
| T-206 | Templates comment-to-DM, keyword, boas-vindas |
| T-207 | Editor visual (React Flow) com inspector, autosave, validação e publicação |
| T-208 | Preview de mensagem fiel ao Instagram |
| T-209 | Modo teste (simulação e teste real) |
| T-210 | Métricas por fluxo (execuções, envios, falhas) |
| T-211 | Testes unitários do motor (matching, janela, dedupe, loop) e integração com Graph API fake |

**Aceite (demo):**
1. Criar fluxo por template em < 3 min.
2. Comentar "EU QUERO" no Reels de teste → receber DM com botão em < 10 s.
3. Responder à DM → fluxo continua corretamente.
4. Delay de 1 min → mensagem chega após o delay.
5. Publicar nova versão → execução antiga não muda.
6. Forçar janela fechada → run marcado `blocked_window`, sem envio.

## Fase 3 — Contatos, equipe e billing (2 semanas)

| ID | Tarefa |
|---|---|
| T-301 | CRUD de tags e campos personalizados + uso em variáveis/condições |
| T-302 | Lista de contatos com filtros, detalhe, timeline e exclusão LGPD |
| T-303 | Convites e gestão de equipe + matriz de permissões completa |
| T-304 | Planos e limites (`tb_usageCounters`), bloqueio e avisos |
| T-305 | Integração Stripe (checkout, portal, webhooks) reaproveitando o existente |
| T-306 | Dashboard com KPIs reais e checklist de onboarding |
| T-307 | Notificações in-app e e-mails transacionais |
| T-308 | Auditoria de ações sensíveis |

**Aceite:** upgrade/downgrade funciona; limite de mensagens bloqueia automação com aviso;
contato excluído some da inbox e do analytics; agente não consegue publicar fluxo.

## Fase 4 — Endurecimento e beta fechado (3 semanas)

| ID | Tarefa |
|---|---|
| T-401 | Revisão de segurança (checklist de `10-seguranca-lgpd.md`) |
| T-402 | Testes de carga no webhook e na fila (pico de 100 eventos/s) |
| T-403 | Observabilidade: logs estruturados, métricas, alertas |
| T-404 | Política de privacidade, termos, DPA e callback de exclusão da Meta |
| T-405 | App Review: screencasts, contas de teste, justificativas |
| T-406 | Migração/limpeza dos módulos antigos do produto de saúde |
| T-407 | Beta com 10–20 criadores; instrumentar feedback |
| T-408 | Correções e ajustes de UX do onboarding |

**Aceite:** 20 contas conectadas; taxa de erro de envio < 2%; nenhum incidente de segurança;
NPS do beta ≥ 40; Advanced Access aprovado (ou protocolo em andamento).

## Fase 5 — P1: crescimento (6–8 semanas)

| Bloco | Itens |
|---|---|
| Broadcasts e sequências | F-60 a F-63, agendamento, relatório, quiet hours |
| IA | F-70 a F-72, F-74; base de conhecimento; limites por plano |
| Integrações | F-93, F-94 (webhook de saída, Sheets, Zapier/Make) |
| Multi-conta/agência | F-13, workspaces por cliente, relatórios |
| Inbox avançada | F-45, F-46, SSE/WebSocket, notas com menções |
| Analytics | F-82, F-83, F-84 |
| Follow gate / story | F-23 (story reply/mention), F-42 |

## Fase 6 — P2: expansão

- TikTok/WhatsApp (abstração `channel`).
- App mobile (inbox + notificações).
- Marketplace de templates.
- API pública e parceiros.
- Publicação de conteúdo e insights avançados.

## Backlog técnico contínuo

- Reduzir acoplamento do `defaultRouter` antigo.
- Cobertura de testes ≥ 70% no domínio e ≥ 50% global.
- Migrar fila para QStash/SQS quando latência/volume exigirem.
- Índices e queries revisados mensalmente com `explain`.
- Dependências atualizadas mensalmente.
- Documentação viva: toda decisão nova vira ADR.

## Riscos do roadmap

| Risco | Prob. | Impacto | Mitigação |
|---|---|---|---|
| App Review demorado/rejeitado | Alta | Alto | Standard Access no beta; screencast de qualidade; começar cedo (T-405) |
| Webhook não entrega `messages` (limitação da Página) | Média | Alto | Diagnóstico + configuração alternativa com Page |
| Rate limit em picos | Média | Médio | Fila + token bucket + prioridade para respostas |
| Complexidade do flow builder | Média | Médio | Escopo P0 de nós; React Flow; testes de UX |
| Custo de IA | Média | Médio | Limite por plano, cache, modelo barato |
| Churn por onboarding ruim | Média | Alto | Templates, checklist, suporte no beta |
| Dependência de um único dev | Média | Alto | Documentação (esta), pair review, CI |

## Definição de pronto (DoD)

Uma tarefa só é "pronta" quando:
1. Código revisado e mergeado.
2. Testes automatizados cobrindo o caminho feliz e os erros previstos.
3. Regras de negócio referenciadas (`RN-xxx`).
4. Telemetria/logs adicionados quando aplicável.
5. UI com estados de loading/erro/vazio.
6. Documentação atualizada (se mudou contrato/decisão).
7. Deploy em staging validado.
