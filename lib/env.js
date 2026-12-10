// Carrega as variáveis do arquivo .env (veja .env.example)
require('dotenv').config({ quiet: true });

const env = process.env;
const noRailway = Boolean(env.RAILWAY_ENVIRONMENT || env.RAILWAY_PROJECT_ID);
const producao = env.NODE_ENV === 'production' || noRailway;

if (producao && (!env.SESSION_SECRET || env.SESSION_SECRET.length < 32)) {
  throw new Error('Defina a variável SESSION_SECRET com pelo menos 32 caracteres (qualquer texto longo e aleatório).');
}

// Banco: aceita uma URL única (MYSQL_URL / DATABASE_URL, como o Railway fornece)
// ou as variáveis separadas DB_* (ou MYSQL* do Railway).
function configBanco() {
  const url = env.MYSQL_URL || env.DATABASE_URL;
  if (url) {
    const u = new URL(url);
    return {
      host: u.hostname,
      port: Number(u.port) || 3306,
      user: decodeURIComponent(u.username),
      password: decodeURIComponent(u.password),
      database: decodeURIComponent(u.pathname.replace(/^\//, '')) || 'haras',
    };
  }
  return {
    host: env.DB_HOST || env.MYSQLHOST || 'localhost',
    port: Number(env.DB_PORT || env.MYSQLPORT) || 3306,
    user: env.DB_USER || env.MYSQLUSER || 'root',
    password: env.DB_PASSWORD || env.MYSQLPASSWORD || '',
    database: env.DB_NAME || env.MYSQLDATABASE || 'haras',
  };
}

// Endereço público: SITE_URL ou o domínio gerado pelo Railway
const siteUrl = env.SITE_URL
  || (env.RAILWAY_PUBLIC_DOMAIN ? `https://${env.RAILWAY_PUBLIC_DOMAIN}` : 'http://localhost:3000');

module.exports = {
  producao,
  porta: Number(env.PORT) || 3000,
  siteUrl: siteUrl.replace(/\/$/, ''),
  sessionSecret: env.SESSION_SECRET || 'apenas-para-desenvolvimento-troque-no-env',
  db: configBanco(),
  smtp: {
    host: env.SMTP_HOST || '',
    port: Number(env.SMTP_PORT) || 587,
    user: env.SMTP_USER || '',
    pass: env.SMTP_PASS || '',
    de: env.SMTP_FROM || env.SMTP_USER || '',
    para: env.NOTIFICAR_EMAIL || '',
  },
};
