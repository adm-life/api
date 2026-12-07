import ffmpeg from 'fluent-ffmpeg'
import validateUploadFileName from './validateUploadFileName.ts'
import fs from 'fs'
process.on('message', async (payload) => {
  const { tempFilePath, name }: { tempFilePath: string, name: string } = payload as any
  const nameVideoReplaced = validateUploadFileName(name).replace('.mp4', '')
  const endProcess = (endPayload: any) => {
    const { statusCode, text } = endPayload
    if (!process.send) return
    process.send({ statusCode, text })
    process.exit()
  }
  ffmpeg(tempFilePath)
    .fps(30)
    .addOptions(['-crf 36', '-preset superfast', '-threads 1'])
    .on('start', (_command: any) => {
      fs.mkdirSync(`./temp/${nameVideoReplaced}`)
    })
    .save(
      `./temp/${validateUploadFileName(name).replace(
        '.mp4',
        '',
      )}/compressed-${validateUploadFileName(name)}`,
    )
    .on('end', () => {
      endProcess({ statusCode: 200, text: 'Success' })
    })
    .on('error', (err) => {
      endProcess({ statusCode: 500, text: err.message })
    })
})
