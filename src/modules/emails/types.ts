export interface ISendEmailOptions {
  to: string
  subject: string
  html: string
  from?: string | undefined
}

export interface ISendTemplatedEmailOptions {
  to: string
  templateKey: string
  variables: Record<string, string | number | boolean | undefined>
  from?: string | undefined
}

export interface IEmailCatalogEntry {
  subject: string
  vars: string[]
}

export interface IEmailSendResult {
  success: boolean
  message: string
  templateKey?: string
  to?: string
}
