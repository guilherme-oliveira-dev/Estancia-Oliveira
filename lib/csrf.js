// Proteção CSRF simples baseada em sessão (sem dependência externa).
const crypto = require('crypto');

function token(req) {
  if (!req.session.csrf) req.session.csrf = crypto.randomBytes(24).toString('hex');
  return req.session.csrf;
}

function expor(req, res, next) {
  res.locals.csrf = token(req);
  next();
}

function valido(req) {
  const enviado = (req.body && req.body._csrf) || req.get('x-csrf-token') || '';
  const esperado = req.session.csrf || '';
  if (!enviado || enviado.length !== esperado.length) return false;
  return crypto.timingSafeEqual(Buffer.from(enviado), Buffer.from(esperado));
}

// Verifica todo POST. Formulários multipart (upload) são verificados depois do multer.
function verificarGlobal(req, res, next) {
  if (req.method !== 'POST') return next();
  if (req.is('multipart/form-data')) return next();
  return verificar(req, res, next);
}

function verificar(req, res, next) {
  if (valido(req)) return next();
  res.status(403);
  return res.render('site/erro', {
    titulo: 'Sessão expirada',
    mensagem: 'O formulário expirou. Volte, recarregue a página e tente novamente.',
  });
}

module.exports = { expor, verificarGlobal, verificar };
