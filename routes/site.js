const express = require('express');
const { rateLimit } = require('express-rate-limit');
const db = require('../lib/db');
const cavalos = require('../lib/cavalos');
const { rotulos, limitar, modalidadesLista } = require('../lib/helpers');
const { notificar } = require('../lib/email');

const router = express.Router();

// Página inicial
router.get('/', async (req, res) => {
  const [destaques, garanhoes, aVenda, noticias] = await Promise.all([
    cavalos.listarPublicos({ destaque: true, limite: 6 }),
    cavalos.listarPublicos({ categoria: 'garanhao', cobertura: true, limite: 4 }),
    cavalos.listarPublicos({ status: 'venda', limite: 6 }),
    db.query('SELECT * FROM noticias WHERE publicado = 1 ORDER BY COALESCE(data_evento, criado_em) DESC LIMIT 3'),
  ]);
  res.render('site/inicio', { titulo: null, destaques, garanhoes, aVenda, noticias });
});

// Catálogo com filtros
const SECOES = {
  garanhoes: { categoria: 'garanhao', titulo: 'Garanhões' },
  matrizes: { categoria: 'matriz', titulo: 'Matrizes' },
  potros: { categoria: 'potro', titulo: 'Potros' },
  'a-venda': { status: 'venda', titulo: 'Cavalos à venda' },
};

async function catalogo(req, res, base = {}) {
  const filtros = {
    categoria: base.categoria || req.query.categoria || '',
    status: base.status || req.query.status || '',
    sexo: req.query.sexo || '',
    marcha: req.query.marcha || '',
    pelagem: req.query.pelagem || '',
    ordem: req.query.ordem || '',
  };
  const [lista, pelagens] = await Promise.all([cavalos.listarPublicos(filtros), cavalos.pelagensPublicas()]);
  res.render('site/cavalos', {
    titulo: base.titulo || 'Nosso plantel',
    descricao: `${base.titulo || 'Plantel'} de Mangalarga Marchador da Estância Oliveira.`,
    lista,
    filtros,
    pelagens,
    secaoFixa: base,
  });
}

router.get('/cavalos', (req, res) => catalogo(req, res));
for (const [rota, base] of Object.entries(SECOES)) {
  router.get(`/${rota}`, (req, res) => catalogo(req, res, base));
}

// Página individual do cavalo
router.get('/cavalos/:slug', async (req, res, next) => {
  const cavalo = await cavalos.porSlug(req.params.slug);
  if (!cavalo || !cavalo.visivel || cavalo.categoria === 'ancestral') return next();
  const [fotos, arvore, filhos] = await Promise.all([
    cavalos.fotos(cavalo.id),
    cavalos.pedigree(cavalo, 3),
    cavalos.filhos(cavalo.id),
  ]);
  res.render('site/cavalo', {
    titulo: cavalo.nome,
    descricao: limitar(cavalo.descricao || `${rotulos.categoria[cavalo.categoria]} Mangalarga Marchador da Estância Oliveira.`, 160),
    ogImagem: cavalo.foto_capa ? `/uploads/${cavalo.foto_capa}` : null,
    cavalo,
    fotos,
    arvore,
    filhos,
    modalidades: modalidadesLista(cavalo.cobertura_modalidades),
    enviado: req.query.enviado === '1',
  });
});

// Coberturas: tabela de garanhões disponíveis + formulário de reserva
router.get('/coberturas', async (req, res) => {
  const garanhoes = await cavalos.listarPublicos({ categoria: 'garanhao', cobertura: true, status: 'todos' });
  res.render('site/coberturas', {
    titulo: 'Coberturas e sêmen',
    descricao: 'Garanhões Mangalarga Marchador disponíveis para cobertura: valores, modalidades e reserva online.',
    garanhoes: garanhoes.map((g) => ({ ...g, modalidades: modalidadesLista(g.cobertura_modalidades) })),
    selecionado: Number(req.query.garanhao) || null,
    enviado: req.query.enviado === '1',
  });
});

router.get('/sobre', (req, res) => {
  res.render('site/sobre', { titulo: 'Sobre o haras', descricao: res.locals.cfg.sobre_resumo });
});

router.get('/noticias', async (req, res) => {
  const noticias = await db.query('SELECT * FROM noticias WHERE publicado = 1 ORDER BY COALESCE(data_evento, criado_em) DESC');
  res.render('site/noticias', { titulo: 'Notícias e eventos', descricao: 'Exposições, leilões, premiações e novidades da Estância Oliveira.', noticias });
});

router.get('/noticias/:slug', async (req, res, next) => {
  const noticia = await db.one('SELECT * FROM noticias WHERE slug = ? AND publicado = 1', [req.params.slug]);
  if (!noticia) return next();
  res.render('site/noticia', {
    titulo: noticia.titulo,
    descricao: limitar(noticia.resumo || noticia.conteudo, 160),
    ogImagem: noticia.imagem ? `/uploads/${noticia.imagem}` : null,
    noticia,
  });
});

router.get('/contato', (req, res) => {
  res.render('site/contato', { titulo: 'Contato', descricao: 'Fale com a Estância Oliveira: WhatsApp, e-mail e endereço.', enviado: req.query.enviado === '1' });
});

// ===== Formulários (salvos na caixa de leads do painel) =====
const limiteFormularios = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (req, res) => res.status(429).render('site/erro', {
    titulo: 'Muitas tentativas',
    mensagem: 'Você enviou muitos formulários em pouco tempo. Aguarde alguns minutos ou fale conosco pelo WhatsApp.',
  }),
});

function campo(valor, max = 255) {
  return String(valor || '').trim().slice(0, max) || null;
}

router.post('/enviar', limiteFormularios, async (req, res) => {
  const b = req.body;
  const tipo = ['interesse', 'reserva', 'contato'].includes(b.tipo) ? b.tipo : 'contato';
  const voltar = b.voltar && b.voltar.startsWith('/') && !b.voltar.startsWith('//') ? b.voltar : '/contato';
  const destino = (extra) => `${voltar.split('#')[0].split('?')[0]}?${extra}#formulario`;

  // Armadilha anti-spam: campo invisível que só robôs preenchem
  if (b.site_url) return res.redirect(destino('enviado=1'));

  const nome = campo(b.nome, 120);
  const email = campo(b.email, 190);
  const telefone = campo(b.telefone, 40);
  if (!nome || (!email && !telefone)) {
    req.session.flash = { tipo: 'erro', texto: 'Informe seu nome e pelo menos um contato (WhatsApp ou e-mail).' };
    return res.redirect(destino('erro=1'));
  }

  let cavaloId = Number(b.cavalo_id) || null;
  let cavaloNome = '';
  if (cavaloId) {
    const c = await db.one('SELECT id, nome FROM cavalos WHERE id = ? AND visivel = 1', [cavaloId]);
    cavaloId = c ? c.id : null;
    cavaloNome = c ? c.nome : '';
  }
  const modalidade = rotulos.modalidade[b.modalidade] ? b.modalidade : null;

  await db.query(
    `INSERT INTO leads (tipo, cavalo_id, nome, email, telefone, cidade, mensagem, egua_nome, egua_registro, modalidade)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [tipo, cavaloId, nome, email, telefone, campo(b.cidade, 120), campo(b.mensagem, 3000),
      campo(b.egua_nome, 120), campo(b.egua_registro, 60), modalidade],
  );

  notificar(
    `[Site] ${rotulos.leadTipo[tipo]}${cavaloNome ? ` — ${cavaloNome}` : ''}: ${nome}`,
    [
      `Tipo: ${rotulos.leadTipo[tipo]}`,
      cavaloNome && `Cavalo: ${cavaloNome}`,
      `Nome: ${nome}`,
      email && `E-mail: ${email}`,
      telefone && `Telefone: ${telefone}`,
      b.cidade && `Cidade: ${b.cidade}`,
      b.egua_nome && `Égua: ${b.egua_nome} ${b.egua_registro || ''}`,
      modalidade && `Modalidade: ${rotulos.modalidade[modalidade]}`,
      b.mensagem && `\n${b.mensagem}`,
    ].filter(Boolean).join('\n'),
  );

  res.redirect(destino('enviado=1'));
});

// ===== SEO =====
router.get('/robots.txt', (req, res) => {
  res.type('text/plain').send(`User-agent: *\nDisallow: /admin\nSitemap: ${res.locals.siteUrl}/sitemap.xml\n`);
});

router.get('/sitemap.xml', async (req, res) => {
  const base = res.locals.siteUrl;
  const [lista, noticias] = await Promise.all([
    cavalos.listarPublicos({ status: 'todos' }),
    db.query('SELECT slug FROM noticias WHERE publicado = 1'),
  ]);
  const urls = ['/', '/cavalos', '/garanhoes', '/matrizes', '/potros', '/a-venda', '/coberturas', '/sobre', '/noticias', '/contato',
    ...lista.map((c) => `/cavalos/${c.slug}`), ...noticias.map((n) => `/noticias/${n.slug}`)];
  res.type('application/xml').send(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${
      urls.map((u) => `  <url><loc>${base}${encodeURI(u)}</loc></url>`).join('\n')}\n</urlset>\n`,
  );
});

router.get('/site.webmanifest', (req, res) => {
  res.type('application/manifest+json').send(JSON.stringify({
    name: res.locals.cfg.nome_haras,
    short_name: 'Est. Oliveira',
    start_url: '/',
    display: 'standalone',
    background_color: '#faf6ef',
    theme_color: '#3b2a1a',
    icons: [
      { src: '/img/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
      { src: '/img/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
  }));
});

// Endereços antigos do site → novos
router.get(['/pedigree', '/pedigree.html'], (req, res) => res.redirect(301, '/cavalos/django-wda'));
router.get(['/cadastro', '/cadastrointerrese.html', '/index.html'], (req, res) => res.redirect(301, req.path === '/index.html' ? '/' : '/contato'));

module.exports = router;
