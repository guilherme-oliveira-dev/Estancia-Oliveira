// Prepara o banco de dados:
//   1. renomeia as tabelas da versão antiga (cavalos/pedigrees) se existirem
//   2. cria as tabelas novas (db/schema.sql)
//   3. migra os cavalos e pedigrees antigos para o novo formato
//   4. cria o usuário administrador (ADMIN_EMAIL / ADMIN_SENHA do .env)
//   5. se o banco estiver vazio, cadastra o Django WDA com fotos, vídeo e genealogia
//
// Uso: npm run setup        (pode rodar quantas vezes quiser — é seguro)
const fs = require('fs');
const fsp = require('fs/promises');
const path = require('path');
const crypto = require('crypto');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const env = require('../lib/env');

const RAIZ = path.join(__dirname, '..');

async function main() {
  // Cria o banco se ainda não existir
  const semBanco = await mysql.createConnection({ ...env.db, database: undefined });
  await semBanco.query(`CREATE DATABASE IF NOT EXISTS \`${env.db.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  await semBanco.end();

  const db = require('../lib/db');
  const { salvarImagem, PASTA_VIDEOS } = require('../lib/imagens');
  const { slugify } = require('../lib/helpers');

  const colunas = async (tabela) => {
    const rows = await db.query(
      'SELECT COLUMN_NAME AS c FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?',
      [env.db.database, tabela],
    );
    return rows.map((r) => r.c);
  };

  // 1. Tabelas da versão antiga
  const colsCavalos = await colunas('cavalos');
  let migrarCavalos = false;
  if (colsCavalos.length && !colsCavalos.includes('slug')) {
    console.log('• Tabela "cavalos" da versão antiga encontrada → renomeando para "cavalos_antigo"');
    await db.query('RENAME TABLE cavalos TO cavalos_antigo');
    migrarCavalos = true;
  }
  const colsPedigrees = await colunas('pedigrees');
  let migrarPedigrees = false;
  if (colsPedigrees.includes('cavalo_nome')) {
    console.log('• Tabela "pedigrees" da versão antiga encontrada → renomeando para "pedigrees_antigo"');
    await db.query('RENAME TABLE pedigrees TO pedigrees_antigo');
    migrarPedigrees = true;
  }

  // 2. Schema
  const sql = fs.readFileSync(path.join(RAIZ, 'db', 'schema.sql'), 'utf8')
    .split('\n').filter((l) => !l.trim().startsWith('--')).join('\n');
  for (const comando of sql.split(';').map((s) => s.trim()).filter(Boolean)) await db.query(comando);
  console.log('✓ Tabelas criadas/verificadas');

  async function criarCavalo(dados) {
    const base = slugify(dados.nome);
    let slug = base;
    for (let i = 2; await db.one('SELECT id FROM cavalos WHERE slug = ?', [slug]); i++) slug = `${base}-${i}`;
    const [r] = await db.pool.query('INSERT INTO cavalos SET ?', [{ ...dados, slug }]);
    return r.insertId;
  }

  async function acharOuCriarAncestral(nome, sexo) {
    nome = String(nome || '').trim();
    if (!nome) return null;
    const existente = await db.one('SELECT id FROM cavalos WHERE nome = ?', [nome]);
    if (existente) return existente.id;
    return criarCavalo({ nome, sexo, categoria: 'ancestral', visivel: 0 });
  }

  async function adicionarFoto(cavaloId, arquivoOrigem, prefixo) {
    const buffer = await fsp.readFile(arquivoOrigem);
    const arquivo = await salvarImagem(buffer, prefixo);
    await db.query('INSERT INTO fotos (cavalo_id, arquivo, ordem) VALUES (?, ?, 1)', [cavaloId, arquivo]);
    await db.query('UPDATE cavalos SET foto_capa = COALESCE(foto_capa, ?) WHERE id = ?', [arquivo, cavaloId]);
  }

  // 3. Migração dos dados antigos
  if (migrarCavalos) {
    const antigos = await db.query('SELECT * FROM cavalos_antigo');
    for (const a of antigos) {
      if (!a.nome || (await db.one('SELECT id FROM cavalos WHERE nome = ?', [a.nome]))) continue;
      const id = await criarCavalo({
        nome: a.nome,
        registro: a.registro ? String(a.registro) : null,
        pelagem: a.pelagem || null,
        linhagem: a.linhagem || null,
        descricao: a.idade ? `Idade informada no cadastro antigo: ${a.idade} anos.` : null,
        categoria: 'garanhao',
        sexo: 'M',
        visivel: 0, // fica oculto até você revisar no painel
      });
      const origem = a.foto && path.join(RAIZ, 'admin', 'uploads', path.basename(a.foto));
      if (origem && fs.existsSync(origem)) await adicionarFoto(id, origem, slugify(a.nome));
      console.log(`  ↳ migrado: ${a.nome} (oculto — revise categoria, sexo e publique no painel)`);
    }
  }
  if (migrarPedigrees) {
    const antigos = await db.query('SELECT * FROM pedigrees_antigo');
    for (const p of antigos) {
      let cavalo = await db.one('SELECT * FROM cavalos WHERE nome = ?', [String(p.cavalo_nome || '').trim()]);
      if (!cavalo) {
        if (!p.cavalo_nome) continue;
        const id = await criarCavalo({ nome: p.cavalo_nome.trim(), categoria: 'garanhao', visivel: 0 });
        cavalo = await db.one('SELECT * FROM cavalos WHERE id = ?', [id]);
      }
      const paiId = cavalo.pai_id || (await acharOuCriarAncestral(p.pai_nome, 'M'));
      const maeId = cavalo.mae_id || (await acharOuCriarAncestral(p.mae_nome, 'F'));
      await db.query('UPDATE cavalos SET pai_id = ?, mae_id = ? WHERE id = ?', [paiId, maeId, cavalo.id]);
      if (paiId) {
        await db.query('UPDATE cavalos SET pai_id = COALESCE(pai_id, ?), mae_id = COALESCE(mae_id, ?) WHERE id = ?', [
          await acharOuCriarAncestral(p.avo_paterno_nome, 'M'), await acharOuCriarAncestral(p.avo_paterna_nome, 'F'), paiId]);
      }
      if (maeId) {
        await db.query('UPDATE cavalos SET pai_id = COALESCE(pai_id, ?), mae_id = COALESCE(mae_id, ?) WHERE id = ?', [
          await acharOuCriarAncestral(p.avo_materno_nome, 'M'), await acharOuCriarAncestral(p.avo_materna_nome, 'F'), maeId]);
      }
      console.log(`  ↳ pedigree migrado: ${cavalo.nome}`);
    }
  }

  // 4. Administrador
  const totalUsuarios = (await db.one('SELECT COUNT(*) AS n FROM usuarios')).n;
  if (!totalUsuarios) {
    const email = (process.env.ADMIN_EMAIL || 'admin@estanciaoliveira.com').toLowerCase();
    let senha = process.env.ADMIN_SENHA;
    const gerada = !senha;
    if (gerada) senha = crypto.randomBytes(9).toString('base64url');
    await db.query('INSERT INTO usuarios (nome, email, senha_hash) VALUES (?, ?, ?)', ['Administrador', email, await bcrypt.hash(senha, 12)]);
    console.log(`✓ Usuário administrador criado: ${email}`);
    if (gerada) console.log(`  Senha gerada: ${senha}   ← anote e troque em /admin/usuarios`);
  }

  // 5. Dados iniciais: cadastra o Django WDA (que antes estava fixo no HTML) se o site ainda não tem nenhum cavalo publicado
  const publicados = (await db.one("SELECT COUNT(*) AS n FROM cavalos WHERE visivel = 1 AND categoria <> 'ancestral'")).n;
  const jaTemDjango = await db.one("SELECT id FROM cavalos WHERE nome = 'Django WDA'");
  if (!publicados && !jaTemDjango) {
    const omelete = await acharOuCriarAncestral('Omelete JB', 'M');
    const franca = await acharOuCriarAncestral('Franca ACE', 'F');
    const feiticeiro = await acharOuCriarAncestral('Feiticero LMN', 'M');
    const gamada = await acharOuCriarAncestral('Gamada de G', 'F');
    const elo = await criarCavalo({
      nome: 'Elo Kafé da Nova', sexo: 'M', categoria: 'ancestral', visivel: 0, pai_id: omelete, mae_id: franca, marcha: 'picada',
      descricao: 'Garanhão amplamente reconhecido no cenário do Mangalarga Marchador. Carrega uma herança de campeões nacionais, destacando-se pela combinação de força, resistência e elegância. Sua marcha picada é reconhecida pela suavidade e conforto.',
    });
    const sombra = await criarCavalo({
      nome: 'Sombra RB', sexo: 'F', categoria: 'ancestral', visivel: 0, pai_id: feiticeiro, mae_id: gamada, marcha: 'batida',
      descricao: 'Égua de linhagem nobre, conhecida por sua beleza e versatilidade. Com marcha batida impecável, é apreciada tanto em provas de marcha quanto em atividades no campo.',
    });
    const django = await criarCavalo({
      nome: 'Django WDA',
      sexo: 'M',
      categoria: 'garanhao',
      status: 'plantel',
      pelagem: 'Preta',
      linhagem: 'Elo Kafé da Nova × Sombra RB',
      pai_id: elo,
      mae_id: sombra,
      visivel: 1,
      destaque: 1,
      descricao: 'Garanhão que reflete a excelência genética de seus pais. Com pelagem preta brilhante e porte imponente, combina a força e resistência de Elo Kafé da Nova com a elegância e versatilidade de Sombra RB.\n\nSua marcha é suave e equilibrada, proporcionando conforto ao cavaleiro em qualquer terreno. Temperamento dócil e inteligente, é ideal tanto para competições quanto para trabalho no campo.',
      cobertura_disponivel: 1,
      cobertura_modalidades: 'monta_natural',
      cobertura_condicoes: 'Valor sob consulta. Fale conosco pelo WhatsApp para agendar.',
    });
    await adicionarFoto(django, path.join(RAIZ, 'db', 'seed', 'django.jpg'), 'django-wda');
    await fsp.mkdir(PASTA_VIDEOS, { recursive: true });
    await fsp.copyFile(path.join(RAIZ, 'db', 'seed', 'django.mp4'), path.join(PASTA_VIDEOS, 'django-wda.mp4'));
    await fsp.copyFile(path.join(RAIZ, 'db', 'seed', 'django-poster.webp'), path.join(PASTA_VIDEOS, 'django-wda.webp'));
    await db.query('UPDATE cavalos SET video_arquivo = ? WHERE id = ?', ['django-wda.mp4', django]);
    console.log('✓ Django WDA cadastrado com foto, vídeo e genealogia (3 gerações)');
  }

  await db.pool.end();
  console.log('\nPronto! Rode "npm start" e acesse http://localhost:' + env.porta + '  (painel em /admin)');
}

main().catch((err) => {
  console.error('\n✗ Erro no setup:', err.message);
  if (err.code === 'ECONNREFUSED') console.error('  O MySQL está rodando? Confira DB_HOST/DB_PORT no .env');
  if (err.code === 'ER_ACCESS_DENIED_ERROR') console.error('  Usuário ou senha do MySQL incorretos. Confira DB_USER/DB_PASSWORD no .env');
  process.exit(1);
});
