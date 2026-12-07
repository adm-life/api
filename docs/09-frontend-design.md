# 09 — Frontend e Design

## 1. Stack

| Camada | Escolha | Motivo |
|---|---|---|
| Base | **React 19 + TypeScript + Vite** | Rapidez, ecossistema, deploy estático na Vercel. |
| Roteamento | React Router 7 (modo library) | Rotas aninhadas, lazy loading, guards. |
| Dados servidor | **TanStack Query v5** | Cache, retry, invalidação, paginação infinita. |
| Estado global | Zustand | Workspace ativo, UI, preferências. |
| Formulários | React Hook Form + Zod | Validação compartilhada com o backend. |
| Estilo | **Tailwind CSS + shadcn/ui** | Design system consistente e acessível. |
| Canvas de fluxo | **@xyflow/react (React Flow 12)** | Nós customizados, zoom, minimapa, conexões. |
| Gráficos | Recharts | Leve e suficiente para o dashboard. |
| Ícones | lucide-react | Consistência e tamanho. |
| Datas | date-fns + date-fns-tz | Fuso do workspace. |
| Toasts | sonner | Feedback não intrusivo. |
| Testes | Vitest + Testing Library + Playwright | Unitário, componente e E2E. |

**Não usar:** Redux (desnecessário), Moment.js, Bootstrap, bibliotecas de flow proprietárias,
Socket.io no cliente no MVP.

## 2. Identidade visual (design próprio)

O objetivo é **não parecer um clone do ManyChat**. Referência de qualidade: Linear, Notion, Stripe
Dashboard. Nada de roxo genérico de SaaS.

### 2.1 Paleta
| Token | Hex | Uso |
|---|---|---|
| `--brand-600` | `#0E7C66` | Primária (verde-petróleo) |
| `--brand-500` | `#12A183` | Hover/realce |
| `--brand-100` | `#D7F5EC` | Fundos suaves |
| `--accent-500` | `#FF6B57` | Coral para CTA secundário/destaques |
| `--ink-900` | `#0F172A` | Texto principal |
| `--ink-600` | `#475569` | Texto secundário |
| `--ink-300` | `#CBD5E1` | Bordas |
| `--surface` | `#FFFFFF` | Fundo de cards |
| `--canvas` | `#F6F8F7` | Fundo do app |
| `--success` | `#16A34A` | Sucesso |
| `--warning` | `#D97706` | Atenção |
| `--danger` | `#DC2626` | Erro |
| `--info` | `#2563EB` | Informativo |

Modo escuro opcional (P1) com os mesmos tokens invertidos.

### 2.2 Tipografia
- Títulos: **Sora** (600/700), tracking levemente negativo.
- Corpo/UI: **Inter** (400/500/600).
- Números de métricas: Inter tabular (`font-variant-numeric: tabular-nums`).
- Escala: 12 / 14 / 16 / 20 / 24 / 32 / 40 px. Line-height 1.5 no corpo, 1.2 em títulos.

### 2.3 Forma e movimento
- Raio: 8 px (inputs/botões), 12 px (cards), 16 px (modais), 999 px (pills).
- Sombra suave em cards (`0 1px 2px rgba(15,23,42,.06), 0 8px 24px -12px rgba(15,23,42,.12)`).
- Transições 150–200 ms `ease-out`; respeitar `prefers-reduced-motion`.
- Densidade confortável; tabelas com linhas de 56 px.

### 2.4 Tom de voz (pt-BR)
- Direto, próximo, sem jargão de marketing.
- "Sua automação está no ar" em vez de "Deploy concluído com sucesso".
- Nunca prometer resultado garantido nem "sem risco de bloqueio".
- Erros explicam **o que fazer**, não só o que falhou.

## 3. Estrutura de pastas

```
FRONT/
  src/
    app/
      router.tsx
      providers.tsx        # QueryClient, Theme, Toaster
      layouts/
        AppLayout.tsx      # sidebar + topbar
        AuthLayout.tsx
        OnboardingLayout.tsx
    pages/
      auth/ (Login, Register, Forgot, Reset, AcceptInvite)
      onboarding/ (ConnectInstagram, ChooseGoal, FirstFlow, Done)
      dashboard/
      flows/ (FlowList, FlowEditor)
      inbox/
      contacts/ (ContactList, ContactDetail)
      broadcasts/
      analytics/
      settings/ (Profile, Workspace, Team, Instagram, TagsFields, Integrations, Billing)
      errors/ (404, 500, Forbidden)
    features/
      flows/ (api.ts, hooks.ts, components/, nodes/, validation.ts)
      inbox/ (api.ts, hooks.ts, components/)
      contacts/
      instagram/
      analytics/
      billing/
    components/
      ui/ (Button, Input, Select, Dialog, Sheet, Table, Tabs, Badge, Tooltip, EmptyState, Skeleton)
      layout/ (Sidebar, Topbar, WorkspaceSwitcher, UserMenu)
      feedback/ (ErrorBoundary, Toast helpers)
      data/ (DataTable, Pagination, Filters)
    lib/
      http.ts             # fetch wrapper com refresh
      queryKeys.ts
      formatters.ts       # datas, números, bytes, moeda
      constants.ts
    stores/
      authStore.ts
      workspaceStore.ts
      uiStore.ts
    types/
    styles/
      globals.css         # tokens, base, utilitários
  public/
  index.html
  vite.config.ts
  tailwind.config.ts
  vercel.json
  .env.example
```

## 4. Rotas

| Rota | Tela | Guard |
|---|---|---|
| `/login`, `/register`, `/forgot`, `/reset` | Auth | público |
| `/invite/:token` | Aceitar convite | autenticado |
| `/onboarding/*` | Wizard | autenticado sem IG conectado |
| `/` | Dashboard | auth + workspace |
| `/flows` | Lista de automações | auth |
| `/flows/:id` | Editor de fluxo | auth + admin/agent |
| `/inbox` e `/inbox/:conversationId` | Inbox | auth |
| `/contacts` e `/contacts/:id` | Contatos | auth |
| `/broadcasts` e `/broadcasts/new` | Broadcasts (P1) | auth + admin |
| `/analytics` | Métricas | auth |
| `/settings/*` | Configurações | auth (billing só owner) |
| `*` | 404 | — |

Guards no `loader`/componente + verificação de papel no backend (nunca só no front).

## 5. Telas e wireframes

### 5.1 Login / cadastro
Layout dividido: à esquerda, formulário centralizado (max 400 px); à direita, painel visual com
mockup de conversa e prova social. Mobile: só o formulário.
Campos com labels visíveis, erros inline, botão primário largo, link "Esqueci minha senha".

### 5.2 Onboarding
Barra de progresso de 4 passos. Passo 1: conectar Instagram com explicação de cada permissão em
linguagem simples ("Ler mensagens", "Responder comentários"). Passo 2: objetivo (4 cards). Passo 3:
template sugerido com preview. Passo 4: checklist de publicação + botão "Testar no meu Instagram".

### 5.3 Dashboard
- Saudação + nome do workspace.
- 4 cards de KPI (contatos novos, conversas, mensagens, cliques) com variação vs período anterior.
- Gráfico de área (7/30/90 dias) com seletor de período.
- Lista "Automações com melhor desempenho" (top 3).
- Bloco "Precisa de atenção": token, webhook, limite de plano, erros.
- Checklist de onboarding enquanto não concluído.

### 5.4 Lista de automações
Grid de cards (3 colunas em desktop). Cada card: nome, badge de status, gatilho em uma linha
("Comentário com 'link'"), métricas compactas, menu `...`, toggle ativo/pausado. Botão primário
"Nova automação" abre modal com templates e "começar do zero". Empty state com 3 templates.

### 5.5 Editor de fluxo (tela mais importante)
```
┌──────────────────────────────────────────────────────────────────────┐
│ ← Voltar  Nome do fluxo [status]        [Testar] [Salvar] [Publicar] │
├──────────┬─────────────────────────────────────────────┬─────────────┤
│ Paleta   │                 Canvas                      │ Inspector   │
│ Gatilho  │   [Gatilho]──▶[Mensagem]──▶[Delay]──▶[Fim]  │ Config do   │
│ Mensagem │                                             │ nó + preview│
│ Lógica   │                                             │             │
│ Ações    │                                             │             │
├──────────┴─────────────────────────────────────────────┴─────────────┤
│ Erros: 1   •  Zoom 100%  •  Minimapa                                  │
└──────────────────────────────────────────────────────────────────────┘
```
- Paleta à esquerda (busca + categorias), arrastar para o canvas ou clicar para adicionar.
- Nós com ícone, título curto, resumo do conteúdo e handle de saída; badge de erro.
- Inspector à direita: formulário do nó com validação imediata; preview da mensagem em moldura de
  celular (9:16) com bolhas fiéis ao Instagram.
- Autosave a cada 2 s (debounce) com indicador "Salvo às 14:32"; conflito de versão → modal.
- Publicar: valida, mostra resumo de mudanças e confirma.
- Atalhos: `Ctrl+Z/Y`, `Delete`, `Ctrl+D` duplicar nó, `Espaço` + arrastar para mover canvas.
- Acessibilidade: navegação por teclado nos nós, foco visível, `aria-label` nos handles.

### 5.6 Inbox
Três colunas: lista (320 px), thread (flex), painel do contato (300 px, colapsável).
- Lista: busca, filtros em pills, item com avatar, nome, preview, hora, badge de não lida e de tag.
- Thread: cabeçalho com @username, status da janela ("24h aberta" com contagem), botão "Assumir".
  Mensagens agrupadas; automação identificada com etiqueta "Bot"; composer com texto, anexo, quick
  replies e respostas rápidas (`/`). Enter envia, Shift+Enter quebra linha.
- Painel: perfil, tags, campos, origem, execuções, notas internas.
- Estado vazio: "Nenhuma conversa por aqui. Quando alguém chamar no direct, aparece aqui."

### 5.7 Contatos
Tabela com colunas configuráveis: contato, @username, tags, campos, origem, última interação,
opt-out. Filtros no topo; seleção em massa com barra de ações. Drawer lateral para detalhe rápido;
página completa para histórico.

### 5.8 Analytics
Filtro de período fixo no topo; cards; gráficos; tabela de fluxos com ordenação; botão exportar.
Cada gráfico tem estado vazio e estado de erro com "tentar novamente".

### 5.9 Configurações
Abas: Perfil, Workspace, Equipe, Instagram, Tags e campos, Integrações, Plano e cobrança.
Formulários com salvamento explícito e feedback; zonas perigosas destacadas em vermelho.

## 6. Componentes do design system

Obrigatórios no MVP: `Button` (primary/secondary/ghost/danger, loading), `Input`, `Textarea`,
`Select`, `Combobox`, `Checkbox`, `Switch`, `RadioGroup`, `Badge`, `Tag`, `Avatar`, `Card`, `Dialog`,
`Sheet`, `DropdownMenu`, `Tabs`, `Table`, `Pagination`, `Tooltip`, `Popover`, `Toast`, `Alert`,
`Skeleton`, `EmptyState`, `Progress`, `SegmentedControl`, `DatePicker`, `PhonePreview`, `StatCard`,
`PageHeader`, `FilterBar`, `ConfirmDialog`.

Regras: variantes via `cva`, classes com `cn()`, foco visível, `aria-*`, tamanhos `sm/md/lg`,
estados `disabled/loading/error`.

## 7. Dados e estado

### 7.1 Cliente HTTP
`lib/http.ts`:
- Base URL `import.meta.env.VITE_API_URL`.
- Access token em memória (Zustand), refresh em cookie `httpOnly` (`credentials: 'include'`).
- Em 401: chamar `/auth/refresh` uma vez, repetir a requisição original; se falhar, logout.
- `X-Workspace-Id` sempre presente.
- Tratamento global de `PLAN_LIMIT` e `WINDOW_CLOSED` com mensagens específicas.

### 7.2 Query keys
```ts
export const qk = {
  me: ['me'],
  workspaces: ['workspaces'],
  igAccounts: (w: string) => ['ig-accounts', w],
  contacts: (w: string, f: object) => ['contacts', w, f],
  conversations: (w: string, f: object) => ['conversations', w, f],
  messages: (id: string) => ['messages', id],
  flows: (w: string) => ['flows', w],
  flow: (id: string) => ['flow', id],
  analytics: (w: string, range: string) => ['analytics', w, range],
}
```
Invalidação após mutação; optimistic update apenas em toggles e tags.

### 7.3 Polling do inbox
`refetchInterval: 5000` quando a aba está visível; pausar com `refetchIntervalInBackground: false`.
Ao abrir uma conversa, `POST /read` e invalidar a lista.

## 8. Acessibilidade e responsividade

- Contraste mínimo AA; foco visível em todos os interativos.
- Formulários com `label`, `aria-describedby` para erro/ajuda.
- Diálogos com foco preso e `Esc` para fechar.
- Editor de fluxo: alternativa por teclado e lista textual de nós (P1).
- Mobile: inbox e dashboard funcionam; editor de fluxo é somente leitura com aviso "edite no desktop".
- Breakpoints: `sm 640`, `md 768`, `lg 1024`, `xl 1280`.

## 9. Performance

- Code splitting por rota (`React.lazy` + `Suspense`).
- Virtualizar listas grandes (`@tanstack/react-virtual`) em contatos/mensagens.
- Memoizar nós do React Flow; evitar re-render do canvas inteiro ao digitar no inspector.
- Imagens com `loading="lazy"` e `srcset`; avatares com fallback de iniciais.
- Bundle alvo: < 250 KB gzip no carregamento inicial (canvas e charts em chunks separados).

## 10. Deploy na Vercel

`FRONT/vercel.json`:
```json
{
  "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }],
  "headers": [
    { "source": "/assets/(.*)", "headers": [{ "key": "Cache-Control", "value": "public, max-age=31536000, immutable" }] }
  ]
}
```
- Build: `npm run build` → `dist`.
- `VITE_API_URL` por ambiente (Production/Preview).
- Headers de segurança (CSP, X-Frame-Options) no domínio do app.
- Preview por PR para validação de design.

## 11. Testes de front

- **Unitário:** formatação, validação de nós, normalização de keyword (espelhando o backend).
- **Componente:** formulários, tabela, estados de erro/vazio.
- **E2E (Playwright):** login → onboarding → criar automação → publicar → simular conversa →
  ver no inbox. Rodar contra API mockada ou ambiente de staging.
- **Visual:** snapshots das telas principais (P1).

## 12. Anti-padrões de UI

1. Modal dentro de modal.
2. Salvar automaticamente sem indicador.
3. Esconder limites de plano até o erro.
4. Cores de status conflitantes (vermelho para "ativo").
5. Textos técnicos da Meta expostos sem tradução.
6. Canvas sem validação visível.
7. Tabelas sem estado vazio ou de carregamento.
8. Formulários que perdem dados ao navegar.
