import { dfConfig } from './config.ts'

export class MetaApiError extends Error {
  status: number
  code: number | null
  subcode: number | null
  fbtraceId: string | null

  constructor(message: string, status = 502, code: number | null = null, subcode: number | null = null, fbtraceId: string | null = null) {
    super(message)
    this.name = 'MetaApiError'
    this.status = status
    this.code = code
    this.subcode = subcode
    this.fbtraceId = fbtraceId
  }
}

type GraphOptions = {
  method?: 'GET' | 'POST' | 'DELETE'
  token?: string
  query?: Record<string, string | number | undefined>
  body?: unknown
}

async function graph<T>(path: string, options: GraphOptions = {}): Promise<T> {
  const url = new URL(`https://graph.facebook.com/${dfConfig.graphVersion}/${path.replace(/^\//, '')}`)
  for (const [name, value] of Object.entries(options.query ?? {})) {
    if (value !== undefined) url.searchParams.set(name, String(value))
  }

  const response = await fetch(url, {
    method: options.method ?? 'GET',
    headers: {
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(options.body ? { body: JSON.stringify(options.body) } : {}),
  })

  const payload = (await response.json().catch(() => null)) as
    | (T & { error?: { message?: string; code?: number; error_subcode?: number; fbtrace_id?: string } })
    | null

  if (!response.ok || payload?.error) {
    const error = payload?.error
    throw new MetaApiError(
      error?.message ?? `Meta API respondeu ${response.status}`,
      response.status,
      error?.code ?? null,
      error?.error_subcode ?? null,
      error?.fbtrace_id ?? null,
    )
  }

  return payload as T
}

export type MetaTokenResponse = { access_token: string; token_type?: string; expires_in?: number }
export type MetaAssignedAccount = { id: string; username: string }

export const meta = {
  exchangeCode(code: string) {
    return graph<MetaTokenResponse>('oauth/access_token', {
      query: {
        client_id: dfConfig.appId,
        client_secret: dfConfig.appSecret,
        code,
      },
    })
  },

  clientBusinessId(token: string) {
    return graph<{ client_business_id?: string; id: string }>('me', {
      token,
      query: { fields: 'client_business_id' },
    })
  },

  assignedAccounts(token: string) {
    return graph<{ data: MetaAssignedAccount[] }>('me/assigned_instagram_accounts', {
      token,
      query: { fields: 'id,username' },
    })
  },

  subscribeAccount(igAccountId: string, token: string, fields = dfConfig.subscribedFields) {
    return graph<{ success: boolean }>(`${igAccountId}/subscribed_apps`, {
      method: 'POST',
      token,
      query: { subscribed_fields: fields },
    })
  },

  profile(igsid: string, token: string) {
    return graph<{
      name?: string
      username?: string
      profile_pic?: string
      follower_count?: number
      is_user_follow_business?: boolean
      is_business_follow_user?: boolean
      is_verified_user?: boolean
    }>(igsid, {
      token,
      query: {
        fields: 'name,username,profile_pic,follower_count,is_user_follow_business,is_business_follow_user,is_verified_user',
      },
    })
  },

  sendText(igAccountId: string, token: string, igsid: string, text: string) {
    return graph<{ recipient_id: string; message_id: string }>(`${igAccountId}/messages`, {
      method: 'POST',
      token,
      body: { recipient: { id: igsid }, message: { text } },
    })
  },

  sendMessage(
    igAccountId: string,
    token: string,
    recipient: { id?: string; comment_id?: string },
    message: Record<string, unknown>,
  ) {
    return graph<{ recipient_id: string; message_id: string }>(`${igAccountId}/messages`, {
      method: 'POST',
      token,
      body: { recipient, message },
    })
  },

  sendPrivateReply(igAccountId: string, token: string, commentId: string, text: string) {
    return graph<{ recipient_id: string; message_id: string }>(`${igAccountId}/messages`, {
      method: 'POST',
      token,
      body: { recipient: { comment_id: commentId }, message: { text } },
    })
  },

  commentReply(commentId: string, token: string, text: string) {
    return graph<{ id: string }>(`${commentId}/replies`, {
      method: 'POST',
      token,
      body: { message: text },
    })
  },
}
