# Documentação do Produto — Clone de Automação de Instagram DM

> **Status:** descoberta concluída em 03/12/2026. Base para implementação.
> **Nome provisório do produto:** `DirectFlow` (renomeável — ver `15-decisoes-abertas.md`).
> **Objetivo:** transformar o projeto atual (`API/` Express + MongoDB) em uma plataforma SaaS de
> automação de Instagram DM inspirada no ManyChat, com front próprio em React + TypeScript + Vite
> preparado para Vercel.

## Como usar esta documentação

1. Leia `01-visao-produto.md` e `02-funcionalidades.md` para entender **o que** será construído.
2. Leia `03-regras-de-negocio.md` antes de tocar em qualquer fluxo de mensagem — as regras da Meta
   são restrições duras e causam bloqueio de conta se violadas.
3. `04-arquitetura.md`, `05-modelo-de-dados.md` e `06-api-interna.md` definem **como** construir.
4. `07-meta-instagram.md` é a referência de integração (tokens, webhooks, permissões, limites).
5. `08-motor-de-automacao.md` é a especificação do coração do produto (flow builder).
6. `09-frontend-design.md` define o design e a estrutura do front.
7. `10-seguranca-lgpd.md`, `11-roadmap.md`, `12-testes-qa.md` cobrem operação e qualidade.
8. `13-glossario.md` e `14-referencias.md` são consulta.

## Índice

| Arquivo | Conteúdo |
|---|---|
| `00-INDEX.md` | Este índice, convenções e status. |
| `01-visao-produto.md` | Visão, personas, proposta de valor, escopo e não-escopo. |
| `02-funcionalidades.md` | Catálogo funcional completo com prioridades e critérios de aceite. |
| `03-regras-de-negocio.md` | Regras numeradas (RN-xxx): janelas, limites, planos, opt-out, idempotência. |
| `04-arquitetura.md` | Arquitetura, decisões (ADR), deploy Vercel, filas, estrutura de pastas. |
| `05-modelo-de-dados.md` | Coleções MongoDB, campos, índices, relacionamentos e retenção. |
| `06-api-interna.md` | Contrato REST da API própria (endpoints, payloads, erros). |
| `07-meta-instagram.md` | Integração oficial Meta: app, SUAT, permissões, webhooks, Send API, limites. |
| `08-motor-de-automacao.md` | Especificação do motor de fluxos, nós, gatilhos e execução. |
| `09-frontend-design.md` | Stack, rotas, telas, design system e deploy do front na Vercel. |
| `10-seguranca-lgpd.md` | Segurança, criptografia de tokens, RBAC, LGPD e políticas da Meta. |
| `11-roadmap.md` | Fases de entrega, critérios de aceite e riscos. |
| `12-testes-qa.md` | Estratégia de testes, fixtures de webhook e sandbox. |
| `13-glossario.md` | Termos do domínio e da Meta. |
| `14-referencias.md` | Fontes, transcrição do vídeo e leitura das capturas do App Dashboard. |
| `15-decisoes-abertas.md` | Perguntas que precisam de resposta do dono do produto. |
| `16-implementacao.md` | O que já foi implementado, como rodar e próximas tarefas. |
| `anexos/transcricao-video.md` | Transcrição completa e timestamps do vídeo `docs/video.mp4`. |

## Convenções

- **IDs de requisito:** `F-xx` (funcionalidade), `RN-xxx` (regra de negócio), `ADR-xxx` (decisão de
  arquitetura), `T-xx` (tarefa de roadmap).
- **Prioridade:** `P0` = MVP obrigatório; `P1` = primeira evolução; `P2` = futuro.
- **Idioma:** documentação e UI em pt-BR; código, nomes de coleções e chaves de API em inglês.
- **Coleções Mongo:** prefixo `tb_` e campo de negócio `<entidade>Id` em UUID, seguindo o padrão já
  existente em `API/src/domain/schemas`.
- **Datas:** ISO 8601 em UTC; exibição no fuso `America/Sao_Paulo` por padrão.

## Princípios do produto

1. **Somente API oficial da Meta.** Nada de automação via navegador, scraping ou bibliotecas não
   oficiais — é o que garante conta segura, parceria e aprovação no App Review.
2. **Nunca prometer o que a API não entrega.** Ex.: não existe webhook de "novo seguidor"; o
   produto implementa "boas-vindas ao primeiro contato" (ver `03-regras-de-negocio.md`, RN-014).
3. **Template-first.** O usuário leigo deve publicar uma automação em menos de 3 minutos usando
   modelos prontos (comment-to-DM, link na DM, captura de lead).
4. **O flow builder é o diferencial visual.** Canvas próprio, limpo, em português, com preview real
   da conversa no Instagram.
5. **Custo previsível.** Cada mensagem enviada é registrada e cobrada/limitada por plano.

## Resumo do que foi pesquisado

- **Link de referência:** `https://get.manychat.com/pt/product/instagram` (página de marketing do
  ManyChat para Instagram). Guardado em `14-referencias.md`.
- **Vídeo `API/docs/video.mp4`** (66 s, vertical, narração em pt-BR): demonstra o fluxo
  "comentário no Reels → palavra-chave → DM automática com botão e link" e "boas-vindas a novo
  seguidor". Transcrição completa em `anexos/transcricao-video.md`.
- **Capturas do App Dashboard da Meta** enviadas pelo usuário: app configurado com o caso de uso
  "Gerenciar mensagens e conteúdo no Instagram", configuração **API do Instagram com login
  unificado**, token **SUAT sem expiração**, ativos "Conta do Instagram (obrigatório)" e "Conta de
  anúncios (opcional)", permissões padrão `ads_management`, `ads_read`, `instagram_basic`,
  `instagram_manage_messages`, `instagram_manage_comments`, `instagram_content_publish`.
  Detalhes em `07-meta-instagram.md` e leitura literal em `14-referencias.md`.
- **Documentação oficial da Meta** consultada em 03/12/2026 (links em `14-referencias.md`).

## Estado atual do repositório

| Pasta | Situação |
|---|---|
| `API/` | API Express 5 + Mongoose + TypeScript (ESM). Módulos antigos do CRM de saúde preservados; o DirectFlow vive em `src/modules/directflow/` e é montado em `/api/v1/df`. |
| `FRONT/` | **Criada** com React 19 + TS + Vite + Tailwind; telas de auth, onboarding, dashboard, automações, editor, inbox, contatos, métricas e configurações. Build validado. |
| `API/docs/` | Documentação + `video.mp4`. |

Status da implementação e próximos passos: `16-implementacao.md`.

A estratégia de migração está em `04-arquitetura.md` (seção "Migração do produto atual").
