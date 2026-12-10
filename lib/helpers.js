// Funções utilitárias usadas nas rotas e nas views.

function slugify(texto) {
  return String(texto || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120) || 'item';
}

const moedaFmt = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
function moeda(valor) {
  if (valor === null || valor === undefined || valor === '') return '';
  return moedaFmt.format(Number(valor));
}

function data(valor) {
  if (!valor) return '';
  const [a, m, d] = String(valor).slice(0, 10).split('-');
  return d && m && a ? `${d}/${m}/${a}` : '';
}

function dataIso(valor) {
  return valor ? String(valor).slice(0, 10) : '';
}

function idade(dataNascimento) {
  if (!dataNascimento) return '';
  const nasc = new Date(String(dataNascimento).slice(0, 10) + 'T00:00:00');
  if (Number.isNaN(nasc.getTime())) return '';
  const hoje = new Date();
  let meses = (hoje.getFullYear() - nasc.getFullYear()) * 12 + (hoje.getMonth() - nasc.getMonth());
  if (hoje.getDate() < nasc.getDate()) meses -= 1;
  if (meses < 0) return '';
  if (meses < 12) return meses === 1 ? '1 mês' : `${meses} meses`;
  const anos = Math.floor(meses / 12);
  return anos === 1 ? '1 ano' : `${anos} anos`;
}

function somarDias(dataStr, dias) {
  if (!dataStr) return '';
  const d = new Date(String(dataStr).slice(0, 10) + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

// Gestação média da égua: ~340 dias
const GESTACAO_DIAS = 340;
function previsaoParto(dataCobertura) {
  return somarDias(dataCobertura, GESTACAO_DIAS);
}

// Aceita links do YouTube (watch, youtu.be, shorts, embed) e devolve o link de embed.
function youtubeEmbed(url) {
  if (!url) return '';
  const m = String(url).match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/);
  return m ? `https://www.youtube-nocookie.com/embed/${m[1]}` : '';
}

function soDigitos(v) {
  return String(v || '').replace(/\D/g, '');
}

function whatsappLink(numero, mensagem) {
  const n = soDigitos(numero);
  if (!n) return '';
  return `https://wa.me/${n}${mensagem ? `?text=${encodeURIComponent(mensagem)}` : ''}`;
}

function telLink(numero) {
  const n = soDigitos(numero);
  return n ? `tel:+${n}` : '';
}

const rotulos = {
  categoria: {
    garanhao: 'Garanhão',
    matriz: 'Matriz',
    potro: 'Potro(a)',
    castrado: 'Castrado',
    ancestral: 'Ancestral (só pedigree)',
  },
  categoriaPlural: {
    garanhao: 'Garanhões',
    matriz: 'Matrizes',
    potro: 'Potros',
    castrado: 'Castrados',
  },
  status: { plantel: 'Plantel', venda: 'À venda', vendido: 'Vendido' },
  sexo: { M: 'Macho', F: 'Fêmea' },
  marcha: { picada: 'Marcha picada', batida: 'Marcha batida', outra: 'Outra' },
  modalidade: {
    monta_natural: 'Monta natural',
    semen_fresco: 'Sêmen fresco',
    semen_resfriado: 'Sêmen resfriado',
    semen_congelado: 'Sêmen congelado',
    te: 'Transferência de embrião',
  },
  resultado: { aguardando: 'Aguardando diagnóstico', prenhe: 'Prenhe', vazia: 'Vazia', perdeu: 'Perdeu' },
  leadTipo: { interesse: 'Interesse', reserva: 'Reserva de cobertura', contato: 'Contato' },
  leadStatus: { novo: 'Novo', em_contato: 'Em contato', fechado: 'Fechado', perdido: 'Perdido' },
};

// Lista de modalidades oferecidas em cobertura (texto separado por vírgula no banco)
function modalidadesLista(texto) {
  return String(texto || '')
    .split(',')
    .map((s) => s.trim())
    .filter((s) => rotulos.modalidade[s]);
}

function limitar(texto, max) {
  const t = String(texto || '').replace(/\s+/g, ' ').trim();
  return t.length > max ? t.slice(0, max - 1).trimEnd() + '…' : t;
}

// Converte texto simples em parágrafos (o EJS escapa o conteúdo; aqui só quebramos linhas)
function paragrafos(texto) {
  return String(texto || '')
    .split(/\n{2,}|\r\n\r\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

function img(arquivo, tamanho = 'g') {
  if (!arquivo) return '/img/sem-foto.svg';
  return `/uploads/${tamanho === 'p' ? arquivo.replace(/\.webp$/, '-p.webp') : arquivo}`;
}

module.exports = {
  slugify,
  moeda,
  data,
  dataIso,
  idade,
  somarDias,
  previsaoParto,
  GESTACAO_DIAS,
  youtubeEmbed,
  whatsappLink,
  telLink,
  soDigitos,
  rotulos,
  modalidadesLista,
  limitar,
  paragrafos,
  img,
};
