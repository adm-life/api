import type { Request, Response, NextFunction } from 'express'
import { fork } from 'child_process'
import fs from 'fs-extra'

function compressedVideo(req: Request & {
  files: {
    video: {
      tempFilePath: string,
      name: string,
    }
  }
}, res: Response, next: NextFunction) {
  const video = req?.files?.video
  const tempFilePath = video.tempFilePath
  if (video && tempFilePath) {
    const child = fork('./helpers/compress-video.js')
    child.send({ tempFilePath, name: video.name })
    child.on('message', async (message) => {
      const { statusCode }: any = message
      fs.unlinkSync(tempFilePath)
      try {
        if (statusCode === 200) {
          console.log('Vídeo comprimido com sucesso')
          return next()
        }
      } catch (error) {
        console.error('Erro durante o processamento:', error)
        return res
          .status(400)
          .json({ success: false, message: 'Houve um erro na compressão' })
      }
    })
  }
}

module.exports = compressedVideo
