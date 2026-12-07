export type MatchMode = 'exact' | 'contains' | 'starts_with' | 'regex' | 'any'

export type TriggerEvent = {
  type: 'comment' | 'message' | 'story_reply' | 'postback' | 'manual'
  text?: string | undefined
  mediaId?: string | undefined
  commentId?: string | undefined
  parentId?: string | undefined
  postbackPayload?: string | undefined
  timestamp: Date
  isFirstContact?: boolean | undefined
}

export type FlowTrigger = {
  type: string
  config?: {
    keywords?: string[]
    match?: MatchMode
    mediaScope?: 'any' | 'specific'
    mediaIds?: string[]
    includeReplies?: boolean
    ignoreCase?: boolean
    ignoreAccents?: boolean
    payloads?: string[]
  }
}

export function normalizeText(
  input: string,
  options: { ignoreCase?: boolean; ignoreAccents?: boolean } = {},
): string {
  let value = String(input ?? '')
  if (options.ignoreAccents !== false) value = value.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  if (options.ignoreCase !== false) value = value.toLowerCase()
  return value
    .replace(/[^a-z0-9\s]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function matchKeyword(
  text: string,
  keyword: string,
  mode: MatchMode = 'contains',
  options: { ignoreCase?: boolean; ignoreAccents?: boolean } = {},
): boolean {
  if (mode === 'any') return true
  if (!keyword.trim()) return false

  const normalizedText = normalizeText(text, options)
  const normalizedKeyword = normalizeText(keyword, options)

  if (mode === 'exact') return normalizedText === normalizedKeyword
  if (mode === 'starts_with') return normalizedText.startsWith(normalizedKeyword)
  if (mode === 'contains') {
    const pattern = new RegExp(`(^|\\s)${escapeRegex(normalizedKeyword)}(\\s|$)`)
    return pattern.test(normalizedText)
  }
  if (mode === 'regex') {
    try {
      return new RegExp(keyword, options.ignoreCase === false ? '' : 'i').test(text)
    } catch {
      return false
    }
  }
  return false
}

function matchesKeywords(text: string, trigger: FlowTrigger): boolean {
  const config = trigger.config ?? {}
  const keywords = (config.keywords ?? []).filter((word) => String(word).trim())
  const mode = config.match ?? 'contains'
  if (mode === 'any') return true
  if (keywords.length === 0) return false
  return keywords.some((keyword) =>
    matchKeyword(text, keyword, mode, {
      ignoreCase: config.ignoreCase !== false,
      ignoreAccents: config.ignoreAccents !== false,
    }),
  )
}

export function matchesTrigger(trigger: FlowTrigger, event: TriggerEvent): boolean {
  const config = trigger.config ?? {}
  const text = event.text ?? ''

  if (trigger.type === 'first_contact') return Boolean(event.isFirstContact)
  if (trigger.type === 'postback') {
    return event.type === 'postback' && (config.payloads?.length ?? 0) > 0
      ? Boolean(config.payloads?.includes(event.postbackPayload ?? ''))
      : event.type === 'postback'
  }
  if (trigger.type === 'story_reply') {
    return event.type === 'story_reply' && matchesKeywords(text, trigger)
  }

  if (trigger.type === 'comment') {
    if (event.type !== 'comment') return false
    if (config.includeReplies === false && event.parentId) return false
    if (config.mediaScope === 'specific') {
      const mediaIds = config.mediaIds ?? []
      if (mediaIds.length > 0 && event.mediaId && !mediaIds.includes(event.mediaId)) return false
    }
    return matchesKeywords(text, trigger)
  }

  if (trigger.type === 'dm_keyword') {
    if (event.type !== 'message' && event.type !== 'story_reply') return false
    return matchesKeywords(text, trigger)
  }

  return false
}

export function triggerSpecificity(trigger: FlowTrigger, event: TriggerEvent): number {
  const config = trigger.config ?? {}
  let score = 0
  if (config.mediaScope === 'specific') score += 3
  if (config.match === 'exact') score += 3
  if (config.match === 'starts_with') score += 2
  if (config.match === 'contains') score += 1
  if (event.parentId && config.includeReplies) score += 1
  return score
}

export function isSameTriggerFamily(flowType: string, event: TriggerEvent): boolean {
  if (flowType === 'first_contact') return Boolean(event.isFirstContact)
  if (flowType === 'comment') return event.type === 'comment'
  if (flowType === 'dm_keyword') return event.type === 'message' || event.type === 'story_reply'
  if (flowType === 'story_reply') return event.type === 'story_reply'
  if (flowType === 'postback') return event.type === 'postback'
  return false
}
