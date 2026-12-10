// Consultas de cavalos usadas pelo site e pelo painel.
const db = require('./db');
const { slugify } = require('./helpers');

const CATEGORIAS_PUBLICAS = ['garanhao', 'matriz', 'potro', 'castrado'];

async function listarPublicos(filtros = {}) {
  const where = ['visivel = 1', "categoria <> 'ancestral'"];
  const params = [];
  if (filtros.categoria && CATEGORIAS_PUBLICAS.includes(filtros.categoria)) {
    where.push('categoria = ?');
    params.push(filtros.categoria);
  }
  if (filtros.status === 'venda') where.push("status = 'venda'");
  else if (filtros.status === 'plantel') where.push("status = 'plantel'");
  else where.push("status <> 'vendido'");
  if (filtros.sexo === 'M' || filtros.sexo === 'F') {
    where.push('sexo = ?');
    params.push(filtros.sexo);
  }
  if (['picada', 'batida', 'outra'].includes(filtros.marcha)) {
    where.push('marcha = ?');
    params.push(filtros.marcha);
  }
  if (filtros.pelagem) {
    where.push('pelagem = ?');
    params.push(filtros.pelagem);
  }
  if (filtros.cobertura) where.push('cobertura_disponivel = 1');
  if (filtros.destaque) where.push('destaque = 1');
  const ordem = {
    recentes: 'criado_em DESC',
    nome: 'nome ASC',
    preco_asc: 'preco IS NULL, preco ASC',
    preco_desc: 'preco DESC',
  }[filtros.ordem] || 'destaque DESC, nome ASC';
  const limite = filtros.limite ? `LIMIT ${Number(filtros.limite)}` : '';
  return db.query(`SELECT * FROM cavalos WHERE ${where.join(' AND ')} ORDER BY ${ordem} ${limite}`, params);
}

async function pelagensPublicas() {
  const rows = await db.query(
    "SELECT DISTINCT pelagem FROM cavalos WHERE visivel = 1 AND categoria <> 'ancestral' AND pelagem IS NOT NULL AND pelagem <> '' ORDER BY pelagem",
  );
  return rows.map((r) => r.pelagem);
}

async function porSlug(slug) {
  return db.one('SELECT * FROM cavalos WHERE slug = ?', [slug]);
}

async function porId(id) {
  return db.one('SELECT * FROM cavalos WHERE id = ?', [id]);
}

async function fotos(cavaloId) {
  return db.query('SELECT * FROM fotos WHERE cavalo_id = ? ORDER BY ordem, id', [cavaloId]);
}

// Monta a árvore genealógica com N gerações a partir dos campos pai_id/mae_id.
async function pedigree(cavalo, geracoes = 3) {
  async function no(id, nivel) {
    if (!id || nivel > geracoes) return null;
    const c = await db.one(
      'SELECT id, nome, slug, registro, pelagem, visivel, categoria, pai_id, mae_id FROM cavalos WHERE id = ?',
      [id],
    );
    if (!c) return null;
    return {
      ...c,
      linkavel: c.visivel && c.categoria !== 'ancestral',
      pai: await no(c.pai_id, nivel + 1),
      mae: await no(c.mae_id, nivel + 1),
    };
  }
  return {
    pai: await no(cavalo.pai_id, 1),
    mae: await no(cavalo.mae_id, 1),
  };
}

async function filhos(cavaloId) {
  return db.query(
    "SELECT * FROM cavalos WHERE (pai_id = ? OR mae_id = ?) AND visivel = 1 AND categoria <> 'ancestral' ORDER BY data_nascimento DESC",
    [cavaloId, cavaloId],
  );
}

async function slugDisponivel(nome, ignorarId = null) {
  const base = slugify(nome);
  let slug = base;
  for (let i = 2; ; i++) {
    const existe = await db.one('SELECT id FROM cavalos WHERE slug = ? AND id <> ?', [slug, ignorarId || 0]);
    if (!existe) return slug;
    slug = `${base}-${i}`;
  }
}

module.exports = { listarPublicos, pelagensPublicas, porSlug, porId, fotos, pedigree, filhos, slugDisponivel, CATEGORIAS_PUBLICAS };
