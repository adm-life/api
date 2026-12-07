// Configuração isolada do DirectFlow. Não altera as variáveis do produto antigo.
const env = (key: string, fallback = '') => process.env[key] || fallback

export const dfConfig = {
  get appId() {
    return env('META_APP_ID')
  },
  get appSecret() {
    return env('META_APP_SECRET')
  },
  get configId() {
    return env('META_CONFIG_ID')
  },
  get redirectUri() {
    return env('META_REDIRECT_URI', 'http://localhost:3333/api/v1/df/instagram/callback')
  },
  get graphVersion() {
    return env('META_GRAPH_VERSION', 'v27.0')
  },
  get verifyToken() {
    return env('WEBHOOK_VERIFY_TOKEN', 'directflow-dev-verify')
  },
  get appUrl() {
    return env('DF_APP_URL', 'http://localhost:5173')
  },
  get apiUrl() {
    return env('DF_API_URL', 'http://localhost:3333')
  },
  get subscribedFields() {
    return env(
      'META_SUBSCRIBED_FIELDS',
      'comments,messages,messaging_postbacks,messaging_seen,message_reactions,messaging_referral',
    )
  },
  get inlineJobs() {
    return env('DF_INLINE_JOBS', 'true') === 'true'
  },
}
