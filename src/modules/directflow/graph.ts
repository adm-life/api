export type GraphNode = {
  id: string
  type?: string
  position?: { x: number; y: number }
  data?: Record<string, any>
  config?: Record<string, any>
}

export type GraphEdge = {
  id?: string
  source: string
  target: string
  sourceHandle?: string | null
}

export type FlowGraph = { nodes: GraphNode[]; edges: GraphEdge[] }

export type NodeKind = 'trigger' | 'message' | 'delay' | 'condition' | 'action' | 'end'

export type TriggerType = 'comment' | 'dm_keyword' | 'first_contact' | 'story_reply' | 'postback' | 'manual'

export type ValidationIssue = { nodeId?: string; message: string }

export function nodeKind(node: GraphNode): NodeKind {
  const type = String(node.type ?? '')
  if (type.startsWith('trigger.')) return 'trigger'
  if (type.startsWith('message.')) return 'message'
  if (type === 'logic.delay') return 'delay'
  if (type === 'logic.condition') return 'condition'
  if (type === 'logic.random') return 'condition'
  if (type.startsWith('action.')) return 'action'
  if (type === 'flow.end') return 'end'
  return (node.data?.['kind'] as NodeKind | undefined) ?? 'message'
}

export function nodeConfig(node: GraphNode): Record<string, any> {
  return { ...(node.data ?? {}), ...(node.config ?? {}) }
}

export function triggerTypeOf(node: GraphNode): TriggerType {
  const type = String(node.type ?? '')
  if (type.startsWith('trigger.')) return type.slice('trigger.'.length) as TriggerType
  const value = String(node.data?.['triggerType'] ?? '')
  if (value) return value as TriggerType
  const title = String(node.data?.['title'] ?? '').toLowerCase()
  if (title.includes('coment')) return 'comment'
  if (title.includes('vind') || title.includes('primeiro')) return 'first_contact'
  return 'dm_keyword'
}

export function messageMode(node: GraphNode): 'dm' | 'private_reply' | 'comment_reply' {
  const type = String(node.type ?? '')
  if (type === 'message.private_reply') return 'private_reply'
  if (type === 'message.comment_reply') return 'comment_reply'
  const value = String(node.data?.['mode'] ?? '')
  if (value === 'private_reply' || value === 'comment_reply') return value
  return 'dm'
}

export function findTrigger(graph: FlowGraph): GraphNode | null {
  return graph.nodes.find((node) => nodeKind(node) === 'trigger') ?? null
}

export function outgoing(edges: GraphEdge[], nodeId: string, handle?: string): GraphEdge[] {
  const list = edges.filter((edge) => edge.source === nodeId)
  if (handle === undefined) return list
  const matched = list.filter((edge) => (edge.sourceHandle ?? 'out') === handle)
  return matched.length ? matched : list
}

export function triggerSummary(graph: FlowGraph): string {
  const trigger = findTrigger(graph)
  if (!trigger) return 'Sem gatilho'
  const config = nodeConfig(trigger)
  const type = triggerTypeOf(trigger)
  const keywords = Array.isArray(config['keywords']) ? (config['keywords'] as string[]) : []
  const quoted = keywords.filter(Boolean).map((word) => `"${word}"`).join(' ou ')
  if (type === 'comment') return quoted ? `Comentário com ${quoted}` : 'Comentário em publicação'
  if (type === 'dm_keyword') return quoted ? `DM com ${quoted}` : 'DM recebida'
  if (type === 'first_contact') return 'Primeiro contato na DM'
  if (type === 'story_reply') return 'Resposta de story'
  if (type === 'postback') return 'Clique em botão'
  return 'Disparo manual'
}

export function extractTrigger(graph: FlowGraph): Record<string, any> {
  const trigger = findTrigger(graph)
  if (!trigger) return { type: 'manual', config: {} }
  const config = nodeConfig(trigger)
  return {
    type: triggerTypeOf(trigger),
    config: {
      keywords: config['keywords'] ?? [],
      match: config['match'] ?? 'contains',
      mediaScope: config['mediaScope'] ?? 'any',
      mediaIds: config['mediaIds'] ?? [],
      includeReplies: Boolean(config['includeReplies']),
      ignoreCase: config['ignoreCase'] !== false,
      ignoreAccents: config['ignoreAccents'] !== false,
    },
  }
}

export function renderTemplate(template: string, variables: Record<string, unknown>): string {
  return String(template ?? '').replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_match, path: string) => {
    const value = path.split('.').reduce<unknown>((current, key) => {
      if (current && typeof current === 'object') return (current as Record<string, unknown>)[key]
      return undefined
    }, variables)
    return value === null || value === undefined ? '' : String(value)
  })
}

export function validateGraph(graph: FlowGraph): { errors: ValidationIssue[]; warnings: ValidationIssue[] } {
  const errors: ValidationIssue[] = []
  const warnings: ValidationIssue[] = []

  if (!graph || !Array.isArray(graph.nodes) || !Array.isArray(graph.edges)) {
    return { errors: [{ message: 'O grafo precisa de nodes e edges.' }], warnings }
  }

  const ids = new Set<string>()
  for (const node of graph.nodes) {
    if (!node.id) errors.push({ message: 'Existe um bloco sem id.' })
    if (ids.has(node.id)) errors.push({ nodeId: node.id, message: 'Id de bloco duplicado.' })
    ids.add(node.id)
  }

  const trigger = findTrigger(graph)
  if (!trigger) errors.push({ message: 'Adicione um gatilho.' })
  if (!graph.nodes.some((node) => nodeKind(node) === 'end')) errors.push({ message: 'Adicione um bloco de fim.' })

  for (const edge of graph.edges) {
    if (!ids.has(edge.source) || !ids.has(edge.target)) {
      errors.push({ message: `Conexão inválida entre ${edge.source} e ${edge.target}.` })
    }
  }

  if (trigger) {
    const type = triggerTypeOf(trigger)
    const config = nodeConfig(trigger)
    const keywords = Array.isArray(config['keywords']) ? (config['keywords'] as string[]).filter(Boolean) : []
    if ((type === 'comment' || type === 'dm_keyword') && keywords.length === 0) {
      errors.push({ nodeId: trigger.id, message: 'Defina pelo menos uma palavra-chave no gatilho.' })
    }
    if (type === 'comment' && config['mediaScope'] === 'specific') {
      const mediaIds = Array.isArray(config['mediaIds']) ? config['mediaIds'] : []
      if (mediaIds.length === 0) errors.push({ nodeId: trigger.id, message: 'Selecione a publicação do gatilho.' })
    }
  }

  for (const node of graph.nodes) {
    const kind = nodeKind(node)
    const config = nodeConfig(node)

    if (kind === 'message') {
      const text = String(config['text'] ?? '')
      const imageUrl = String(config['imageUrl'] ?? '')
      const buttons = Array.isArray(config['buttons']) ? config['buttons'] : []
      const quickReplies = Array.isArray(config['quickReplies']) ? config['quickReplies'] : []
      if (!text.trim() && !imageUrl.trim()) errors.push({ nodeId: node.id, message: 'A mensagem está vazia.' })
      if (Buffer.byteLength(text, 'utf8') > 1000) errors.push({ nodeId: node.id, message: 'A mensagem excede 1000 bytes.' })
      if (imageUrl && !/^https?:\/\//i.test(imageUrl)) {
        errors.push({ nodeId: node.id, message: 'URL de imagem inválida.' })
      }
      if (buttons.length > 3) errors.push({ nodeId: node.id, message: 'Use no máximo 3 botões.' })
      if (quickReplies.length > 13) errors.push({ nodeId: node.id, message: 'Use no máximo 13 respostas rápidas.' })
      for (const button of buttons) {
        if (button?.url && !/^https?:\/\//i.test(String(button.url))) {
          errors.push({ nodeId: node.id, message: `URL inválida no botão "${button?.title ?? ''}".` })
        }
      }
    }

    if (kind === 'delay') {
      const amount = Number(config['amount'] ?? 0)
      if (!Number.isFinite(amount) || amount <= 0) errors.push({ nodeId: node.id, message: 'Defina um tempo de espera maior que zero.' })
      if (amount > 30 && String(config['unit'] ?? 'days') === 'days') {
        errors.push({ nodeId: node.id, message: 'A espera máxima é de 30 dias.' })
      }
    }

    if (kind === 'condition') {
      if (!config['field']) errors.push({ nodeId: node.id, message: 'A condição precisa de um campo.' })
      if (!config['operator']) errors.push({ nodeId: node.id, message: 'A condição precisa de um operador.' })
    }

    if (kind === 'action' && !config['action'] && !node.type?.startsWith('action.')) {
      errors.push({ nodeId: node.id, message: 'Escolha uma ação para o bloco.' })
    }
  }

  // Alcançabilidade a partir do gatilho.
  if (trigger) {
    const reachable = new Set<string>()
    const queue = [trigger.id]
    while (queue.length) {
      const current = queue.shift() as string
      if (reachable.has(current)) continue
      reachable.add(current)
      for (const edge of graph.edges.filter((item) => item.source === current)) queue.push(edge.target)
    }
    for (const node of graph.nodes) {
      if (!reachable.has(node.id) && node.id !== trigger.id) {
        warnings.push({ nodeId: node.id, message: 'Este bloco não está conectado ao gatilho.' })
      }
    }
  }

  return { errors, warnings }
}

export function emptyGraph(): FlowGraph {
  return {
    nodes: [
      {
        id: 'n_trigger',
        type: 'flow',
        position: { x: 40, y: 160 },
        data: {
          kind: 'trigger',
          triggerType: 'dm_keyword',
          keywords: ['link'],
          match: 'contains',
          title: 'DM com palavra-chave',
          subtitle: 'Palavras: link',
        },
      },
      {
        id: 'n_message',
        type: 'flow',
        position: { x: 330, y: 160 },
        data: {
          kind: 'message',
          mode: 'dm',
          text: 'Oi {{first_name}}! Aqui está o link que você pediu:',
          buttons: [{ title: 'Abrir link', url: 'https://exemplo.com' }],
          title: 'Enviar DM',
          subtitle: 'Mensagem com botão e link',
        },
      },
      {
        id: 'n_end',
        type: 'flow',
        position: { x: 620, y: 160 },
        data: { kind: 'end', title: 'Fim do fluxo', subtitle: 'Encerra a execução' },
      },
    ],
    edges: [
      { id: 'e1', source: 'n_trigger', target: 'n_message' },
      { id: 'e2', source: 'n_message', target: 'n_end' },
    ],
  }
}
