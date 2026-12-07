// Normaliza o código de estado/província para o sufixo usado pelo app.
// A API (ipgeolocation.io) devolve ISO 3166-2 ("BR-SP", "US-CA"); o app e o
// protótipo usam só o sufixo ("SP", "CA").
function normalizeStateCode(stateCode: string) {
  if (!stateCode) return ''
  const parts = String(stateCode).split('-')
  return parts.length > 1 ? parts[parts.length - 1] : String(stateCode)
}

// Consulta a API externa de geolocalização por IP. Com includeSecurity=true
// pede também o bloco de segurança (proxy/VPN/TOR) — disponível apenas nas
// chaves pagas; a chave free responde uma mensagem de erro SEM os dados de geo,
// por isso só ative include=security em ambiente com plano pago.
async function getGeolocationFromExternalProvider(
  clientIpAddress: string,
  { includeSecurity = false } = {},
) {
const API_PROVIDER = process.env['API_GEOLOCATION_PROVIDER']
const API_KEY = process.env['API_GEOLOCATION_KEY']

  try {
    const params = new URLSearchParams({ apiKey: API_KEY || '', ip: clientIpAddress })
    if (includeSecurity) params.set('include', 'security')

    const response = await fetch(`${API_PROVIDER}?${params.toString()}`)
    if (!response.ok) return null

    const data = await response.json() as Record<string, any>
    // Sem país => chave sem permissão / IP inválido. Trata como "sem geo".
    if (!data || !data['country_code2']) return null

    return {
      ipAddress: clientIpAddress,
      country: data['country_code2'] || '',
      region: data['continent_code'] || '', // continente (NA, SA, EU...)
      state: normalizeStateCode(data['state_code']),
      city: data['city'] || '',
      // { is_proxy, is_vpn, is_tor, is_cloud_provider, threat_score, ... } ou null
      security: data['security'] || null,
    }
  } catch (error) {
    console.error('Error ao obter informações de geolocalização', error)
    return null
  }
}

module.exports = { getGeolocationFromExternalProvider, normalizeStateCode }
