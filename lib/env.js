// Carrega as variáveis do arquivo .env (veja .env.example)
require('dotenv').config({ quiet: true });

const env = process.env;
const producao = env.NODE_ENV === 'production';

if (producao && (!env.SESSION_SECRET || env.SESSION_SECRET.length < 32)) {
  throw new Error('Defina SESSION_SECRET no .env com pelo menos 32 caracteres.');
}

module.exports = {
  producao,
  porta: Number(env.PORT) || 3000,
  siteUrl: (env.SITE_URL || 'http://localhost:3000').replace(/\/$/, ''),
  sessionSecret: env.SESSION_SECRET || 'apenas-para-desenvolvimento-troque-no-env',
  db: {
    host: env.DB_HOST || 'localhost',
    port: Number(env.DB_PORT) || 3306,
    user: env.DB_USER || 'root',
    password: env.DB_PASSWORD || '',
    database: env.DB_NAME || 'haras',
  },
  smtp: {
    host: env.SMTP_HOST || '',
    port: Number(env.SMTP_PORT) || 587,
    user: env.SMTP_USER || '',
    pass: env.SMTP_PASS || '',
    de: env.SMTP_FROM || env.SMTP_USER || '',
    para: env.NOTIFICAR_EMAIL || '',
  },
};
