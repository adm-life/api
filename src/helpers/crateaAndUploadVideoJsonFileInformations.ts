const axios = require('axios')

const mapVideoTimes = require('./getVideoTimeMap.js')

const apiKey = process.env["BUNNY_ACCESSKEY"]
const accountApiKey = process.env["BUNNY_ACCOUNT_API_KEY"]
const storageZone = process.env["BUNNY_ZONE_STORAGE"]
const storageName = process.env["BUNNY_STORAGE_NAME"]
const cdnHost = process.env["BUNNY_CDN_URL"] // ex.: 'testvsl1.b-cdn.net' (Pull Zone)
const baseUrl = `https://${storageZone}.bunnycdn.com/${storageName}`

const ENVIRONMENTO = process.env["MONGO_ENVIRONMENT"] ? process.env["MONGO_ENVIRONMENT"].includes('dev')
  ? 'dev'
  : 'prod' : 'dev'

/**
 * Faz upload direto para Bunny sem criar arquivo físico.
 *
 * Cache-Control: `public, max-age=300` cacheia 5min no edge do Pull Zone +
 * no browser. `stale-while-revalidate=120` permite servir versão stale por
 * +2min enquanto revalida em background. Combinado com `purgeBunnyCdnCache`
 * abaixo, a invalidação após save é instantânea (purge limpa o edge), e
 * leituras subsequentes ficam ~10ms no edge cache até a próxima edição.
 */
const uploadBunnyBuffer = async (content: any, bunnyPath: string) => {
  try {
    await axios.put(bunnyPath, content, {
      headers: {
        AccessKey: apiKey,
        'Content-Type': 'application/javascript',
        'Cache-Control': 'public, max-age=300, stale-while-revalidate=120',
      },
      maxContentLength: Infinity,
    })
    return { success: true, path: bunnyPath }
  } catch (error: any) {
    console.error('❌ Erro ao fazer upload para Bunny:', {
      status: error.response?.status,
      message: error.response?.data || error.message,
      path: bunnyPath,
    })
    throw error
  }
}

/**
 * Limpa o cache do Pull Zone (edge CDN) para uma URL específica. Necessário
 * porque o Cache-Control acima cacheia 5min — sem purge, alterações no admin
 * só apareceriam após o TTL expirar. Com purge, próxima request bate na origem
 * (Storage com o arquivo novo) e re-popula o cache.
 *
 * Fire-and-forget: se o purge falhar (Bunny indisponível, env var faltando),
 * o TTL de 5min ainda invalida eventualmente. Não bloqueia o save.
 */
const purgeBunnyCdnCache = async (publicUrl: string) => {
  if (!accountApiKey) {
    console.warn('[bunny-purge] BUNNY_ACCOUNT_API_KEY não configurada — skip purge.')
    return { skipped: true }
  }
  try {
    await axios.post(
      `https://api.bunny.net/purge?url=${encodeURIComponent(publicUrl)}&async=false`,
      null,
      {
        headers: { AccessKey: accountApiKey },
        timeout: 5000,
      },
    )
    return { success: true }
  } catch (error: any) {
    console.error('[bunny-purge] Falhou:', {
      url: publicUrl,
      status: error.response?.status,
      message: error.response?.data || error.message,
    })
    return { success: false, error: error.message }
  }
}

/**
 * Transforma objeto do vídeo adicionando campos necessários
 */
const transformVideoObject = (videoObj: any) => {
  const maped = mapVideoTimes(videoObj.duration)

  const transformed = { ...videoObj }

  transformed.mapedVideoTimes = maped

  transformed.createdAt = transformed.createdAt?.$date || transformed.createdAt
  transformed.updatedAt = transformed.updatedAt?.$date || transformed.updatedAt

  delete transformed.__v

  transformed.api = ENVIRONMENTO

  const largura = parseInt(transformed.videoWidth) || 0
  const altura = parseInt(transformed.videoHeight) || 0
  transformed.isReels = altura > largura

  // Garantir que campos de headline HTML sempre existam no JSON
  if (transformed.isHTMLSelected === undefined) transformed.isHTMLSelected = false
  if (transformed.headlineHtmlCode === undefined) transformed.headlineHtmlCode = ''

  return transformed
}

/**
 * Cria conteúdo JavaScript para ser usado no player
 */
const createJsContent = (videoObject: any) => {
  return `const objeto = ${JSON.stringify(videoObject, null, 2)};
window.videoFileInformations = objeto;`
}

/**
 * Cria e faz upload do arquivo de informações do vídeo diretamente via buffer
 * @param {Object} VideoObject - Objeto do vídeo do banco de dados
 * @param {Object} options - Opções adicionais (ex: security rules)
 * @returns {Promise<Object>} Resultado do upload
 */
const createVideoJsonFile = async (VideoObject: any, options = null) => {
  try {
    let videoData = transformVideoObject(VideoObject)

    if (options) {
      videoData.options = { ...options as any }
    }

    const jsContent = createJsContent(videoData)

    const bunnyPath = `${baseUrl}/${videoData.id_user}/${videoData.id_video}/videoInformations.js`

    const result = await uploadBunnyBuffer(jsContent, bunnyPath)

    // Invalida cache do edge para a URL pública. O `*` no final é wildcard
    // do Bunny — purga TODAS as variantes de querystring desse arquivo
    // (?VIDEO_ORIGIN=ORIGINAL, =TESTHEADLINE, =CLOAKER, etc.). Sem o wildcard,
    // o Bunny só invalida a URL exata, deixando as outras variantes com cache
    // antigo. Como o player sempre fetcha com `?VIDEO_ORIGIN=...`, era esse
    // o motivo do "save não atualiza" depois das mudanças.
    if (cdnHost) {
      const publicUrl = `https://${cdnHost}/${videoData.id_user}/${videoData.id_video}/videoInformations.js*`
      purgeBunnyCdnCache(publicUrl).catch(() => { })
    }

    return {
      success: true,
      videoId: videoData.id_video,
      uploadPath: result.path,
    }
  } catch (error: any) {
    console.error('❌ Erro ao criar arquivo JSON do vídeo:', {
      videoId: VideoObject.id_video,
      error: error.message,
    })

    return {
      success: false,
      videoId: VideoObject.id_video,
      error: error.message,
    }
  }
}

export default createVideoJsonFile
