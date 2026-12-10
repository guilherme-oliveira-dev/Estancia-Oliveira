const express = require('express');
const configuracoes = require('../../lib/configuracoes');

const router = express.Router();

router.get('/', (req, res) => {
  res.render('admin/configuracoes', { titulo: 'Configurações do site' });
});

router.post('/', async (req, res) => {
  const valores = { ...req.body };
  // Aceita o link de "incorporar" do Google Maps colado inteiro (<iframe src="...">)
  const m = String(valores.maps_embed || '').match(/src="([^"]+)"/);
  if (m) valores.maps_embed = m[1];
  if (valores.maps_embed && !/^https:\/\/(www\.)?google\.[a-z.]+\/maps/.test(valores.maps_embed)) valores.maps_embed = '';
  valores.instagram = String(valores.instagram || '').replace(/^@/, '').replace(/^https?:\/\/(www\.)?instagram\.com\//, '').replace(/\/$/, '');
  await configuracoes.salvar(valores);
  req.session.flash = { tipo: 'ok', texto: 'Configurações salvas.' };
  res.redirect('/admin/configuracoes');
});

module.exports = router;
