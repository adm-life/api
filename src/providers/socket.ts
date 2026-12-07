import { Server as HttpServer } from 'http'
import { Server, Socket } from 'socket.io'
import jwt from 'jsonwebtoken'
import ChatService from '../modules/chat/chatService.ts'
import type { IChatUser, IChatOnlineUser } from '../types/chat.ts'
import { env } from '../config/env.ts'
import { corsOriginCallback } from '../config/cors.ts'

const JWT_SECRET = env.JWT_KEY || 'segredo'
if (env.ENVIRONMENT === 'PRODUCTION' && !env.JWT_KEY) {
  throw new Error('JWT_KEY is required when ENVIRONMENT=PRODUCTION')
}

interface ServerToClientEvents {
  'chat:message': (data: { messageId: string; userId: string; user: IChatUser; text: string; createdAt: string }) => void
  'chat:users': (users: IChatOnlineUser[]) => void
  'chat:error': (data: { message: string }) => void
  'chat:message:deleted': (data: { messageId: string; userId: string }) => void
}

interface ClientToServerEvents {
  'chat:send': (data: { text: string }) => void
  'chat:delete': (data: { messageId: string }) => void
}

interface SocketData {
  userId: string
  user: IChatUser | null
}

export default class SocketServer {
  private io: Server<ClientToServerEvents, ServerToClientEvents, {}, SocketData>
  private onlineUsers = new Map<string, IChatOnlineUser>()

  constructor(server: HttpServer) {
    this.io = new Server(server, {
      cors: {
        origin: corsOriginCallback,
        methods: ['GET', 'POST'],
        allowedHeaders: ['Content-Type', 'Authorization'],
        credentials: true,
      },
      transports: ['websocket', 'polling'],
      allowUpgrades: true,
      pingTimeout: 60000,
      pingInterval: 25000,
    })

    this.io.use(async (socket, next) => {
      try {
        // Token APENAS via handshake.auth — nunca por query string, que vaza
        // para logs de acesso/proxy. Os clientes já enviam { auth: { token } }.
        const token = socket.handshake.auth?.['token']
        if (!token) {
          return next(new Error('Authentication required'))
        }

        const decoded = jwt.verify(token as string, JWT_SECRET) as { sub: string }
        socket.data.userId = decoded.sub
        socket.data.user = await ChatService.getChatUser(decoded.sub)

        if (!socket.data.user) {
          return next(new Error('User not found'))
        }

        next()
      } catch (err) {
        next(new Error('Invalid token'))
      }
    })

    this.inicializarEventos()
    console.log('🟢 Socket online (Chat enabled)')
  }

  private inicializarEventos(): void {
    this.io.on('connection', (socket: Socket<ClientToServerEvents, ServerToClientEvents, {}, SocketData>) => {
      const userId = socket.data.userId
      const user = socket.data.user
      const ip = socket.handshake.address
      const transport = socket.conn.transport.name

      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━')
      console.log(`[Socket] 🔌 Cliente CONECTADO`)
      console.log(`  ├─ Socket ID:  ${socket.id}`)
      console.log(`  ├─ User ID:    ${userId}`)
      console.log(`  ├─ Nome:       ${user?.displayName || 'N/A'}`)
      console.log(`  ├─ Email:      ${user?.name} ${user?.lastName}`)
      console.log(`  ├─ Ocupação:   ${user?.occupation || 'N/A'}`)
      console.log(`  ├─ IP:         ${ip}`)
      console.log(`  ├─ Transport:  ${transport}`)
      console.log(`  ├─ Online:     ${this.onlineUsers.size + 1} usuário(s)`)
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━')

      // Adicionar usuário à lista de online
      this.onlineUsers.set(socket.id, {
        socketId: socket.id,
        userId,
        user: user!,
      })

      // Broadcast lista de usuários online
      this.io.emit('chat:users', Array.from(this.onlineUsers.values()))

      // Enviar mensagem
      socket.on('chat:send', async (data) => {
        try {
          if (!data.text || data.text.trim().length === 0) {
            socket.emit('chat:error', { message: 'Message text is required' })
            return
          }

          const text = data.text.trim()
          if (text.length > 2000) {
            socket.emit('chat:error', { message: 'Message too long (max 2000 chars)' })
            return
          }

          // Criar mensagem (salva no banco + formata dados do usuário)
          const message = await ChatService.createMessage({
            userId,
            text,
          })

          if (!message) {
            socket.emit('chat:error', { message: 'Failed to create message' })
            return
          }

          // Broadcast para TODOS os conectados (incluindo quem enviou)
          this.io.emit('chat:message', {
            messageId: message.messageId,
            userId: message.userId,
            user: message.user,
            text: message.text,
            createdAt: message.createdAt.toISOString(),
          })

          console.log(`[Chat] 💬 ${user?.displayName}: ${text}`)
        } catch (error) {
          console.error('[Socket] ❌ Error handling chat:send:', error)
          socket.emit('chat:error', { message: 'Internal server error' })
        }
      })

      // Deletar mensagem
      socket.on('chat:delete', async (data) => {
        try {
          if (!data.messageId) {
            socket.emit('chat:error', { message: 'Message ID is required' })
            return
          }

          const deleted = await ChatService.deleteMessage(data.messageId, userId)

          if (!deleted) {
            socket.emit('chat:error', { message: 'Failed to delete message or message not found' })
            return
          }

          // Broadcast para TODOS os conectados
          this.io.emit('chat:message:deleted', {
            messageId: data.messageId,
            userId,
          })

          console.log(`[Chat] 🗑️ ${user?.displayName} deletou uma mensagem`)
        } catch (error) {
          console.error('[Socket] ❌ Error handling chat:delete:', error)
          socket.emit('chat:error', { message: 'Internal server error' })
        }
      })

      // Desconexão
      socket.on('disconnect', () => {
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━')
        console.log(`[Socket] 🔌 Cliente DESCONECTADO`)
        console.log(`  ├─ Socket ID:  ${socket.id}`)
        console.log(`  ├─ User ID:    ${userId}`)
        console.log(`  ├─ Nome:       ${user?.displayName || 'N/A'}`)
        console.log(`  ├─ Online:     ${this.onlineUsers.size - 1} usuário(s)`)
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━')

        // Remover usuário da lista de online
        this.onlineUsers.delete(socket.id)

        // Broadcast lista atualizada
        this.io.emit('chat:users', Array.from(this.onlineUsers.values()))
      })
    })
  }

  public emitirEventoGlobal<K extends keyof ServerToClientEvents>(
    evento: K,
    ...args: Parameters<ServerToClientEvents[K]>
  ): void {
    this.io.emit(evento, ...args)
  }
}
