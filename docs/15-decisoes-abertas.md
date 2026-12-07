# 15 — Decisões Abertas

> Itens que dependem do dono do produto. Enquanto não forem respondidos, a documentação assume o
> **default** indicado. Cada decisão impacta escopo, custo ou prazo.

## 1. Marca e posicionamento

| ID | Pergunta | Opções | Recomendação / default |
|---|---|---|---|
| D-01 | Qual o nome do produto? | `DirectFlow` (provisório), outro | `DirectFlow` até decisão; trocar depois é barato (só UI/domínio) |
| D-02 | Qual o nicho de entrada? | Criadores/infoprodutores, e-commerce, agências | **Criadores/infoprodutores** (dor mais clara, decisão rápida) |
| D-03 | Idioma inicial | pt-BR, pt-BR+EN, pt-BR+ES | **pt-BR apenas** no MVP; i18n preparado |
| D-04 | A paleta/identidade proposta em `09-frontend-design.md` está aprovada? | sim, ajustar, outra | **Verde-petróleo + coral**, tipografia Sora/Inter |

## 2. Planos e cobrança

| ID | Pergunta | Opções | Default |
|---|---|---|---|
| D-05 | Estrutura de planos | Free/Pro/Business/Agency (proposto) | Manter; validar preços no beta |
| D-06 | Preço mensal (BRL) | Pro R$ 49–99; Business R$ 149–299 | **Pro R$ 69**, **Business R$ 197** (hipótese) |
| D-07 | Trial | 14 ou 30 dias | **14 dias** (30 dias aumenta custo e churn) |
| D-08 | Método de pagamento | Cartão, Pix, boleto | **Cartão + Pix** (Pix no P1) |
| D-09 | Limite de mensagens no Free | 500 / 1.000 / ilimitado | **1.000/mês** |
| D-10 | Overage | bloquear ou cobrar excedente | **Bloquear** com CTA (RN-065) |

## 3. Técnica

| ID | Pergunta | Opções | Default |
|---|---|---|---|
| D-11 | Worker de fila | Vercel Cron + funções, Railway/Fly, VPS | **Vercel Cron no MVP**; worker contínuo a partir de ~50 contas |
| D-12 | Banco | mesmo cluster com database novo, cluster novo | **mesmo cluster, database `directflow_*`** |
| D-13 | Módulos antigos (saúde) | manter, congelar, remover | **congelar** agora; remover após o MVP estabilizar |
| D-14 | Provedor de IA | OpenAI, Groq, OpenRouter, Gemini | **OpenAI** para qualidade; Groq para custo/latência; abstrair provider |
| D-15 | Login social | e-mail/senha, Google, ambos | **e-mail/senha + Google (P1)** |
| D-16 | 2FA | obrigatório para owner/admin, opcional | **obrigatório para admin global**, opcional para clientes |
| D-17 | Tempo real | polling 5 s, SSE, WebSocket | **polling** no MVP |
| D-18 | Storage de mídia | Bunny (existente), S3 | **Bunny** (já integrado) |
| D-19 | Retenção de mensagens | 12, 24, 36 meses | **24 meses**, configurável |
| D-20 | Análise visual dos frames do vídeo | fazer com modelo pago, ignorar | **ignorar** (transcrição já cobre o conteúdo); opcional depois |

## 4. Meta / App Review

| ID | Pergunta | Impacto |
|---|---|---|
| D-21 | O app já tem **Business Verification**? | Sem isso não há Advanced Access para clientes |
| D-22 | Quem será o responsável por submeter o App Review? | Precisa de screencasts e conta de teste |
| D-23 | Remover permissões de ads (`ads_management`, `ads_read`) da configuração? | Recomendado **sim** (menos justificativas, menos risco) |
| D-24 | A conta de teste é profissional e pública? | Pré-requisito para comentários |
| D-25 | Já existe política de privacidade e termos públicos? | Obrigatório para o App Review |
| D-26 | Há CNPJ/razão social para contratos e DPA? | Necessário para clientes pagantes |

## 5. Produto / escopo

| ID | Pergunta | Default |
|---|---|---|
| D-27 | O MVP inclui follow gate? | **Não** (P1); apenas primeiro contato |
| D-28 | O MVP inclui story reply? | **Não** (P1) |
| D-29 | O MVP inclui broadcasts? | **Não** (P1); inbox + automações primeiro |
| D-30 | O MVP inclui IA? | **Não** (P1); IA é diferencial de retenção, não de ativação |
| D-31 | Exportação de contatos no MVP? | **P1**; exclusão LGPD é P0 |
| D-32 | Suporte a múltiplas contas IG no MVP? | **1 conta** no Free/Pro inicialmente; multi-conta no Business |
| D-33 | Marca d'água/white-label para agências? | P2 |
| D-34 | Beta fechado com quantos usuários? | **10–20** criadores |

## 6. Jurídico / privacidade

| ID | Pergunta | Default |
|---|---|---|
| D-35 | Quem será o encarregado (DPO)? | Definir e publicar e-mail |
| D-36 | Política de privacidade e termos | Redigir antes do beta público |
| D-37 | DPA com clientes | Modelo padrão + suboperadores listados |
| D-38 | Transferência internacional | Declarar Meta, Vercel, Atlas, Bunny, Stripe, IA |

## 7. Suposições adotadas neste documento

1. O produto é **multi-tenant** por workspace.
2. O caminho de integração é **Unified Login + SUAT** (o app já está assim).
3. O MVP atende **1 conta IG por workspace** e cresce para multi-conta no P1.
4. O front é **SPA** (sem SSR) e a API é Express na Vercel.
5. A fila é MongoDB no MVP, com migração prevista.
6. O produto **não** usa automação não oficial.
7. A marca é provisória e o design é próprio.
8. O beta inicial é em pt-BR e BRL.

## 8. Próximos passos sugeridos (após respostas)

1. Aprovar nome, paleta e planos (D-01, D-04, D-05..D-10).
2. Criar o `FRONT/` com o design system e as telas de auth/onboarding.
3. Implementar a Fase 1 (conexão + webhooks + inbox).
4. Configurar a redirect URI e o webhook no App Dashboard.
5. Iniciar o processo de Business Verification/App Review em paralelo.
