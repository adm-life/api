import type { FlowGraph, GraphNode } from './graph.ts'

export type TemplateKey = 'comment_to_dm' | 'keyword' | 'welcome' | 'lead_capture' | 'faq'

function node(id: string, x: number, y: number, data: Record<string, any>): GraphNode {
  return { id, type: 'flow', position: { x, y }, data }
}

export const templates: Record<TemplateKey, { name: string; description: string; build: () => FlowGraph }> = {
  comment_to_dm: {
    name: 'Link do Reels',
    description: 'Envia uma DM com link para quem comentar no Reels.',
    build: () => ({
      nodes: [
        node('n_trigger', 40, 160, {
          kind: 'trigger',
          triggerType: 'comment',
          keywords: ['link', 'eu quero'],
          match: 'contains',
          mediaScope: 'any',
          title: 'Comentário no Reels',
          subtitle: 'Palavras: link, eu quero',
        }),
        node('n_message', 330, 160, {
          kind: 'message',
          mode: 'private_reply',
          text: 'Oi {{first_name}}! Aqui está o link que você pediu 👇',
          buttons: [{ title: 'Abrir link', url: 'https://exemplo.com/produto' }],
          title: 'Enviar DM privada',
          subtitle: '1 resposta por comentário',
        }),
        node('n_tag', 620, 160, {
          kind: 'action',
          action: 'add_tag',
          tag: 'lead',
          title: 'Etiquetar contato',
          subtitle: 'Tag: lead',
        }),
        node('n_end', 900, 160, { kind: 'end', title: 'Fim do fluxo', subtitle: 'Encerra a execução' }),
      ],
      edges: [
        { id: 'e1', source: 'n_trigger', target: 'n_message' },
        { id: 'e2', source: 'n_message', target: 'n_tag' },
        { id: 'e3', source: 'n_tag', target: 'n_end' },
      ],
    }),
  },

  keyword: {
    name: 'Link na DM',
    description: 'Responde uma palavra-chave enviada no direct.',
    build: () => ({
      nodes: [
        node('n_trigger', 40, 160, {
          kind: 'trigger',
          triggerType: 'dm_keyword',
          keywords: ['link', 'material'],
          match: 'contains',
          title: 'DM com palavra-chave',
          subtitle: 'Palavras: link, material',
        }),
        node('n_message', 330, 160, {
          kind: 'message',
          mode: 'dm',
          text: 'Oi {{first_name}}! Aqui está o material que você pediu:',
          buttons: [{ title: 'Abrir material', url: 'https://exemplo.com/material' }],
          title: 'Enviar DM',
          subtitle: 'Mensagem com botão',
        }),
        node('n_tag', 620, 160, {
          kind: 'action',
          action: 'add_tag',
          tag: 'lead',
          title: 'Etiquetar contato',
          subtitle: 'Tag: lead',
        }),
        node('n_end', 900, 160, { kind: 'end', title: 'Fim do fluxo', subtitle: 'Encerra a execução' }),
      ],
      edges: [
        { id: 'e1', source: 'n_trigger', target: 'n_message' },
        { id: 'e2', source: 'n_message', target: 'n_tag' },
        { id: 'e3', source: 'n_tag', target: 'n_end' },
      ],
    }),
  },

  welcome: {
    name: 'Boas-vindas ao primeiro contato',
    description: 'Recebe quem fala com você pela primeira vez.',
    build: () => ({
      nodes: [
        node('n_trigger', 40, 160, {
          kind: 'trigger',
          triggerType: 'first_contact',
          keywords: [],
          title: 'Primeiro contato',
          subtitle: 'Primeira mensagem do contato',
        }),
        node('n_message', 330, 160, {
          kind: 'message',
          mode: 'dm',
          text: 'Oi {{first_name}}! Que bom ter você por aqui 💚 Como posso ajudar?',
          quickReplies: [
            { title: 'Ver produtos', payload: 'produtos' },
            { title: 'Falar com humano', payload: 'humano' },
          ],
          title: 'Boas-vindas',
          subtitle: 'Mensagem com respostas rápidas',
        }),
        node('n_tag', 620, 160, {
          kind: 'action',
          action: 'add_tag',
          tag: 'novo-contato',
          title: 'Etiquetar contato',
          subtitle: 'Tag: novo-contato',
        }),
        node('n_end', 900, 160, { kind: 'end', title: 'Fim do fluxo', subtitle: 'Encerra a execução' }),
      ],
      edges: [
        { id: 'e1', source: 'n_trigger', target: 'n_message' },
        { id: 'e2', source: 'n_message', target: 'n_tag' },
        { id: 'e3', source: 'n_tag', target: 'n_end' },
      ],
    }),
  },

  lead_capture: {
    name: 'Captura de e-mail',
    description: 'Pede o e-mail na DM e salva no contato.',
    build: () => ({
      nodes: [
        node('n_trigger', 40, 160, {
          kind: 'trigger',
          triggerType: 'dm_keyword',
          keywords: ['email', 'material'],
          match: 'contains',
          title: 'DM com palavra-chave',
          subtitle: 'Palavras: email, material',
        }),
        node('n_message', 330, 160, {
          kind: 'message',
          mode: 'dm',
          text: 'Claro! Me envie o seu melhor e-mail que eu te mando o material.',
          title: 'Pedir e-mail',
          subtitle: 'Aguarda a resposta do contato',
        }),
        node('n_delay', 620, 160, {
          kind: 'delay',
          amount: 1,
          unit: 'hours',
          title: 'Aguardar resposta',
          subtitle: '1 hora',
        }),
        node('n_field', 900, 160, {
          kind: 'action',
          action: 'set_field',
          fieldKey: 'email',
          fieldValue: '{{last_message}}',
          title: 'Salvar e-mail',
          subtitle: 'Campo: email',
        }),
        node('n_tag', 1180, 160, {
          kind: 'action',
          action: 'add_tag',
          tag: 'lead',
          title: 'Etiquetar contato',
          subtitle: 'Tag: lead',
        }),
        node('n_end', 1460, 160, { kind: 'end', title: 'Fim do fluxo', subtitle: 'Encerra a execução' }),
      ],
      edges: [
        { id: 'e1', source: 'n_trigger', target: 'n_message' },
        { id: 'e2', source: 'n_message', target: 'n_delay' },
        { id: 'e3', source: 'n_delay', target: 'n_field' },
        { id: 'e4', source: 'n_field', target: 'n_tag' },
        { id: 'e5', source: 'n_tag', target: 'n_end' },
      ],
    }),
  },

  faq: {
    name: 'Perguntas frequentes',
    description: 'Menu rápido com preço, prazo e pagamento.',
    build: () => ({
      nodes: [
        node('n_trigger', 40, 160, {
          kind: 'trigger',
          triggerType: 'dm_keyword',
          keywords: ['preco', 'valor', 'prazo'],
          match: 'contains',
          title: 'DM com palavra-chave',
          subtitle: 'Palavras: preco, valor, prazo',
        }),
        node('n_message', 330, 160, {
          kind: 'message',
          mode: 'dm',
          text: 'Posso te ajudar com:',
          quickReplies: [
            { title: 'Preço', payload: 'preco' },
            { title: 'Prazo', payload: 'prazo' },
            { title: 'Pagamento', payload: 'pagamento' },
          ],
          title: 'Menu de dúvidas',
          subtitle: 'Respostas rápidas',
        }),
        node('n_end', 620, 160, { kind: 'end', title: 'Fim do fluxo', subtitle: 'Encerra a execução' }),
      ],
      edges: [
        { id: 'e1', source: 'n_trigger', target: 'n_message' },
        { id: 'e2', source: 'n_message', target: 'n_end' },
      ],
    }),
  },
}

export function buildTemplate(key: TemplateKey): FlowGraph {
  return templates[key].build()
}
