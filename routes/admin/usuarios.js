const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../../lib/db');

const router = express.Router();

router.get('/', async (req, res) => {
  const lista = await db.query('SELECT id, nome, email, criado_em FROM usuarios ORDER BY nome');
  res.render('admin/usuarios', { titulo: 'Usuários do painel', lista });
});

router.post('/', async (req, res) => {
  const nome = String(req.body.nome || '').trim().slice(0, 120);
  const email = String(req.body.email || '').trim().toLowerCase().slice(0, 190);
  const senha = String(req.body.senha || '');
  if (!nome || !/^\S+@\S+\.\S+$/.test(email) || senha.length < 8) {
    req.session.flash = { tipo: 'erro', texto: 'Preencha nome, um e-mail válido e senha com pelo menos 8 caracteres.' };
    return res.redirect('/admin/usuarios');
  }
  if (await db.one('SELECT id FROM usuarios WHERE email = ?', [email])) {
    req.session.flash = { tipo: 'erro', texto: 'Já existe um usuário com esse e-mail.' };
    return res.redirect('/admin/usuarios');
  }
  await db.query('INSERT INTO usuarios (nome, email, senha_hash) VALUES (?, ?, ?)', [nome, email, await bcrypt.hash(senha, 12)]);
  req.session.flash = { tipo: 'ok', texto: `Usuário ${nome} criado.` };
  res.redirect('/admin/usuarios');
});

router.post('/senha', async (req, res) => {
  const { atual, nova, confirmar } = req.body;
  const eu = await db.one('SELECT * FROM usuarios WHERE id = ?', [req.session.usuario.id]);
  if (!eu || !(await bcrypt.compare(String(atual || ''), eu.senha_hash))) {
    req.session.flash = { tipo: 'erro', texto: 'Senha atual incorreta.' };
  } else if (String(nova || '').length < 8 || nova !== confirmar) {
    req.session.flash = { tipo: 'erro', texto: 'A nova senha precisa ter 8+ caracteres e ser igual à confirmação.' };
  } else {
    await db.query('UPDATE usuarios SET senha_hash = ? WHERE id = ?', [await bcrypt.hash(nova, 12), eu.id]);
    req.session.flash = { tipo: 'ok', texto: 'Senha alterada.' };
  }
  res.redirect('/admin/usuarios');
});

router.post('/:id/excluir', async (req, res) => {
  if (Number(req.params.id) === req.session.usuario.id) {
    req.session.flash = { tipo: 'erro', texto: 'Você não pode excluir o próprio usuário.' };
  } else {
    await db.query('DELETE FROM usuarios WHERE id = ?', [req.params.id]);
    req.session.flash = { tipo: 'ok', texto: 'Usuário excluído.' };
  }
  res.redirect('/admin/usuarios');
});

module.exports = router;
