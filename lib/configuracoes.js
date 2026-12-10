// Configurações editáveis no painel (contato, endereço, textos). Ficam em cache por 60s.
const db = require('./db');

const PADRAO = {
  nome_haras: 'Estância Oliveira',
  slogan: 'Criação de Mangalarga Marchador com genética, marcha e temperamento.',
  telefone: '+1 (781) 941-0695',
  whatsapp: '17819410695',
  email: 'contato@estanciaoliveira.com',
  endereco: 'BR 364, KM 464',
  cidade: 'Jaru - RO',
  instagram: 'estancia_oliveira_',
  facebook: '',
  youtube: '',
  maps_url: 'https://www.google.com/maps/search/?api=1&query=BR+364+KM+464+Jaru+RO',
  maps_embed: 'https://www.google.com/maps?q=BR-364+Jaru+RO&output=embed',
  sobre_resumo: 'A Estância Oliveira cria Mangalarga Marchador em Jaru, Rondônia, com foco em genética comprovada, marcha cômoda e temperamento dócil.',
  sobre_texto: 'A Estância Oliveira nasceu da paixão pelo cavalo Mangalarga Marchador.\n\nNosso trabalho é selecionar animais de linhagens reconhecidas, com marcha cômoda, boa conformação e temperamento dócil — cavalos para a pista, para a lida e para longas cavalgadas.\n\nVenha conhecer nossa estrutura e nosso plantel. Agende uma visita pelo WhatsApp.',
  estrutura_texto: 'Baias amplas, piquetes com pastagem, redondel para doma e acompanhamento veterinário.',
  cobertura_info: 'Reservas de cobertura sujeitas à agenda da temporada. O valor pode ser pago em parcelas; consulte as condições. Envio de sêmen resfriado mediante agendamento com 48h de antecedência.',
};

let cache = null;
let cacheEm = 0;

async function carregar() {
  if (cache && Date.now() - cacheEm < 60_000) return cache;
  const rows = await db.query('SELECT chave, valor FROM configuracoes');
  const cfg = { ...PADRAO };
  for (const r of rows) if (r.valor !== null) cfg[r.chave] = r.valor;
  cache = cfg;
  cacheEm = Date.now();
  return cfg;
}

async function salvar(valores) {
  for (const chave of Object.keys(PADRAO)) {
    if (valores[chave] === undefined) continue;
    await db.query(
      'INSERT INTO configuracoes (chave, valor) VALUES (?, ?) ON DUPLICATE KEY UPDATE valor = VALUES(valor)',
      [chave, String(valores[chave]).trim()],
    );
  }
  cache = null;
}

module.exports = { carregar, salvar, PADRAO };
