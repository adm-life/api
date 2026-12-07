import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// ============================================================================
// CATÁLOGO CENTRAL DE EMAILS
// ----------------------------------------------------------------------------
// Fonte única de verdade que liga cada gatilho de email ao seu template HTML
// e ao assunto (subject). A CHAVE é o caminho do template dentro de
// `/emails/templates` (sem a extensão .html), o que mantém catálogo e disco
// auto-sincronizados.
//
// Para adicionar um email: crie o HTML em /emails/templates/<bloco>/<slug>.html
// e registre a chave aqui com o subject. O envio é feito por
// EmailService.sendTemplated({ to, templateKey, variables }).
//
// `vars` documenta as variáveis Handlebars que cada template espera — serve
// de contrato pra quem dispara o email (validado por EmailService.validateTemplateVars).
// ============================================================================

const EMAIL_CATALOG = {
  // --- Acesso e conta --------------------------------------------------------
  'acesso/boas-vindas': {
    subject: 'Bem-vindo à IVION — acesse sua conta',
    vars: ['nome', 'link_acesso'],
  },
  'acesso/recuperacao-senha': {
    subject: 'Recuperação de senha — seu código de verificação',
    vars: ['nome', 'code'],
  },
  'acesso/senha-alterada': {
    subject: 'Sua senha foi alterada com sucesso',
    vars: ['nome', 'email', 'data_alteracao'],
  },
  'acesso/novo-login': {
    subject: 'Novo acesso detectado na sua conta IVION',
    vars: ['nome', 'data_login', 'local_login'],
  },

  // --- Assinatura e pagamentos (webhook Stripe) ------------------------------
  'assinatura-cartao/pagamento-aprovado': {
    subject: 'Renovação confirmada — sua assinatura IVION está ativa',
    vars: ['nome', 'plano_atual', 'data_vencimento', 'link_acesso'],
  },
  'assinatura-cartao/cartao-recusado': {
    subject: 'Não conseguimos processar seu pagamento',
    vars: ['nome', 'link_atualizar_cartao', 'data_nova_tentativa'],
  },
  'assinatura-cartao/plano-alterado': {
    subject: 'Seu plano IVION foi alterado',
    vars: ['nome', 'plano_anterior', 'plano_atual', 'data_vencimento', 'link_acesso'],
  },
  'upgrade-downgrade-cancelamento/cancelamento-confirmado': {
    subject: 'Seu cancelamento foi confirmado',
    vars: ['nome', 'data_fim_acesso', 'link_reativar'],
  },

  // --- Leads (beta testers) ---------------------------------------------------
  'leads/confirmacao-cadastro': {
    subject: 'Cadastro recebido — seleção do beta fechado do Ivion',
    vars: ['nome', 'email', 'mensagem'],
  },
  'leads/qualificacao-aprovado': {
    subject: 'Seu e-mail foi aprovado na validação do beta do Ivion',
    vars: ['email', 'mensagem'],
  },
  'leads/qualificacao-reprovado': {
    subject: 'Resultado da validação para o beta do Ivion',
    vars: ['email', 'mensagem'],
  },
  'leads/convite-teste': {
    subject: 'Convite — participe do beta fechado do Ivion no Google Play',
    vars: ['email', 'mensagem', 'linkConvite'],
  },
  'leads/ativacao-testador': {
    subject: 'Participação confirmada — instale e teste o Ivion',
    vars: ['email', 'mensagem'],
  },
  'leads/inatividade-teste': {
    subject: 'Atualização sobre sua participação no beta do Ivion',
    vars: ['email', 'mensagem'],
  },

  // --- Marketing (envio em lote pelo admin) ----------------------------------
  'marketing/apresentacao': {
    subject: 'Conheça o IVION — Seu Assistente Clínico Offline',
    vars: ['nome', 'link_cadastro'],
  },
}

// Diretório raiz dos templates (este arquivo está em /helpers).
// Usamos __dirname para subir de dist/helpers até a raiz e acessar src/emails/templates
const TEMPLATES_DIR = path.join(__dirname, '..', '..', 'src', 'emails', 'templates')

// Resolve o caminho absoluto do template HTML a partir da chave do catálogo.
function resolveTemplatePath(key: string) {
  return path.join(TEMPLATES_DIR, `${key}.html`)
}

export { EMAIL_CATALOG, resolveTemplatePath, TEMPLATES_DIR }
