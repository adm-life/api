import type { LidStatus } from '../types/lid.ts'

// ============================================================================
// MENSAGENS PADRÃO POR STATUS — FLUXO BETA TESTERS
// ----------------------------------------------------------------------------
// Quando o admin NÃO envia uma mensagem customizada na mudança de status,
// o servidor usa o texto padrão abaixo, específico para cada etapa do funil.
// Os textos são SEMPRE plain text: quebras de linha (\n) e pontuação são
// preservadas e convertidas em <br> na renderização do template (helper nl2br).
// ============================================================================

export const LEAD_STATUS_DEFAULT_MESSAGES: Record<LidStatus, string> = {
  LEAD: [
    'Recebemos seu cadastro no beta fechado do Ivion.',
    '',
    'Status atual: EM VALIDAÇÃO.',
    'Estamos conferindo se o e-mail informado está associado a uma Conta Google válida para o teste fechado no Android.',
    '',
    'Próximas etapas:',
    '1. Você receberá o resultado da validação por e-mail.',
    '2. Se aprovado, enviaremos o convite com o link de acesso ao teste.',
    '3. Aceite o convite, instale o app e envie seu feedback.',
    '',
    'Participantes do beta recebem 90 dias de acesso Gift ao Ivion.',
  ].join('\n'),

  QUALIFIED: [
    'Boa notícia: seu e-mail foi APROVADO na validação para o beta fechado do Ivion.',
    '',
    'Status atual: QUALIFICADO.',
    'Você está na fila para receber o convite com o link de acesso ao teste no Google Play.',
    '',
    'Fique de olho na sua caixa de entrada (e no spam).',
  ].join('\n'),

  REJECTED: [
    'Infelizmente seu e-mail não foi aprovado na validação para o beta fechado do Ivion nesta rodada.',
    '',
    'Status atual: REPROVADO.',
    'Isso pode acontecer se o endereço não estiver associado a uma Conta Google ou se as vagas desta rodada foram preenchidas.',
    '',
    'Você pode tentar novamente na próxima seleção com um e-mail vinculado a uma Conta Google ou Google Workspace.',
    '',
    'Obrigado pelo interesse no Ivion.',
  ].join('\n'),

  INVITED: [
    'Você foi convidado para o beta fechado do Ivion no Android!',
    '',
    'Status atual: CONVIDADO.',
    '',
    'Como participar:',
    '1. Acesse o link de convite do teste fechado (enviado nesta mensagem).',
    '2. Aceite a participação com sua Conta Google.',
    '3. Aguarde a liberação de acesso (pode levar algumas horas).',
    '4. Instale o Ivion pela página do teste no Google Play.',
    '',
    'Seu acesso Gift de 90 dias será associado ao participante conforme as regras do programa beta.',
  ].join('\n'),

  OPTED_IN: [
    'Sua participação no beta fechado do Ivion foi confirmada!',
    '',
    'Status atual: INSCRITO.',
    '',
    'O que fazer agora:',
    '1. Instale o app Ivion pela página do teste fechado no Google Play.',
    '2. Use as calculadoras e ferramentas no seu dia a dia.',
    '3. Envie seu feedback — é ele que melhora o produto antes do lançamento.',
  ].join('\n'),

  ACTIVE_TESTER: [
    'Você já consta como TESTADOR ATIVO do beta do Ivion. Obrigado!',
    '',
    'Status atual: TESTADOR ATIVO.',
    '',
    'Continue usando o app e enviando feedback. Sua participação garante os 90 dias de acesso Gift previsto no programa beta.',
    '',
    'Qualquer problema que encontrar, responda este e-mail — queremos ouvir tudo.',
  ].join('\n'),

  INACTIVE: [
    'Seu acesso ao beta fechado do Ivion está INATIVO.',
    '',
    'Status atual: INATIVO.',
    'Isso acontece quando o período de participação termina ou quando não identificamos atividade no teste.',
    '',
    'Se acredita que isso foi um erro, responda este e-mail que verificaremos para você.',
  ].join('\n'),
}

// Template disparado em cada transição de status (POST /lids usa o de cadastro).
export const LEAD_STATUS_TEMPLATES: Partial<Record<LidStatus, string>> = {
  QUALIFIED: 'leads/qualificacao-aprovado',
  REJECTED: 'leads/qualificacao-reprovado',
  INVITED: 'leads/convite-teste',
  OPTED_IN: 'leads/ativacao-testador',
  ACTIVE_TESTER: 'leads/ativacao-testador',
  INACTIVE: 'leads/inatividade-teste',
}

// Timestamp de evento atualizado automaticamente em cada transição.
export const LEAD_STATUS_EVENT_FIELD: Partial<Record<LidStatus, 'invitedAt' | 'optedInAt' | 'activatedAt'>> = {
  INVITED: 'invitedAt',
  OPTED_IN: 'optedInAt',
  ACTIVE_TESTER: 'activatedAt',
}

export const LEAD_MESSAGE_MAX_LENGTH = 2000
