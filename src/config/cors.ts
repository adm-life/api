// Origens permitidas para CORS (HTTP + Socket.IO).
//
// - Em desenvolvimento: qualquer origem é aceita — o web pode rodar em
//   qualquer porta e em qualquer endereço (localhost, IP da rede local,
//   outra máquina, etc.). A restrição real de CORS vale em produção.
// - Em produção (ENVIRONMENT=PRODUCTION): allowlist estrita por domínio —
//   `CORS_ORIGINS` (separadas por vírgula) ou o default abaixo.
//
// Apps nativos (RN) não enviam header Origin e não são afetados por CORS;
// requisições sem Origin (curl, webhooks Stripe) são sempre permitidas.

const envOrigins = process.env['CORS_ORIGINS'] || ''

export const ALLOWED_ORIGINS = (
  envOrigins
    ? envOrigins.split(',')
    : [
        // Produção — domínio do web
        'https://ivion.app',
      ]
)
  .map((o) => o.trim())
  .filter(Boolean)

const IS_PRODUCTION = process.env['ENVIRONMENT'] === 'PRODUCTION'

/** Decide se uma Origin pode acessar a API (HTTP e Socket.IO). */
export function isAllowedOrigin(origin: string | undefined): boolean {
  // Dev: libera qualquer origem — o app roda em qualquer porta/endereço.
  if (!IS_PRODUCTION) return true
  // Produção: sem Origin (app nativo/curl/webhook) ou origem na allowlist.
  if (!origin || origin === '*') return true
  return ALLOWED_ORIGINS.includes(origin)
}

/** Callback no formato esperado pelo `cors()` do express e pelo Socket.IO. */
export function corsOriginCallback(
  origin: string | undefined,
  callback: (err: Error | null, allow: boolean) => void,
): void {
  callback(null, isAllowedOrigin(origin))
}
