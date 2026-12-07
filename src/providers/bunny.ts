import axios from 'axios';
import https from 'https';
import { Readable } from 'stream';
import type { UploadedFile } from 'express-fileupload';

import validateUploadFileName from "../helpers/validateUploadFileName.ts"
import { replaceFileNameInUrl } from "../helpers/replaceFileNameInUrl.ts"

const httpsAgent = new https.Agent({
  keepAlive: true,
  keepAliveMsecs: 30000,
  maxSockets: 1,
  maxFreeSockets: 1,
  timeout: 3600000,
  freeSocketTimeout: 30000,
} as any)

export default class Bunny {
  static apiKey = process.env['BUNNY_ACCESSKEY']
  static storageZone = process.env['BUNNY_ZONE_STORAGE']
  static storageName = process.env['BUNNY_STORAGE_NAME']
  static storageEnv = process.env['BUNNY_ENV']
  static bunnyCdnUrl = process.env['BUNNY_CDN_URL']
  static baseUrl = `https://${this.storageZone}.bunnycdn.com/${this.storageName}/${this.storageEnv}`

  private static async uploadBuffer(buffer: Buffer, uploadUrl: string, fileName: string) {
    const newFileName = validateUploadFileName(fileName)
    console.log({ newFileName })
    return new Promise((resolve, reject) => {
      const url = new URL(uploadUrl)
      url.href = replaceFileNameInUrl(url.href, newFileName)
      const fileSize = buffer.length
      const options = {
        hostname: url.hostname,
        port: 443,
        path: url.pathname,
        method: 'PUT',
        headers: {
          'AccessKey': this.apiKey,
          'Content-Type': 'application/octet-stream',
          'Content-Length': fileSize,
        },
        agent: httpsAgent,
      }

      let uploadedBytes = 0
      let lastProgressPercent = 0

      const req = https.request(options, (res) => {
        let responseData = ''

        res.on('data', (chunk) => {
          responseData += chunk
        })

        res.on('end', () => {
          if (!res.statusCode) return
          if (res.statusCode >= 200 && res.statusCode < 300) {
            console.log(`✅ Upload to Bunny (${newFileName}) completed`)
            resolve({ statusCode: res.statusCode, data: responseData })
          } else {
            reject(new Error(`Upload failed with status ${res.statusCode}: ${responseData}`))
          }
        })
      })

      req.on('error', (error) => {
        reject(error)
      })

      req.on('socket', (socket) => {
        socket.on('error', (error) => {
          reject(error)
        })
      })

      const stream = Readable.from(buffer)

      stream.on('data', (chunk) => {
        uploadedBytes += chunk.length
        const percentCompleted = Math.round((uploadedBytes * 100) / fileSize)

        if (percentCompleted >= lastProgressPercent + 5 || percentCompleted === 100) {
          const mbUploaded = (uploadedBytes / (1024 * 1024)).toFixed(2)
          const mbTotal = (fileSize / (1024 * 1024)).toFixed(2)
          console.log(`📤 Upload to Bunny (${newFileName}): ${percentCompleted}% (${mbUploaded}MB / ${mbTotal}MB)`)
          lastProgressPercent = percentCompleted
        }
      })

      stream.on('error', (error) => {
        req.destroy()
        reject(error)
      })

      stream.pipe(req)
    })
  }

  static async uploadFile(file: UploadedFile, fileDestiny: string, customFileName?: string) {
    try {
      const newFileName = customFileName || validateUploadFileName(file.name)
      const url = `${this.baseUrl}/${fileDestiny}/${newFileName}`
      const fileSizeMB = (file.size / (1024 * 1024)).toFixed(2)
      console.log(`📁 File size: ${fileSizeMB}MB (${newFileName})`)
      await this.uploadBuffer(file.data, url, newFileName)
      const fileCdnUrl = `https://${this.bunnyCdnUrl}/${this.storageEnv}/${fileDestiny}/${newFileName}`;
      return fileCdnUrl
    } catch (error: any) {
      console.log('Error uploading file to Bunny:', error.message)
      throw error
    }
  }

  static async deleteFile(fileUrl: string) {
    try {
      const urlParts = fileUrl?.split('/')
      if (!urlParts || urlParts.length < 3) return
      const relativePath = urlParts.slice(-3).join('/')
      const url = `${this.baseUrl}/${relativePath}`
      const response = await axios.delete(url, {
        headers: {
          AccessKey: this.apiKey,
        },
      })
      return response.data
    } catch (error: any) {
      if (error?.response?.status === 404) {
        return
      }
      console.log('[Bunny.deleteFile] Erro ao deletar arquivo:', error.message || error)
    }
  }
}
