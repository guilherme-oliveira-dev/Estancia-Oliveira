const express = require('express');
const bcrypt = require('bcryptjs');
const { rateLimit } = require('express-rate-limit');
const db = require('../../lib/db');

const router = express.Router();

// Todas as páginas do painel usam o layout do admin e não devem ser indexadas
router.use((req, res, next) => {
  res.set('X-Robots-Tag', 'noindex, nofollow');
  res.set('Cache-Control', 'no-store');
  next();
});

const limiteLogin = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 8,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (req, res) => res.status(429).render('admin/login', {
    erro: 'Muitas tentativas de login. Aguarde 15 minutos.', email: req.body.email || '',
  }),
});

router.get('/login', (req, res) => {
  if (req.session.usuario) return res.redirect('/admin');
  res.render('admin/login', { erro: null, email: '' });
});

router.post('/login', limiteLogin, async (req, res, next) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const senha = String(req.body.senha || '');
  const usuario = await db.one('SELECT * FROM usuarios WHERE email = ?', [email]);
  const ok = usuario && (await bcrypt.compare(senha, usuario.senha_hash));
  if (!ok) {
    return res.status(401).render('admin/login', { erro: 'E-mail ou senha inválidos.', email });
  }
  // Gera nova sessão ao logar (evita fixação de sessão)
  req.session.regenerate((err) => {
    if (err) return next(err);
    req.session.usuario = { id: usuario.id, nome: usuario.nome, email: usuario.email };
    const destino = req.query.voltar && /^\/admin(\/|$)/.test(req.query.voltar) ? req.query.voltar : '/admin';
    req.session.save(() => res.redirect(destino));
  });
});

router.post('/sair', (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('eo.sid');
    res.redirect('/admin/login');
  });
});

// A partir daqui, só logado
router.use((req, res, next) => {
  if (req.session.usuario) return next();
  res.redirect(`/admin/login?voltar=${encodeURIComponent(req.originalUrl)}`);
});

// Contador de contatos novos no menu
router.use(async (req, res, next) => {
  res.locals.leadsNovos = (await db.one("SELECT COUNT(*) AS n FROM leads WHERE status = 'novo'")).n;
  next();
});

router.get('/', async (req, res) => {
  const [contagens, leads, partos, porCategoria] = await Promise.all([
    db.one(`SELECT
        (SELECT COUNT(*) FROM cavalos WHERE categoria <> 'ancestral' AND status <> 'vendido') AS plantel,
        (SELECT COUNT(*) FROM cavalos WHERE status = 'venda') AS venda,
        (SELECT COUNT(*) FROM leads WHERE status = 'novo') AS leads_novos,
        (SELECT COUNT(*) FROM coberturas WHERE resultado = 'prenhe' AND data_parto IS NULL) AS prenhes`),
    db.query(`SELECT l.*, c.nome AS cavalo_nome FROM leads l LEFT JOIN cavalos c ON c.id = l.cavalo_id
              ORDER BY l.criado_em DESC LIMIT 6`),
    db.query(`SELECT cb.*, g.nome AS garanhao_nome, COALESCE(e.nome, cb.egua_nome) AS egua
              FROM coberturas cb LEFT JOIN cavalos g ON g.id = cb.garanhao_id LEFT JOIN cavalos e ON e.id = cb.egua_id
              WHERE cb.resultado = 'prenhe' AND cb.data_parto IS NULL
              ORDER BY cb.data_cobertura ASC LIMIT 6`),
    db.query(`SELECT categoria, COUNT(*) AS total FROM cavalos WHERE categoria <> 'ancestral' AND status <> 'vendido' GROUP BY categoria`),
  ]);
  res.render('admin/painel', { titulo: 'Painel', contagens, leads, partos, porCategoria });
});

router.use('/cavalos', require('./cavalos'));
router.use('/leads', require('./leads'));
router.use('/reproducao', require('./reproducao'));
router.use('/noticias', require('./noticias'));
router.use('/configuracoes', require('./configuracoes'));
router.use('/usuarios', require('./usuarios'));

module.exports = router;
