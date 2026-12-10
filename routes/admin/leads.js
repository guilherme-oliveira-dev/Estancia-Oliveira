const express = require('express');
const db = require('../../lib/db');
const { rotulos } = require('../../lib/helpers');

const router = express.Router();

router.get('/', async (req, res) => {
  const f = { status: req.query.status || '', tipo: req.query.tipo || '', q: req.query.q || '' };
  const where = [];
  const params = [];
  if (rotulos.leadStatus[f.status]) {
    where.push('l.status = ?');
    params.push(f.status);
  }
  if (rotulos.leadTipo[f.tipo]) {
    where.push('l.tipo = ?');
    params.push(f.tipo);
  }
  if (f.q) {
    where.push('(l.nome LIKE ? OR l.email LIKE ? OR l.telefone LIKE ?)');
    params.push(`%${f.q}%`, `%${f.q}%`, `%${f.q}%`);
  }
  const lista = await db.query(
    `SELECT l.*, c.nome AS cavalo_nome, c.slug AS cavalo_slug FROM leads l LEFT JOIN cavalos c ON c.id = l.cavalo_id
     ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY l.criado_em DESC LIMIT 300`,
    params,
  );
  const totais = await db.query('SELECT status, COUNT(*) AS total FROM leads GROUP BY status');
  res.render('admin/leads/lista', { titulo: 'Contatos e reservas', lista, f, totais: Object.fromEntries(totais.map((t) => [t.status, t.total])) });
});

router.get('/:id', async (req, res, next) => {
  const lead = await db.one(
    'SELECT l.*, c.nome AS cavalo_nome, c.slug AS cavalo_slug FROM leads l LEFT JOIN cavalos c ON c.id = l.cavalo_id WHERE l.id = ?',
    [req.params.id],
  );
  if (!lead) return next();
  res.render('admin/leads/detalhe', { titulo: `Contato de ${lead.nome}`, lead });
});

router.post('/:id', async (req, res) => {
  const status = rotulos.leadStatus[req.body.status] ? req.body.status : 'novo';
  await db.query('UPDATE leads SET status = ?, observacoes = ? WHERE id = ?', [
    status, String(req.body.observacoes || '').slice(0, 5000) || null, req.params.id,
  ]);
  req.session.flash = { tipo: 'ok', texto: 'Contato atualizado.' };
  res.redirect(`/admin/leads/${req.params.id}`);
});

router.post('/:id/excluir', async (req, res) => {
  await db.query('DELETE FROM leads WHERE id = ?', [req.params.id]);
  req.session.flash = { tipo: 'ok', texto: 'Contato excluído.' };
  res.redirect('/admin/leads');
});

module.exports = router;
