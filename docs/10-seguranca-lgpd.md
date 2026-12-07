# 10 — Segurança, Privacidade e LGPD

## 1. Ativos e ameaças

### 1.1 Ativos críticos
1. Tokens de acesso da Meta (SUAT) — dão controle total de mensagens/comentários da conta do cliente.
2. Dados pessoais de contatos (IGSID, nome, @username, foto, e-mail/telefone coletados em campos).
3. Conteúdo de conversas.
4. Credenciais de usuários da plataforma.
5. Segredos de infraestrutura (App Secret, chaves de criptografia, Stripe, SMTP, IA).

### 1.2 Ameaças principais
| Ameaça | Vetor | Mitigação |
|---|---|---|
| Vazamento de token | logs, resposta de API, banco sem criptografia | criptografia em repouso, remoção de serializers, mascaramento de logs |
| Sequestro de sessão | XSS, refresh token roubado | access curto em memória, refresh httpOnly + rotação, CSP |
| Acesso cruzado entre tenants | IDOR, query sem `workspaceId` | escopo obrigatório, testes de isolamento, validação de vínculo |
| Webhook forjado | POST falso | HMAC `X-Hub-Signature-256` com corpo bruto |
| Replay de webhook | reenvio malicioso | dedupe por `mid`/`comment_id` + janela de tempo |
| Abuso de automação | spam, opt-in inexistente | janelas, opt-out, rate limit, limites de plano |
| Enumeração de contas | login/cadastro | respostas genéricas, rate limit, lockout |
| Escalada de privilégio | troca de papel no body | RBAC no servidor, nunca confiar no front |
| Exfiltração em exportação | CSV com PII | autorização, link assinado curto, auditoria |
| Injeção em templates | variáveis do contato | escapar quando HTML; nunca executar código |

## 2. Autenticação

- Senhas com **bcrypt** (cost 12) ou argon2id; nunca reversível.
- Política mínima: 8 caracteres, bloqueio de senhas comuns (lista), sem exigir composição artificial.
- **Access token JWT** curto (15–60 min) com `sub`, `wsp`, `role`, `jti`.
- **Refresh token** opaco/rotativo, hash no banco, `httpOnly`, `Secure`, `SameSite=Lax`
  (ou `None` se domínio cruzado — exigir HTTPS e proteção CSRF).
- Rotação a cada uso; reutilização de refresh revogado invalida a família (detecção de roubo).
- Logout revoga o refresh atual; "sair de todos" revoga todos.
- Recuperação de senha: token de uso único, hash no banco, validade 30 min, invalidação após uso.
- Rate limit: 5 tentativas/min por IP+e-mail; backoff progressivo; CAPTCHA após 10 falhas (P1).
- 2FA TOTP para `owner/admin` (P1) e obrigatório para admin global.
- Sessões visíveis em "Segurança" (P2).

## 3. Autorização (RBAC)

| Recurso | owner | admin | agent | viewer |
|---|---|---|---|---|
| Ver dashboard/analytics | ✅ | ✅ | ✅ | ✅ |
| Inbox (responder, assumir) | ✅ | ✅ | ✅ | ❌ (só ler) |
| Contatos (editar, exportar) | ✅ | ✅ | ✅ (sem exportar) | ❌ |
| Fluxos (criar/editar/publicar) | ✅ | ✅ | ❌ | ❌ |
| Configurações do workspace | ✅ | ✅ | ❌ | ❌ |
| Equipe e convites | ✅ | ✅ | ❌ | ❌ |
| Billing e plano | ✅ | ❌ | ❌ | ❌ |
| Excluir workspace | ✅ | ❌ | ❌ | ❌ |
| Desconectar Instagram | ✅ | ✅ | ❌ | ❌ |
| Auditoria | ✅ | ✅ | ❌ | ❌ |

Implementação: middleware `requireWorkspaceRole(...roles)` após `authMiddleware` e
`workspaceMiddleware`. Toda query de repositório recebe `workspaceId` obrigatório. Testes automatizados
tentam acessar recurso de outro workspace e esperam 404 (não 403, para não revelar existência).

## 4. Tokens da Meta

- Criptografia **AES-256-GCM**; chave `TOKEN_ENCRYPTION_KEY` (32 bytes base64) fora do banco.
- Formato: `v1:<iv_base64>:<tag_base64>:<ciphertext_base64>`; `v1` permite rotação.
- Descriptografia apenas no momento da chamada à Graph API; nunca em memória por mais tempo que o
  necessário; nunca em resposta HTTP.
- Logs: jamais imprimir token, `Authorization`, `code` OAuth ou App Secret. Filtro global no logger
  (regex para `EAAB`, `IGQV`, `gsk_`, `sk-`, `Bearer`).
- Acesso ao banco restrito; backups criptografados; nenhum dump em máquina local.
- Rotação de chave: gerar `v2`, reencriptar em job, manter leitura de `v1` por 30 dias.
- Detecção de uso indevido: alerta se token for descriptografado fora dos módulos permitidos (code
  review + lint customizado).
- Revogação: ao desconectar, apagar token e registrar auditoria.

## 5. Segurança de webhooks

1. `express.raw({ type: 'application/json' })` **antes** do `express.json()` na rota.
2. Calcular HMAC-SHA256 do corpo bruto com `META_APP_SECRET`; comparar com
   `crypto.timingSafeEqual`.
3. Rejeitar assinatura inválida com 401 sem gravar nada.
4. Limitar tamanho do body (ex.: 1 MB) e taxa por IP.
5. Deduplicar por chave de negócio (não só por `eventId`).
6. Validar `object === 'instagram'` e `entry[].id` conhecido; ignorar contas desconhecidas.
7. Responder 200 e processar assíncrono; nunca executar o fluxo no request.
8. Guardar payload bruto por 90 dias para auditoria/replay, com acesso restrito.
9. **Data Deletion Request Callback** da Meta: implementar endpoint público que recebe
   `signed_request`, valida assinatura, apaga/anonimiza dados do usuário e retorna
   `{ url, confirmation_code }` conforme exigido pela Meta.

## 6. Proteção de dados

### 6.1 Inventário de PII
| Dado | Finalidade | Base legal (LGPD) | Retenção |
|---|---|---|---|
| Nome, @username, foto | identificar contato e personalizar | execução de contrato / legítimo interesse | enquanto o contato existir |
| IGSID | chave técnica | execução de contrato | idem |
| Mensagens | prestar o serviço e histórico | execução de contrato | 24 meses (configurável) |
| E-mail/telefone coletados | leads do cliente | consentimento do titular (via conversa) | até exclusão |
| Dados de billing | obrigação fiscal | obrigação legal | 5 anos |
| Logs de acesso | segurança | legítimo interesse | 6 meses |
| Tokens | operar integração | execução de contrato | até desconexão |

### 6.2 Controles
- TLS 1.2+ em trânsito; criptografia em repouso no Atlas (atlas encryption) e backups.
- Segredos em variáveis de ambiente/Vercel; nunca no repositório (`.env` no `.gitignore`).
- Exportações com link assinado, expiração 15 min, auditoria e limite por plano.
- Dados de teste separados de produção; proibido copiar base de produção para dev.
- Mascaramento de PII em logs (texto de mensagem, e-mail, telefone).
- Minimização: não coletar o que não é usado; não armazenar payload além do necessário.
- Backups: diários, retenção 30 dias, teste de restauração trimestral.

### 6.3 Direitos do titular (LGPD Art. 18)
| Direito | Como atender |
|---|---|
| Confirmação e acesso | endpoint/admin que gera relatório do contato |
| Correção | edição de campos no painel |
| Anonimização/bloqueio/eliminação | exclusão de contato/workspace (job + tombstone) |
| Portabilidade | exportação CSV/JSON |
| Informação sobre compartilhamento | política de privacidade + DPA |
| Revogação de consentimento | opt-out e exclusão |
| Oposição | opt-out |

Prazo interno: **15 dias**; registrar solicitação, responsável e evidência.

### 6.4 Papéis LGPD
- **Controlador:** o cliente (dono da conta IG) decide sobre os dados dos contatos.
- **Operador:** a plataforma processa em nome do cliente.
- Contrato/DPA com o cliente, cláusulas de suboperadores (Meta, MongoDB, Vercel, Bunny, Stripe, IA).
- Encarregado (DPO): e-mail publicado na política de privacidade.

### 6.5 Transferência internacional
Meta, Vercel, MongoDB Atlas e provedores de IA podem processar fora do Brasil. Documentar na política
e usar cláusulas contratuais padrão/adequação.

### 6.6 Incidentes
1. Detectar e classificar (dados pessoais? risco relevante?).
2. Conter (revogar tokens, bloquear acesso, rotacionar chaves).
3. Registrar linha do tempo e evidências.
4. Notificar ANPD e titulares em prazo razoável quando houver risco relevante.
5. Post-mortem e ações corretivas.

## 7. Políticas da Meta

- Cumprir **Platform Terms**, **Developer Policies** e **Automated Chats on Instagram**.
- Não usar dados recebidos para publicidade fora do app, venda de dados ou criação de perfis
  cross-site.
- Respeitar janelas de mensagem e tags (ver `03-regras-de-negocio.md`).
- Implementar exclusão de dados mediante solicitação (callback da Meta).
- Não solicitar permissões além do necessário.
- Manter política de privacidade e termos de uso públicos e linkados no app.
- Responder a auditorias da Meta e manter contato técnico atualizado.

## 8. Segurança operacional

- Ambientes separados: `dev`, `staging`, `prod` com bancos e chaves distintos.
- Acesso a produção por SSO + princípio do menor privilégio; sem acesso direto ao banco para todos.
- Deploy apenas via CI com revisão; migrations revisadas.
- Dependências: `npm audit` no CI, Dependabot, lockfile commitado.
- Headers: HSTS, CSP, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`.
- CORS allowlist estrita (apenas domínios do app).
- Limite de payload e timeout em todas as rotas.
- Logs de auditoria imutáveis (append-only) com retenção de 5 anos.

## 9. Checklist de segurança antes do go-live

- [ ] Tokens criptografados e ausentes de logs/respostas.
- [ ] Assinatura de webhook validada com corpo bruto.
- [ ] Dedupe e idempotência testados.
- [ ] Isolamento de workspace testado (IDOR).
- [ ] RBAC aplicado no backend em todas as rotas.
- [ ] Rate limit em auth, envio e webhooks.
- [ ] Refresh token rotativo e revogável.
- [ ] Política de privacidade, termos e DPA publicados.
- [ ] Callback de exclusão de dados da Meta implementado.
- [ ] Retenção e jobs de limpeza ativos.
- [ ] Backup e restauração testados.
- [ ] Plano de resposta a incidentes documentado.
- [ ] 2FA para admin global.
- [ ] Alertas de token inválido e pico de erros.
