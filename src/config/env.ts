import dotenv from 'dotenv';
dotenv.config(); // Carrega o .env UMA única vez

export const env = {
  PORT: Number(process.env['PORT']) || 2222,
  ENVIRONMENT: process.env['ENVIRONMENT'] || 'DEVELOP',
  JWT_KEY: process.env['JWT_KEY'] || '',

  GROQ_API_KEY: process.env['GROQ_API_KEY'] || '',
  OPENAI_API_KEY: process.env['OPENAI_API_KEY'] || '',
  OPENROUTER_API_KEY: process.env['OPENROUTER_API_KEY'] || '',
  TTS_PROVIDER: process.env['TTS_PROVIDER'] || '',

  BUNNY_ACCESSKEY: process.env['BUNNY_ACCESSKEY'] || '',
  BUNNY_ZONE_STORAGE: process.env['BUNNY_ZONE_STORAGE'] || '',
  BUNNY_STORAGE_NAME: process.env['BUNNY_STORAGE_NAME'] || '',
  BUNNY_ENV: process.env['BUNNY_ENV'] || '',

  STRIPE_WEBHOOK_SECRET: process.env['STRIPE_WEBHOOK_SECRET'] || '',
  SK_STRIPE: process.env['SK_STRIPE'] || '',
  PK_STRIPE: process.env['PK_STRIPE'] || '',

  API_GEOLOCATION_PROVIDER: process.env['API_GEOLOCATION_PROVIDER'] || '',
  API_GEOLOCATION_KEY: process.env['API_GEOLOCATION_KEY'] || '',

  SMTP_HOST: process.env['SMTP_HOST'] || '',
  SMTP_PORT: process.env['SMTP_PORT'] || '',
  SMTP_USERNAME: process.env['SMTP_USERNAME'] || '',
  SMTP_PASSWORD: process.env['SMTP_PASSWORD'] || '',

  // Provedor de envio de email: 'resend' (API HTTPS) | 'smtp' (nodemailer).
  // Vazio = automático (resend se RESEND_API_KEY existir, senão smtp).
  EMAIL_PROVIDER: process.env['EMAIL_PROVIDER'] || '',
  RESEND_API_KEY: process.env['RESEND_API_KEY'] || '',

  MONGO_URL: process.env['MONGO_URL'] || '',
  MONGO_PASSWORD: process.env['MONGO_PASSWORD'] || '',
  MONGO_ENVIRONMENT: process.env['MONGO_ENVIRONMENT'] || '',
  MONGO_USER: process.env['MONGO_USER'] || '',

  // Link padrão do teste fechado no Google Play (email de convite do beta).
  // Pode ser sobrescrito por request no PATCH /lids/:lidId/status.
  BETA_INVITE_LINK: process.env['BETA_INVITE_LINK'] || '',
};
