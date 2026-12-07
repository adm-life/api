const VideoMongoRepository = require("../modules/Video/service/VideoServiceMongo.js")
import createVideoJsonFile from "./crateaAndUploadVideoJsonFileInformations.js"
const PARALLEL_LIMIT = 10
/**
 * Atualiza arquivo JS de um único vídeo com suas regras de acesso
 */
const updateSingleVideo = async (videoId: string) => {
  try {
    const [video] = await Promise.all([
      VideoMongoRepository.findOneByVideoIdMongoNoDataValues(videoId),
    ])
    return {
      video,
    }
  } catch (error: any) {
    console.error(`❌ Erro ao atualizar vídeo ${videoId}:`, error.message)
    return { videoId, success: false, error: error.message }
  }
}

/**
 * Atualiza arquivos JS de todos os vídeos do usuário em paralelo (batches)
 */
const updateAllUserVideos = async (userId: string) => {
  const allUserVideos = await VideoMongoRepository.getAllVideosByUserId(userId)
  console.log(`📊 Atualizando ${allUserVideos.length} vídeos do usuário ${userId}...`)
  // Busca domainRules e todas as videoRules em apenas 2 queries no banco
  const results = []
  for (let i = 0; i < allUserVideos.length; i += PARALLEL_LIMIT) {
    const batch = allUserVideos.slice(i, i + PARALLEL_LIMIT)
    const batchPromises = batch.map(async (video: any) => {
      try {
        const result = await createVideoJsonFile(video)
        return { videoId: video.id_video, success: result.success }
      } catch (error: any) {
        console.error(`❌ Erro ao processar vídeo ${video.id_video}:`, error.message)
        return { videoId: video.id_video, success: false, error: error.message }
      }
    })

    const batchResults = await Promise.all(batchPromises)
    results.push(...batchResults)

    console.log(`✅ Batch ${Math.floor(i / PARALLEL_LIMIT) + 1}/${Math.ceil(allUserVideos.length / PARALLEL_LIMIT)} concluído`)
  }

  const successCount = results.filter(r => r.success).length
  const errorCount = results.filter(r => !r.success).length

  console.log(`✅ Atualização concluída: ${successCount} sucessos, ${errorCount} erros`)

  return { total: results.length, success: successCount, errors: errorCount, results }
}

/**
 * Função principal - atualiza arquivo JS do vídeo com regras de acesso
 * @param {string} userId
 * @param {string} videoId - null quando isDomain=true
 * @param {boolean} isDomain - true para atualizar todos os vídeos do usuário
 */
const updateVideoJsFileRules = async (videoId: string) => {
  try {
    if (videoId) {
      return await updateSingleVideo(videoId)
    }
    return await updateAllUserVideos(videoId)
  } catch (error: any) {
    console.error('❌ Erro em updateVideoJsFileRules:', error.message)
    throw error
  }
}

export default updateVideoJsFileRules
