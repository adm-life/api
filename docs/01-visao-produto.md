# 01 — Visão do Produto

## 1. Resumo executivo

Uma plataforma SaaS (pt-BR) que automatiza conversas no Instagram Direct para criadores, infoprodutores,
lojas e agências. O usuário conecta a conta profissional do Instagram via login oficial da Meta e, em
poucos minutos, cria automações que:

- respondem comentários com uma mensagem privada (comment-to-DM);
- enviam links, cupons e materiais quando alguém manda uma palavra-chave na DM;
- dão boas-vindas a quem fala pela primeira vez;
- capturam e organizam leads (nome, e-mail, telefone, tags e campos personalizados);
- respondem dúvidas com IA usando a base de conhecimento do negócio;
- centralizam todas as conversas em uma inbox compartilhada com a equipe.

O diferencial não é "ter as mesmas features do ManyChat", e sim **executar o essencial com design
próprio, português nativo, onboarding guiado e preço acessível para o mercado brasileiro**.

## 2. Problema

| Dor | Consequência |
|---|---|
| Criador recebe centenas de comentários com a mesma pergunta ("link", "preço", "eu quero") | Responde manualmente, perde vendas e queima tempo. |
| DMs sem resposta em minutos esfriam o lead | A janela de 24h da Meta fecha e o contato é perdido. |
| Leads ficam espalhados na DM, no direct e no WhatsApp | Sem base própria, sem remarketing, sem métrica. |
| Ferramentas gringas são caras, em inglês e complexas | Churn alto e baixa adoção por pequenos negócios. |
| Automação caseira (robô não oficial) | Risco de bloqueio da conta e violação dos termos da Meta. |

## 3. Público e personas

### P1 — Criador de conteúdo / infoprodutor (persona principal)
- 10k–500k seguidores, vende mentoria, curso ou consultoria.
- Usa o Instagram como principal canal de aquisição.
- Quer: "quando comentarem LINK, mandar o link no direct automaticamente".
- Habilidade técnica: baixa. Precisa de templates e onboarding guiado.

### P2 — Loja / e-commerce pequeno
- Vende por DM e catálogo; recebe dúvidas de preço, tamanho, frete.
- Quer: resposta instantânea, recuperação de carrinho via DM, etiquetas de cliente.
- Precisa de integração com planilha/CRM e cupons.

### P3 — Agência / social media
- Gerencia 5–50 contas de clientes.
- Quer: multi-conta, permissões por cliente, relatórios white-label, modelos reutilizáveis.
- Disposição a pagar maior (plano Business/Agency).

### P4 — Operador de suporte (agente de inbox)
- Responde manualmente quando a automação não resolve.
- Quer: assumir a conversa, ver histórico, notas internas, respostas rápidas.

## 4. Jobs to be done

1. "Quando eu postar um Reels, quero que quem comentar 'EU QUERO' receba o link no direct sem eu
   tocar no celular."
2. "Quero capturar o e-mail de quem me chama na DM para vender depois."
3. "Quero que minha equipe veja e responda as conversas em um só lugar."
4. "Quero saber quantos leads cada automação gerou."
5. "Quero responder dúvidas frequentes 24h por dia sem parecer robô."

## 5. Proposta de valor

> **Transforme comentários e DMs em vendas no automático — em português, com a API oficial da Meta,
> sem precisar de programador.**

Pilares:
1. **Rápido:** template → conectar conta → publicar em < 3 minutos.
2. **Seguro:** 100% API oficial; tokens criptografados; respeito às janelas e políticas da Meta.
3. **Visual:** flow builder próprio com preview fiel da conversa no Instagram.
4. **Mensurável:** cada execução gera evento; dashboard mostra cliques, leads e conversões.
5. **Acessível:** plano gratuito real + preço em BRL.

## 6. Escopo

### 6.1 MVP (P0) — ver `11-roadmap.md`
- Cadastro/login, workspace e convite de equipe.
- Conexão de 1 conta profissional do Instagram via Unified Login (SUAT).
- Webhooks de `comments` e `messages` com verificação de assinatura e idempotência.
- Automações rápidas: comment-to-DM, keyword na DM, boas-vindas ao primeiro contato.
- Flow builder com nós essenciais (mensagem, botões, quick replies, delay, condição, tag, campo,
  randomizador, fim).
- Inbox com histórico, assumir conversa, enviar texto/mídia e etiquetar.
- Contatos com tags e campos personalizados.
- Dashboard com métricas básicas (contatos, mensagens, execuções, cliques).
- Limites por plano e bloqueio de automação ao exceder.
- Deploy: API na Vercel + front na Vercel + MongoDB Atlas.

### 6.2 P1
- Broadcasts para contatos na janela de 24h.
- Sequências (follow-up com delays).
- IA de resposta com base de conhecimento + fallback humano.
- Integrações: webhook de saída, Google Sheets, Zapier/Make, CRM via API.
- Multi-conta (agência) e relatórios por cliente.
- A/B test de mensagens e horário inteligente.
- Story reply e story mention como gatilhos.
- Follow gate (`is_user_follow_business`) com verificação.

### 6.3 P2 / futuro
- TikTok e WhatsApp (mesma abstração de canais).
- Página de bio/link na bio integrada.
- Checkout / pagamentos no fluxo.
- App mobile (React Native) para inbox.
- Marketplace de templates.

### 6.4 Não-escopo (explícito)
- Automação não oficial, envio em massa fora da janela de 24h, scraping de seguidores.
- Compra de seguidores, "growth hacking" que viole políticas da Meta.
- Publicação de conteúdo no feed (content publishing) — a permissão existe no app, mas não é foco.
- Gestão de anúncios (ads) — apenas leitura, se necessário para atribuição.

## 7. Métricas de sucesso

| Métrica | Meta MVP |
|---|---|
| Tempo até primeira automação publicada | < 5 min (p50) |
| Ativação (conectou IG + publicou 1 automação) | ≥ 40% dos cadastros |
| Automações ativas por workspace | ≥ 1,5 |
| Mensagens automatizadas/mês por conta ativa | ≥ 500 |
| Taxa de erro de envio (não-política) | < 2% |
| Churn mensal | < 5% |
| NPS | ≥ 45 |

## 8. Posicionamento e concorrência

| Concorrente | Força | Onde ganhamos |
|---|---|---|
| ManyChat | Recursos, marca, integrações | Preço em BRL, onboarding pt-BR, design simples, suporte próximo |
| Chatfuel | Simplicidade | Instagram-first, flow builder mais claro |
| Ferramentas nacionais | Preço | API oficial, confiabilidade, design e IA |
| Robôs caseiros | Preço | Segurança, não bloqueio, métricas |

**Não competir por quantidade de features** no início: competir por tempo-até-valor e confiança.

## 9. Restrições estratégicas

1. Dependência total das políticas e da API da Meta — mudanças de permissão exigem adaptação rápida.
2. App Review e verificação de negócio são pré-requisitos para atender contas de terceiros
   (Advanced Access). O MVP pode operar em Standard Access com contas de teste/do próprio dono.
3. A janela de 24h limita broadcasts; o produto deve educar o usuário em vez de contornar a regra.
4. Custo de IA e de armazenamento precisa caber no plano.
5. Dados pessoais (LGPD): consentimento, exclusão e retenção precisam estar no produto desde o dia 1.

## 10. Narrativa de onboarding (referência para UX)

1. "Conecte seu Instagram" (login oficial, explicação de cada permissão).
2. "Qual seu objetivo?" → Vender mais / Capturar leads / Responder dúvidas / Crescer seguidores.
3. Sugestão de template baseada no objetivo.
4. Editor com preview e botão "Testar no meu Instagram".
5. "Publicar" → status ativo e checklist de segurança (conta profissional, conta pública, webhooks).
6. Dashboard com primeira métrica em tempo real.
