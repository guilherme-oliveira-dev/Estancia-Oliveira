// Upload e processamento de imagens/vídeos.
// As imagens são convertidas para WebP em dois tamanhos: grande (1600px) e pequena (-p, 600px).
const path = require('path');
const fs = require('fs/promises');
const crypto = require('crypto');
const multer = require('multer');
const sharp = require('sharp');

const PASTA = path.join(__dirname, '..', 'uploads');
const PASTA_VIDEOS = path.join(PASTA, 'videos');

const TIPOS_IMAGEM = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'image/avif'];
const TIPOS_VIDEO = ['video/mp4', 'video/quicktime', 'video/webm'];

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 80 * 1024 * 1024, files: 21 },
  fileFilter(req, file, cb) {
    const campoVideo = file.fieldname === 'video';
    const ok = campoVideo ? TIPOS_VIDEO.includes(file.mimetype) : TIPOS_IMAGEM.includes(file.mimetype);
    if (!ok) {
      const err = new Error(campoVideo ? 'Envie o vídeo em MP4, MOV ou WebM.' : 'Envie imagens JPG, PNG, WebP ou HEIC.');
      err.code = 'TIPO_INVALIDO';
      return cb(err);
    }
    cb(null, true);
  },
});

function nomeUnico(prefixo) {
  return `${prefixo}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
}

async function salvarImagem(buffer, prefixo = 'foto') {
  await fs.mkdir(PASTA, { recursive: true });
  const base = nomeUnico(prefixo);
  const img = sharp(buffer, { failOn: 'none' }).rotate(); // .rotate() corrige a orientação de fotos de celular
  await img.clone().resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 80 }).toFile(path.join(PASTA, `${base}.webp`));
  await img.clone().resize({ width: 600, height: 600, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 72 }).toFile(path.join(PASTA, `${base}-p.webp`));
  return `${base}.webp`;
}

async function removerImagem(arquivo) {
  if (!arquivo || arquivo.includes('/') || arquivo.includes('\\')) return;
  for (const nome of [arquivo, arquivo.replace(/\.webp$/, '-p.webp')]) {
    await fs.unlink(path.join(PASTA, nome)).catch(() => {});
  }
}

async function salvarVideo(file, prefixo = 'video') {
  await fs.mkdir(PASTA_VIDEOS, { recursive: true });
  const ext = { 'video/mp4': '.mp4', 'video/quicktime': '.mov', 'video/webm': '.webm' }[file.mimetype] || '.mp4';
  const nome = nomeUnico(prefixo) + ext;
  await fs.writeFile(path.join(PASTA_VIDEOS, nome), file.buffer);
  return nome;
}

async function removerVideo(nome) {
  if (!nome || nome.includes('/') || nome.includes('\\')) return;
  await fs.unlink(path.join(PASTA_VIDEOS, nome)).catch(() => {});
}

module.exports = { upload, salvarImagem, removerImagem, salvarVideo, removerVideo, PASTA, PASTA_VIDEOS };
