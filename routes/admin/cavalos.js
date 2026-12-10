const express = require('express');
const db = require('../../lib/db');
const csrf = require('../../lib/csrf');
const cavalos = require('../../lib/cavalos');
const { upload, salvarImagem, removerImagem, salvarVideo, removerVideo } = require('../../lib/imagens');
const { rotulos } = require('../../lib/helpers');

const router = express.Router();

const CAMPOS_ENUM = {
  sexo: ['M', 'F'],
  categoria: Object.keys(rotulos.categoria),
  status: Object.keys(rotulos.status),
  marcha: ['picada', 'batida', 'outra'],
};

function texto(v, max = 255) {
  const t = String(v ?? '').trim();
  return t ? t.slice(0, max) : null;
}
function numero(v) {
  if (v === undefined || v === null || String(v).trim() === '') return null;
  const n = Number(String(v).replace(/\./g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}
function dataOuNulo(v) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? v : null;
}

// Lê e valida os campos do formulário de cavalo
function lerFormulario(b, idAtual = null) {
  const enumOu = (campo, padrao) => (CAMPOS_ENUM[campo].includes(b[campo]) ? b[campo] : padrao);
  const paiId = Number(b.pai_id) || null;
  const maeId = Number(b.mae_id) || null;
  const modalidades = [].concat(b.cobertura_modalidades || []).filter((m) => rotulos.modalidade[m]);
  return {
    nome: texto(b.nome, 120),
    registro: texto(b.registro, 60),
    sexo: enumOu('sexo', 'M'),
    categoria: enumOu('categoria', 'garanhao'),
    status: enumOu('status', 'plantel'),
    raca: texto(b.raca, 80) || 'Mangalarga Marchador',
    pelagem: texto(b.pelagem, 60),
    data_nascimento: dataOuNulo(b.data_nascimento),
    altura_cm: numero(b.altura_cm),
    marcha: CAMPOS_ENUM.marcha.includes(b.marcha) ? b.marcha : null,
    linhagem: texto(b.linhagem, 160),
    descricao: texto(b.descricao, 10000),
    titulos: texto(b.titulos, 5000),
    video_url: texto(b.video_url, 255),
    preco: numero(b.preco),
    pai_id: paiId && paiId !== idAtual ? paiId : null,
    mae_id: maeId && maeId !== idAtual ? maeId : null,
    visivel: b.visivel ? 1 : 0,
    destaque: b.destaque ? 1 : 0,
    cobertura_disponivel: b.cobertura_disponivel ? 1 : 0,
    cobertura_valor: numero(b.cobertura_valor),
    cobertura_modalidades: modalidades.join(',') || null,
    cobertura_temporada: texto(b.cobertura_temporada, 120),
    cobertura_condicoes: texto(b.cobertura_condicoes, 5000),
  };
}

async function opcoesGenealogia(idAtual) {
  return db.query('SELECT id, nome, sexo, registro FROM cavalos WHERE id <> ? ORDER BY nome', [idAtual || 0]);
}

const camposUpload = upload.fields([{ name: 'fotos', maxCount: 20 }, { name: 'video', maxCount: 1 }]);

async function processarArquivos(req, cavaloId, cavalo) {
  const novas = (req.files && req.files.fotos) || [];
  const atual = await db.one('SELECT COALESCE(MAX(ordem), 0) AS m FROM fotos WHERE cavalo_id = ?', [cavaloId]);
  let ordem = atual.m;
  let primeira = null;
  for (const f of novas) {
    const arquivo = await salvarImagem(f.buffer, cavalo.slug || 'cavalo');
    await db.query('INSERT INTO fotos (cavalo_id, arquivo, ordem) VALUES (?, ?, ?)', [cavaloId, arquivo, ++ordem]);
    primeira = primeira || arquivo;
  }
  if (primeira && !cavalo.foto_capa) {
    await db.query('UPDATE cavalos SET foto_capa = ? WHERE id = ?', [primeira, cavaloId]);
  }
  const video = req.files && req.files.video && req.files.video[0];
  if (video) {
    const nome = await salvarVideo(video, cavalo.slug || 'video');
    await db.query('UPDATE cavalos SET video_arquivo = ? WHERE id = ?', [nome, cavaloId]);
    if (cavalo.video_arquivo) await removerVideo(cavalo.video_arquivo);
  }
}

// ===== Lista =====
router.get('/', async (req, res) => {
  const where = [];
  const params = [];
  const f = { q: req.query.q || '', categoria: req.query.categoria || '', status: req.query.status || '' };
  if (f.q) {
    where.push('(c.nome LIKE ? OR c.registro LIKE ?)');
    params.push(`%${f.q}%`, `%${f.q}%`);
  }
  if (CAMPOS_ENUM.categoria.includes(f.categoria)) {
    where.push('c.categoria = ?');
    params.push(f.categoria);
  } else if (!f.q) {
    where.push("c.categoria <> 'ancestral'");
  }
  if (CAMPOS_ENUM.status.includes(f.status)) {
    where.push('c.status = ?');
    params.push(f.status);
  }
  const lista = await db.query(
    `SELECT c.*, p.nome AS pai_nome, m.nome AS mae_nome FROM cavalos c
     LEFT JOIN cavalos p ON p.id = c.pai_id LEFT JOIN cavalos m ON m.id = c.mae_id
     ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY c.nome`,
    params,
  );
  res.render('admin/cavalos/lista', { titulo: 'Cavalos', lista, f });
});

// ===== Novo =====
router.get('/novo', async (req, res) => {
  const categoria = CAMPOS_ENUM.categoria.includes(req.query.categoria) ? req.query.categoria : 'garanhao';
  res.render('admin/cavalos/form', {
    titulo: 'Novo cavalo',
    cavalo: { visivel: categoria !== 'ancestral' ? 1 : 0, categoria, sexo: req.query.sexo === 'F' ? 'F' : 'M', status: 'plantel', raca: 'Mangalarga Marchador' },
    fotos: [],
    opcoes: await opcoesGenealogia(null),
  });
});

router.post('/', camposUpload, csrf.verificar, async (req, res) => {
  const dados = lerFormulario(req.body);
  if (!dados.nome) {
    req.session.flash = { tipo: 'erro', texto: 'Informe o nome do cavalo.' };
    return res.redirect('/admin/cavalos/novo');
  }
  if (dados.categoria === 'ancestral') dados.visivel = 0;
  dados.slug = await cavalos.slugDisponivel(dados.nome);
  const r = await db.pool.query('INSERT INTO cavalos SET ?', [dados]);
  await processarArquivos(req, r[0].insertId, dados);
  req.session.flash = { tipo: 'ok', texto: `${dados.nome} cadastrado com sucesso.` };
  res.redirect(req.body.depois === 'novo' ? `/admin/cavalos/novo?categoria=${dados.categoria}` : `/admin/cavalos/${r[0].insertId}`);
});

// Cadastro rápido de ancestral (usado no formulário de genealogia, via fetch)
router.post('/rapido', async (req, res) => {
  const nome = texto(req.body.nome, 120);
  if (!nome) return res.status(400).json({ erro: 'Informe o nome.' });
  const sexo = req.body.sexo === 'F' ? 'F' : 'M';
  const slug = await cavalos.slugDisponivel(nome);
  const [r] = await db.pool.query(
    "INSERT INTO cavalos (nome, slug, sexo, categoria, visivel, registro) VALUES (?, ?, ?, 'ancestral', 0, ?)",
    [nome, slug, sexo, texto(req.body.registro, 60)],
  );
  res.json({ id: r.insertId, nome, sexo });
});

// ===== Editar =====
router.get('/:id', async (req, res, next) => {
  const cavalo = await cavalos.porId(req.params.id);
  if (!cavalo) return next();
  res.render('admin/cavalos/form', {
    titulo: `Editar ${cavalo.nome}`,
    cavalo,
    fotos: await cavalos.fotos(cavalo.id),
    opcoes: await opcoesGenealogia(cavalo.id),
  });
});

router.post('/:id', camposUpload, csrf.verificar, async (req, res, next) => {
  const cavalo = await cavalos.porId(req.params.id);
  if (!cavalo) return next();
  const dados = lerFormulario(req.body, cavalo.id);
  if (!dados.nome) {
    req.session.flash = { tipo: 'erro', texto: 'Informe o nome do cavalo.' };
    return res.redirect(`/admin/cavalos/${cavalo.id}`);
  }
  if (dados.categoria === 'ancestral') dados.visivel = 0;
  if (dados.nome !== cavalo.nome) dados.slug = await cavalos.slugDisponivel(dados.nome, cavalo.id);
  if (req.body.remover_video && cavalo.video_arquivo) {
    await removerVideo(cavalo.video_arquivo);
    dados.video_arquivo = null;
  }
  await db.pool.query('UPDATE cavalos SET ? WHERE id = ?', [dados, cavalo.id]);
  await processarArquivos(req, cavalo.id, { ...cavalo, ...dados });
  req.session.flash = { tipo: 'ok', texto: 'Alterações salvas.' };
  res.redirect(`/admin/cavalos/${cavalo.id}`);
});

router.post('/:id/excluir', async (req, res) => {
  const cavalo = await cavalos.porId(req.params.id);
  if (cavalo) {
    const fotos = await cavalos.fotos(cavalo.id);
    await db.query('DELETE FROM cavalos WHERE id = ?', [cavalo.id]);
    for (const f of fotos) await removerImagem(f.arquivo);
    if (cavalo.video_arquivo) await removerVideo(cavalo.video_arquivo);
    req.session.flash = { tipo: 'ok', texto: `${cavalo.nome} foi excluído.` };
  }
  res.redirect('/admin/cavalos');
});

// ===== Fotos =====
router.post('/:id/fotos/:foto/capa', async (req, res) => {
  const foto = await db.one('SELECT * FROM fotos WHERE id = ? AND cavalo_id = ?', [req.params.foto, req.params.id]);
  if (foto) await db.query('UPDATE cavalos SET foto_capa = ? WHERE id = ?', [foto.arquivo, req.params.id]);
  req.session.flash = { tipo: 'ok', texto: 'Foto de capa atualizada.' };
  res.redirect(`/admin/cavalos/${req.params.id}#fotos`);
});

router.post('/:id/fotos/:foto/mover', async (req, res) => {
  const fotos = await cavalos.fotos(req.params.id);
  const i = fotos.findIndex((f) => String(f.id) === req.params.foto);
  const j = req.body.direcao === 'esq' ? i - 1 : i + 1;
  if (i >= 0 && j >= 0 && j < fotos.length) {
    [fotos[i], fotos[j]] = [fotos[j], fotos[i]];
    for (let k = 0; k < fotos.length; k++) await db.query('UPDATE fotos SET ordem = ? WHERE id = ?', [k + 1, fotos[k].id]);
  }
  res.redirect(`/admin/cavalos/${req.params.id}#fotos`);
});

router.post('/:id/fotos/:foto/excluir', async (req, res) => {
  const foto = await db.one('SELECT * FROM fotos WHERE id = ? AND cavalo_id = ?', [req.params.foto, req.params.id]);
  if (foto) {
    await db.query('DELETE FROM fotos WHERE id = ?', [foto.id]);
    await removerImagem(foto.arquivo);
    const cavalo = await cavalos.porId(req.params.id);
    if (cavalo && cavalo.foto_capa === foto.arquivo) {
      const outra = await db.one('SELECT arquivo FROM fotos WHERE cavalo_id = ? ORDER BY ordem, id LIMIT 1', [cavalo.id]);
      await db.query('UPDATE cavalos SET foto_capa = ? WHERE id = ?', [outra ? outra.arquivo : null, cavalo.id]);
    }
  }
  req.session.flash = { tipo: 'ok', texto: 'Foto removida.' };
  res.redirect(`/admin/cavalos/${req.params.id}#fotos`);
});

module.exports = router;
