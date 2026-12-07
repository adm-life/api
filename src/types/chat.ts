export interface IChatUser {
  name: string
  lastName: string
  occupation: string | null
  avatar: string | null
  fullName: string
  displayName: string
}

export interface IChatMessage {
  messageId: string
  userId: string
  user: IChatUser
  text: string
  createdAt: Date
}

export interface IChatMessageCreate {
  userId: string
  text: string
}

export interface IChatOnlineUser {
  socketId: string
  userId: string
  user: IChatUser
}

export interface IChatSendEvent {
  text: string
}

export interface IChatMessageEvent {
  messageId: string
  userId: string
  user: IChatUser
  text: string
  createdAt: string
}

export interface IChatUsersEvent {
  socketId: string
  userId: string
  user: IChatUser
}

export interface IChatDeleteEvent {
  messageId: string
}

export interface IChatMessageDeletedEvent {
  messageId: string
  userId: string
}
