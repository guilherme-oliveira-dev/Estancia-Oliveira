const express = require('express');
const db = require('../../lib/db');
const csrf = require('../../lib/csrf');
const { upload, salvarImagem, removerImagem } = require('../../lib/imagens');
const { slugify } = require('../../lib/helpers');

const router = express.Router();

async function slugLivre(titulo, ignorar = 0) {
  const base = slugify(titulo);
  let slug = base;
  for (let i = 2; await db.one('SELECT id FROM noticias WHERE slug = ? AND id <> ?', [slug, ignorar]); i++) slug = `${base}-${i}`;
  return slug;
}

function ler(b) {
  return {
    titulo: String(b.titulo || '').trim().slice(0, 200),
    resumo: String(b.resumo || '').trim().slice(0, 400) || null,
    conteudo: String(b.conteudo || '').trim().slice(0, 50000) || null,
    data_evento: /^\d{4}-\d{2}-\d{2}$/.test(b.data_evento || '') ? b.data_evento : null,
    local_evento: String(b.local_evento || '').trim().slice(0, 160) || null,
    publicado: b.publicado ? 1 : 0,
  };
}

router.get('/', async (req, res) => {
  const lista = await db.query('SELECT * FROM noticias ORDER BY COALESCE(data_evento, criado_em) DESC');
  res.render('admin/noticias/lista', { titulo: 'Notícias e eventos', lista });
});

router.get('/nova', (req, res) => {
  res.render('admin/noticias/form', { titulo: 'Nova notícia', noticia: { publicado: 1 } });
});

router.post('/', upload.single('imagem'), csrf.verificar, async (req, res) => {
  const dados = ler(req.body);
  if (!dados.titulo) {
    req.session.flash = { tipo: 'erro', texto: 'Informe o título.' };
    return res.redirect('/admin/noticias/nova');
  }
  dados.slug = await slugLivre(dados.titulo);
  if (req.file) dados.imagem = await salvarImagem(req.file.buffer, 'noticia');
  await db.pool.query('INSERT INTO noticias SET ?', [dados]);
  req.session.flash = { tipo: 'ok', texto: 'Notícia publicada.' };
  res.redirect('/admin/noticias');
});

router.get('/:id', async (req, res, next) => {
  const noticia = await db.one('SELECT * FROM noticias WHERE id = ?', [req.params.id]);
  if (!noticia) return next();
  res.render('admin/noticias/form', { titulo: 'Editar notícia', noticia });
});

router.post('/:id', upload.single('imagem'), csrf.verificar, async (req, res, next) => {
  const noticia = await db.one('SELECT * FROM noticias WHERE id = ?', [req.params.id]);
  if (!noticia) return next();
  const dados = ler(req.body);
  if (!dados.titulo) dados.titulo = noticia.titulo;
  if (dados.titulo !== noticia.titulo) dados.slug = await slugLivre(dados.titulo, noticia.id);
  if (req.file) {
    dados.imagem = await salvarImagem(req.file.buffer, 'noticia');
    await removerImagem(noticia.imagem);
  } else if (req.body.remover_imagem) {
    dados.imagem = null;
    await removerImagem(noticia.imagem);
  }
  await db.pool.query('UPDATE noticias SET ? WHERE id = ?', [dados, noticia.id]);
  req.session.flash = { tipo: 'ok', texto: 'Notícia atualizada.' };
  res.redirect('/admin/noticias');
});

router.post('/:id/excluir', async (req, res) => {
  const noticia = await db.one('SELECT * FROM noticias WHERE id = ?', [req.params.id]);
  if (noticia) {
    await db.query('DELETE FROM noticias WHERE id = ?', [noticia.id]);
    await removerImagem(noticia.imagem);
  }
  req.session.flash = { tipo: 'ok', texto: 'Notícia excluída.' };
  res.redirect('/admin/noticias');
});

module.exports = router;
