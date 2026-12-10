// Controle reprodutivo: coberturas, diagnóstico de prenhez e previsão de parto.
const express = require('express');
const db = require('../../lib/db');
const { rotulos } = require('../../lib/helpers');

const router = express.Router();

function ler(b) {
  const d = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? v : null);
  return {
    garanhao_id: Number(b.garanhao_id) || null,
    egua_id: Number(b.egua_id) || null,
    egua_nome: String(b.egua_nome || '').trim().slice(0, 120) || null,
    proprietario: String(b.proprietario || '').trim().slice(0, 120) || null,
    data_cobertura: d(b.data_cobertura),
    modalidade: rotulos.modalidade[b.modalidade] ? b.modalidade : 'monta_natural',
    resultado: rotulos.resultado[b.resultado] ? b.resultado : 'aguardando',
    data_parto: d(b.data_parto),
    potro_id: Number(b.potro_id) || null,
    observacoes: String(b.observacoes || '').trim().slice(0, 5000) || null,
  };
}

async function opcoes() {
  const [garanhoes, eguas, potros] = await Promise.all([
    db.query("SELECT id, nome FROM cavalos WHERE sexo = 'M' AND categoria IN ('garanhao','ancestral') ORDER BY nome"),
    db.query("SELECT id, nome FROM cavalos WHERE sexo = 'F' AND categoria <> 'ancestral' ORDER BY nome"),
    db.query("SELECT id, nome FROM cavalos WHERE categoria = 'potro' ORDER BY nome"),
  ]);
  return { garanhoes, eguas, potros };
}

router.get('/', async (req, res) => {
  const resultado = rotulos.resultado[req.query.resultado] ? req.query.resultado : '';
  const lista = await db.query(
    `SELECT cb.*, g.nome AS garanhao_nome, COALESCE(e.nome, cb.egua_nome) AS egua, p.nome AS potro_nome
     FROM coberturas cb
     LEFT JOIN cavalos g ON g.id = cb.garanhao_id
     LEFT JOIN cavalos e ON e.id = cb.egua_id
     LEFT JOIN cavalos p ON p.id = cb.potro_id
     ${resultado ? 'WHERE cb.resultado = ?' : ''}
     ORDER BY cb.data_cobertura DESC`,
    resultado ? [resultado] : [],
  );
  res.render('admin/reproducao/lista', { titulo: 'Reprodução', lista, resultado });
});

router.get('/nova', async (req, res) => {
  res.render('admin/reproducao/form', {
    titulo: 'Registrar cobertura',
    cob: { data_cobertura: new Date().toISOString().slice(0, 10), resultado: 'aguardando', modalidade: 'monta_natural' },
    ...(await opcoes()),
  });
});

router.post('/', async (req, res) => {
  const dados = ler(req.body);
  if (!dados.data_cobertura || (!dados.egua_id && !dados.egua_nome)) {
    req.session.flash = { tipo: 'erro', texto: 'Informe a data e a égua (do plantel ou de terceiros).' };
    return res.redirect('/admin/reproducao/nova');
  }
  await db.pool.query('INSERT INTO coberturas SET ?', [dados]);
  req.session.flash = { tipo: 'ok', texto: 'Cobertura registrada.' };
  res.redirect('/admin/reproducao');
});

router.get('/:id', async (req, res, next) => {
  const cob = await db.one('SELECT * FROM coberturas WHERE id = ?', [req.params.id]);
  if (!cob) return next();
  res.render('admin/reproducao/form', { titulo: 'Editar cobertura', cob, ...(await opcoes()) });
});

router.post('/:id', async (req, res) => {
  const dados = ler(req.body);
  if (!dados.data_cobertura || (!dados.egua_id && !dados.egua_nome)) {
    req.session.flash = { tipo: 'erro', texto: 'Informe a data e a égua.' };
    return res.redirect(`/admin/reproducao/${req.params.id}`);
  }
  await db.pool.query('UPDATE coberturas SET ? WHERE id = ?', [dados, req.params.id]);
  req.session.flash = { tipo: 'ok', texto: 'Cobertura atualizada.' };
  res.redirect('/admin/reproducao');
});

router.post('/:id/excluir', async (req, res) => {
  await db.query('DELETE FROM coberturas WHERE id = ?', [req.params.id]);
  req.session.flash = { tipo: 'ok', texto: 'Registro excluído.' };
  res.redirect('/admin/reproducao');
});

module.exports = router;
