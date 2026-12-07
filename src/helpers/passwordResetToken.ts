import crypto from 'crypto'

// Alfabeto sem caracteres ambíguos (I/O/0/1) para leitura humana do código
const TOKEN_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export const PASSWORD_RESET_TOKEN_LENGTH = 6
export const PASSWORD_RESET_TOKEN_TTL_MINUTES = 30

export const generatePasswordResetToken = (): string => {
  const bytes = crypto.randomBytes(PASSWORD_RESET_TOKEN_LENGTH)
  return Array.from(bytes)
    .map((b) => TOKEN_ALPHABET[b % TOKEN_ALPHABET.length])
    .join('')
}

export const normalizePasswordResetToken = (token: string): string =>
  token.trim().toUpperCase()

export const isValidPasswordResetTokenFormat = (token: string): boolean =>
  new RegExp(`^[${TOKEN_ALPHABET}]{${PASSWORD_RESET_TOKEN_LENGTH}}$`).test(normalizePasswordResetToken(token))
