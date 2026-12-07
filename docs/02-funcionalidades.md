# 02 — Catálogo de Funcionalidades

> Prioridade: **P0** (MVP), **P1** (evolução), **P2** (futuro).
> Cada funcionalidade tem ID (`F-xx`), descrição, regras aplicáveis e critério de aceite resumido.
> Regras detalhadas em `03-regras-de-negocio.md`; contrato técnico em `06-api-interna.md`.

## A. Conta, autenticação e workspace

### F-01 — Cadastro e login (P0)
E-mail + senha com hash bcrypt; JWT de acesso curto (15 min–1h) + refresh token rotativo; recuperação
de senha por e-mail; verificação de e-mail; logout em todos os dispositivos.

**Aceite:** é possível criar conta, confirmar e-mail, logar, renovar sessão e sair.

### F-02 — Workspace (P0)
Toda conta pertence a um workspace (tenant). Um usuário pode participar de N workspaces. Todo dado de
negócio (contas IG, contatos, fluxos, mensagens) é escopado por `workspaceId`.

**Aceite:** nenhuma query retorna dados de outro workspace; convite para segundo workspace funciona.

### F-03 — Equipe e permissões (P0)
Papéis: `owner`, `admin`, `agent`, `viewer`.
- `owner`: tudo, inclusive billing e exclusão do workspace.
- `admin`: tudo, exceto billing/excluir workspace.
- `agent`: inbox, contatos, execuções (sem editar fluxos nem configurações críticas).
- `viewer`: somente leitura + analytics.

**Aceite:** matriz de permissões aplicada no backend (não só no front).

### F-04 — Convites (P1)
Convite por e-mail com token de uso único e expiração de 7 dias; limite conforme plano.

### F-05 — Perfil e preferências (P0)
Nome, avatar, fuso horário, idioma, notificações (e-mail e in-app).

### F-06 — Auditoria (P1)
Registro imutável de ações sensíveis: conectar/desconectar IG, publicar fluxo, exportar contatos,
alterar membros, excluir dados, alterar billing.

### F-07 — Onboarding guiado (P0)
Wizard com checklist persistente: conectar IG → criar primeira automação → testar → publicar.
Barra de progresso no dashboard; dispensa automática ao concluir.

### F-08 — Trial e limites (P0)
Teste de 14 dias do plano Pro; ao final, downgrade para Free. Limites aplicados no backend e exibidos
no front com consumo em tempo real.

## B. Conexão com o Instagram (canal)

### F-10 — Conectar conta profissional (P0)
Botão "Conectar Instagram" → Facebook Login for Business (Unified Login) → callback → troca de `code`
por SUAT → descoberta de `client_business_id` e contas via `/me/assigned_instagram_accounts` → seleção
da conta → assinatura de webhooks via `POST /{ig-id}/subscribed_apps`.

**Aceite:** conta aparece como "Conectada", webhooks assinados, token armazenado criptografado, e um
DM de teste chega na inbox.

### F-11 — Status e saúde da conexão (P0)
Exibir: @username, foto, tipo (business/creator), data da conexão, expiração do token, status da
assinatura de webhooks, última notificação recebida, permissões concedidas e pendentes.

**Aceite:** alerta visível quando token inválido, permissão removida ou webhook sem eventos há 24h.

### F-12 — Reconectar / desconectar (P0)
Reconexão preserva contatos e fluxos. Desconectar revoga assinatura, apaga token e pausa automações;
dados históricos permanecem conforme retenção (ver `10-seguranca-lgpd.md`).

### F-13 — Múltiplas contas (P1)
Plano Pro permite até 3 contas; Business até 10; Agency ilimitado/negociado. Troca de conta no topo.

### F-14 — Diagnóstico de conta (P0)
Checklist automático: conta é profissional? é pública? tem Page vinculada (quando exigido)? aceitou
convite de tester? permissões `instagram_manage_messages` e `instagram_manage_comments` concedidas?
Webhooks com entrega recente? Exibir correção passo a passo.

### F-15 — Modo teste / sandbox (P0)
Ambiente onde o usuário conversa com a própria conta para validar fluxos sem afetar contatos reais
(usa self-messaging ou conta de teste). Execuções de teste marcadas como `isTest`.

## C. Automações

### F-20 — Lista de automações (P0)
Cards com nome, status (rascunho/ativa/pausada), gatilho resumido, métricas (execuções, mensagens,
cliques), última edição e menu (editar, duplicar, pausar, excluir, ver relatório).

### F-21 — Automações rápidas / templates (P0)
Modelos prontos:
1. **Comment-to-DM** (comentou palavra → DM com link).
2. **Link na DM** (palavra-chave → mensagem com botão).
3. **Boas-vindas ao primeiro contato**.
4. **Captura de lead** (pede e-mail e salva em campo).
5. **Perguntas frequentes** (menu com quick replies).
6. **Resposta de story** (responde a reply de story).
Cada template abre um formulário simplificado e gera um fluxo completo por baixo.

**Aceite:** publicar um template leva < 3 min e o fluxo gerado é editável no canvas.

### F-22 — Flow builder (P0) — detalhes em `08-motor-de-automacao.md`
Canvas com nós arrastáveis, conexões, zoom, minimapa, undo/redo, auto-save, versionamento, validação,
inspector lateral, painel de teste e publicação.

### F-23 — Gatilhos (P0)
- DM recebida com palavra-chave (exata/contém/começa com/regex opcional).
- Comentário em publicação (qualquer / post específico / Reels específico; palavra-chave; incluir
  respostas de comentário).
- Primeiro contato do usuário com a conta.
- Reply de story (P1).
- Menção em story (P1).
- Clique em anúncio Click-to-Direct / referral (P1).
- Opt-in (P1).

### F-24 — Editor de mensagens (P0)
Texto com variáveis (`{{first_name}}`, `{{username}}`, campos personalizados), emojis, links,
botões (até 3), quick replies (até 13), imagem, vídeo, áudio e arquivo PDF. Preview fiel ao Instagram,
contador de bytes (limite 1000 bytes), validação de mídia (tamanho/formato).

### F-25 — Ações de fluxo (P0)
Enviar mensagem; adicionar/remover tag; definir campo; aguardar (segundos/minutos/horas/dias);
condição (tag, campo, horário, random); randomizador; ir para outro fluxo; encerrar; notificar equipe;
resposta pública em comentário; private reply.

### F-26 — Ações avançadas (P1)
Requisição HTTP (webhook de saída), Google Sheets, OpenAI (resposta IA), atribuir a agente,
pausar automação para intervenção humana, follow gate.

### F-27 — Versionamento e publicação (P0)
Rascunho separado da versão publicada; publicar cria snapshot imutável; possibilidade de reverter para
versão anterior; execuções em andamento continuam na versão em que começaram.

### F-28 — Validação antes de publicar (P0)
Bloquear publicação com: gatilho ausente, nó órfão, mensagem vazia, mídia inválida, excesso de
caracteres, loop sem saída, fluxo sem nó final. Exibir lista de erros clicável.

### F-29 — Duplicar e exportar/importar (P1)
Duplicar fluxo dentro do workspace; exportar JSON sem tokens; importar com remapeamento de IDs.

### F-30 — Pausar por palavra-chave (P0)
Palavras de opt-out (`sair`, `parar`, `cancelar`, `stop`) pausam automações daquele contato e registram
opt-out. Também aplicável a comando no inbox.

## D. Inbox (caixa de entrada)

### F-40 — Lista de conversas (P0)
Colunas: contato (avatar, nome, @username), última mensagem, etiquetas, responsável, tempo desde a
última interação, indicador de janela aberta/fechada e não lidas. Filtros: todas, não atribuídas,
minhas, arquivadas, por tag, por conta IG. Busca por nome/username/texto.

### F-41 — Thread (P0)
Histórico completo (mensagens do contato, do bot e de agentes), agrupamento por dia, status de
entrega/leitura quando disponível, reações, replies, mídias, links e cartões. Indicador de "respondido
por automação" vs "humano".

### F-42 — Enviar mensagem manual (P0)
Texto, mídia, quick replies e respostas rápidas salvas. Respeitar janela de 24h; se fechada, oferecer
tag HUMAN_AGENT somente para atendimento humano e com confirmação.

### F-43 — Assumir / devolver conversa (P0)
Ao assumir, automações do contato são pausadas (`humanTakeover`). Ao devolver, retomam no próximo
gatilho (não no meio do fluxo). Registra quem assumiu e quando.

### F-44 — Etiquetas e notas internas (P0)
Aplicar/remover tags na conversa; notas visíveis só para a equipe; menções a colegas (P1).

### F-45 — Respostas rápidas (P1)
Biblioteca de atalhos (`/preco`) com texto/mídia, compartilhada no workspace.

### F-46 — Atribuição automática (P1)
Round-robin entre agentes online; regras por tag/assunto; limite de conversas por agente.

### F-47 — Tempo real (P0)
Novas mensagens aparecem sem recarregar. MVP: polling com ETag a cada 5 s; P1: SSE/WebSocket em
serviço separado (ver ADR-006).

### F-48 — Filtro por janela (P0)
Badge "24h aberta" / "fechada" por conversa; contador regressivo.

## E. Contatos

### F-50 — Base de contatos (P0)
Lista com busca, filtros (tags, campos, origem, data, seguidor/não seguidor), ordenação e paginação
server-side. Ações em massa: adicionar/remover tag, exportar CSV (P1), excluir (LGPD).

### F-51 — Perfil do contato (P0)
Nome, @username, foto (espelhada), IGSID, conta IG de origem, seguidor?, campos personalizados,
tags, origem (comentário/DM/story/anúncio), primeira e última interação, conversas, execuções de fluxo,
opt-out, notas.

### F-52 — Tags (P0)
CRUD com cor e nome único por workspace; aplicação manual ou por fluxo; contagem de contatos.

### F-53 — Campos personalizados (P0)
Tipos: texto, número, data, booleano, seleção única. Campos de sistema não editáveis (nome, username,
IGSID, seguidor, origem). Validação de tipo; uso em variáveis e condições.

### F-54 — Segmentos salvos (P1)
Filtro salvo e reutilizável (ex.: "leads com e-mail e tag vip"). Usado em broadcasts e analytics.

### F-55 — Importação/exportação (P1)
CSV de contatos próprios (não é possível importar seguidores do Instagram). Exportação assíncrona com
link assinado e expiração.

### F-56 — Mesclagem e deduplicação (P1)
Chave única `(igAccountId, igsid)`. Ao receber perfil atualizado, atualizar sem sobrescrever campos
editados manualmente (exceto se vazio).

### F-57 — Exclusão LGPD (P0)
Excluir contato apaga/anonimiza dados pessoais, mantém agregados estatísticos anônimos. Gera registro
de auditoria e comprovante.

## F. Broadcasts e sequências

### F-60 — Broadcast (P1)
Wizard: público (segmento) → mensagem → revisão de elegibilidade (janela 24h/opt-in) → agendamento →
envio com throttling e relatório. **Nunca** enviar fora da janela sem tag permitida.

### F-61 — Sequências (P1)
Série de mensagens com delays (ex.: dia 0, dia 2, dia 5), interrompida por resposta, compra ou tag.
Cada passo é um job persistente e cancelável.

### F-62 — Agendamento (P1)
Envio em data/hora e fuso do workspace; janela de silêncio (ex.: não enviar 22h–8h) configurável.

### F-63 — Relatório de broadcast (P1)
Enviados, entregues, falhas por motivo, respostas, cliques e opt-outs.

## G. IA

### F-70 — Resposta automática com IA (P1)
Nó "IA" responde com base em: prompt do sistema, base de conhecimento (textos/FAQ/URLs) e histórico
recente da conversa. Limite de tokens por plano; sempre com fallback para humano.

### F-71 — Base de conhecimento (P1)
CRUD de artigos/FAQ, upload de PDF/DOCX (P2), teste de resposta no editor.

### F-72 — Sugestão de resposta para agentes (P1)
No inbox, botão "sugerir resposta" com base no contexto; agente edita antes de enviar.

### F-73 — Geração de fluxo por IA (P2)
Descrever o objetivo em linguagem natural e gerar um fluxo editável.

### F-74 — Guardrails (P1)
Não responder temas sensíveis; disclose de automação quando exigido; limite de mensagens por contato;
detecção de opt-out; logs de prompt/resposta para auditoria.

## H. Analytics

### F-80 — Visão geral (P0)
Cards: contatos novos, conversas abertas, mensagens enviadas/recebidas, execuções de automação, cliques,
taxa de resposta. Gráfico de 7/30/90 dias.

### F-81 — Por automação (P0)
Execuções, concluídas, falhas, mensagens enviadas, cliques por botão, conversões (tag/evento).

### F-82 — Funil de conversão (P1)
Etapas configuráveis (ex.: comentou → recebeu DM → clicou → virou lead → comprou via webhook).

### F-83 — Relatório de contatos (P1)
Crescimento, origem, tags, campos preenchidos, opt-outs.

### F-84 — Exportação (P1)
CSV/PDF assíncrono com link assinado; respeito a LGPD (sem dados sensíveis desnecessários).

### F-85 — Atribuição de anúncios (P2)
Referral de Click-to-Direct e UTMs em links para medir origem.

## I. Configurações do workspace

### F-90 — Horário comercial e fuso (P0)
Define quando automações de "fora do horário" rodam e quando a IA responde.

### F-91 — Mensagens do sistema (P0)
Opt-out, fallback (quando nenhum fluxo casa), mensagem de erro, aviso de automação.

### F-92 — Links e domínios (P1)
Domínio próprio para links rastreáveis (`go.seudominio.com`), UTMs automáticas.

### F-93 — Webhooks de saída (P1)
Eventos: `contact.created`, `contact.updated`, `message.received`, `message.sent`, `flow.completed`,
`tag.added`, `optout`. Assinatura HMAC e retentativas.

### F-94 — Integrações nativas (P1)
Google Sheets, Zapier, Make, RD Station, HubSpot, ActiveCampaign (via webhook genérico no MVP).

### F-95 — Chaves de API (P2)
API pública para o cliente criar contatos, disparar eventos e consultar métricas.

## J. Billing

### F-100 — Planos e assinatura (P0)
Free, Pro, Business, Agency. Stripe Checkout/Portal; upgrade/downgrade com pró-rata; cartão e Pix
(P2). Webhooks do Stripe já existentes no projeto podem ser reaproveitados.

### F-101 — Medição de uso (P0)
Contadores mensais por workspace: contatos ativos, mensagens automatizadas, execuções, contas IG,
membros. Reset no ciclo de cobrança. Exibição de consumo e alerta em 80%/100%.

### F-102 — Bloqueio e aviso (P0)
Ao atingir o limite: automações pausam (não apagam), inbox continua; e-mail + banner com CTA de
upgrade. Nunca cobrar excedente sem opt-in.

### F-103 — Faturas e histórico (P1)
Lista de faturas, download, dados fiscais (CNPJ), cancelamento self-service.

## K. Administração interna (backoffice)

### F-110 — Painel admin (P1)
Listar workspaces, contas IG, uso, status de billing, erros de webhook, bloquear/desbloquear conta.
Acesso restrito por papel `admin` global e 2FA.

### F-111 — Suporte impersonation (P2)
Acesso temporário auditado, com consentimento e expiração.

### F-112 — Feature flags (P1)
Liberar funcionalidades por workspace/plano sem deploy.

## L. Notificações

### F-120 — In-app (P0)
Novo lead, falha de automação, token expirando, limite de plano, convite.

### F-121 — E-mail (P0)
Boas-vindas, resumo semanal, falhas críticas, billing. Reaproveitar templates existentes.

### F-122 — Push / mobile (P2)
Somente após app mobile.

## Matriz de prioridade resumida

| Módulo | P0 | P1 | P2 |
|---|---|---|---|
| Conta/workspace | F-01,02,03,05,07,08 | F-04,06 | — |
| Instagram | F-10,11,12,14,15 | F-13 | — |
| Automações | F-20,21,22,23,24,25,27,28,30 | F-26,29 | — |
| Inbox | F-40,41,42,43,44,47,48 | F-45,46 | — |
| Contatos | F-50,51,52,53,57 | F-54,55,56 | — |
| Broadcast/seq. | — | F-60,61,62,63 | — |
| IA | — | F-70,71,72,74 | F-73 |
| Analytics | F-80,81 | F-82,83,84 | F-85 |
| Config | F-90,91 | F-92,93,94 | F-95 |
| Billing | F-100,101,102 | F-103 | — |
| Admin | — | F-110,112 | F-111 |
| Notificações | F-120,121 | — | F-122 |
