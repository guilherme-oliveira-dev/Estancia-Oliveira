const path = require('path');
const express = require('express');
const session = require('express-session');
const MySQLStore = require('express-mysql-session')(session);
const helmet = require('helmet');
const compression = require('compression');

const env = require('./lib/env');
const db = require('./lib/db');
const csrf = require('./lib/csrf');
const helpers = require('./lib/helpers');
const configuracoes = require('./lib/configuracoes');

const app = express();

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.set('trust proxy', 1);
app.disable('x-powered-by');

app.use(helmet({
  contentSecurityPolicy: {
    useDefaults: true,
    directives: {
      'img-src': ["'self'", 'data:', 'blob:'],
      'media-src': ["'self'"],
      'frame-src': ['https://www.youtube-nocookie.com', 'https://www.youtube.com', 'https://www.google.com', 'https://maps.google.com'],
      'form-action': ["'self'"],
      'upgrade-insecure-requests': env.producao ? [] : null,
    },
  },
  crossOriginEmbedderPolicy: false,
  hsts: env.producao,
}));
app.use(compression());

// Arquivos estáticos
app.use(express.static(path.join(__dirname, 'public'), { maxAge: env.producao ? '7d' : 0 }));
app.use('/uploads', express.static(path.join(__dirname, 'uploads'), { maxAge: env.producao ? '30d' : 0, dotfiles: 'deny' }));

app.use(express.urlencoded({ extended: false, limit: '200kb' }));

app.use(session({
  name: 'eo.sid',
  secret: env.sessionSecret,
  store: new MySQLStore({ createDatabaseTable: true, clearExpired: true }, db.pool),
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', secure: env.producao, maxAge: 1000 * 60 * 60 * 8 },
}));

// Variáveis disponíveis em todas as views
app.use(async (req, res, next) => {
  res.locals.h = helpers;
  res.locals.cfg = await configuracoes.carregar();
  res.locals.siteUrl = env.siteUrl;
  res.locals.caminho = req.path;
  res.locals.usuario = req.session.usuario || null;
  res.locals.flash = req.session.flash || null;
  delete req.session.flash;
  next();
});
app.use(csrf.expor);
app.use(csrf.verificarGlobal);

app.use('/admin', require('./routes/admin'));
app.use('/', require('./routes/site'));

// 404
app.use((req, res) => {
  res.status(404).render('site/erro', { titulo: 'Página não encontrada', mensagem: 'O endereço que você procurou não existe ou foi removido.' });
});

// Erros
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.code === 'LIMIT_FILE_SIZE' || err.code === 'TIPO_INVALIDO' || err.code === 'LIMIT_FILE_COUNT') {
    const mensagem = err.code === 'LIMIT_FILE_SIZE' ? 'Arquivo muito grande (máximo 80 MB).'
      : err.code === 'LIMIT_FILE_COUNT' ? 'Envie no máximo 20 fotos por vez.' : err.message;
    if (req.session) req.session.flash = { tipo: 'erro', texto: mensagem };
    return res.redirect(req.get('referer') || '/admin');
  }
  console.error(err);
  res.status(500);
  res.locals.cfg = res.locals.cfg || configuracoes.PADRAO;
  res.locals.h = helpers;
  res.locals.caminho = req.path;
  res.locals.csrf = res.locals.csrf || '';
  try {
    res.render('site/erro', { titulo: 'Erro no servidor', mensagem: 'Algo deu errado. Tente novamente em instantes.' });
  } catch {
    res.send('Erro no servidor');
  }
});

module.exports = app;
