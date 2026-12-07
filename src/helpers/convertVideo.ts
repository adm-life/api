import ffmpeg from 'fluent-ffmpeg'
import validateUploadFileName from './validateUploadFileName.ts'

process.on('message', async (payload) => {
  const { tempFilePath, name, tempPath }: {
    tempFilePath: string, name: string, tempPath: string
  } = payload as {} as any
  let executed = 0
  const endProcess = (endPayload: any) => {
    const { statusCode, text } = endPayload
    if (!process.send) return
    process.send({ statusCode, text })
    if (statusCode == 500) {
      process.exit()
    }
    if (executed > 1) {
      process.exit()
    }
  }
  let threads = 1
  // if (videoSize > 512000) {
  //   threads = 2
  // }
  ffmpeg(tempFilePath)
    .outputOptions([
      '-c:v',
      'libx264', // Codec de vídeo
      '-bsf:v',
      'h264_mp4toannexb', // Conversão necessária para HLS
      '-hls_time',
      '1', // Segmentos de 2 segundos para reduzir a quantidade de arquivos
      '-preset',
      'fast', // Mais rápido que "medium" com boa compressão
      '-hls_list_size',
      '0', // Garante lista completa para VOD
      '-b:v',
      '600k', // Taxa de bits de vídeo (ajusta o tamanho do segmento)
      '-maxrate',
      '700k', // Taxa de bits máxima para evitar picos altos
      '-bufsize',
      '1400k', // Buffer de controle (2x o valor de `-maxrate`)
      '-b:a',
      '64k', // Taxa de bits de áudio reduzida para economizar espaço
      '-crf',
      '30', // Reduz qualidade para gerar arquivos menores
      '-hls_playlist_type',
      'vod', // Tipo de lista de reprodução
      '-threads',
      `${threads}`, // Usar duas threads para melhor desempenho no t3.medium
      '-r',
      '30', // Taxa de quadros de vídeo
    ])
    .save(`${tempPath}/segment.m3u8`)
    .on('end', () => {
      endProcess({ statusCode: 200, text: 'Success' })
      executed += 1
    })
    .on('error', (err) => {
      console.log('\n\nErro ao encodar video:::', err.message)
      endProcess({ statusCode: 500, text: err.message })
    })

  //screem
  ffmpeg(tempFilePath)
    .on('filenames', function (filenames) {
      console.log('Serão geradas ' + filenames.length + ' imagens')
      endProcess({ statusCode: 200, text: 'Success' })
    })
    .on('end', function () {
      console.log('Extração de frame concluída')
    })
    .on('error', function (err) {
      console.error('Erro durante a extração de frame: ' + err.message)
      endProcess({ statusCode: 500, text: err.message })
      executed += 1
    })
    .screenshots({
      count: 1, // Número de imagens a serem geradas
      folder: `${tempPath}`,
      filename: `${validateUploadFileName(name).replace('.mp4', '')}.jpg`, // Nome do arquivo de saída
      timemarks: ['1'], // Frame a ser capturado em segundos, neste caso, o frame 1
    })
})
