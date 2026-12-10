// Notificação por e-mail (opcional). Só funciona se SMTP_HOST estiver no .env.
const nodemailer = require('nodemailer');
const { smtp } = require('./env');

let transporte = null;
if (smtp.host && smtp.para) {
  transporte = nodemailer.createTransport({
    host: smtp.host,
    port: smtp.port,
    secure: smtp.port === 465,
    auth: smtp.user ? { user: smtp.user, pass: smtp.pass } : undefined,
  });
}

async function notificar(assunto, texto) {
  if (!transporte) return;
  try {
    await transporte.sendMail({ from: smtp.de, to: smtp.para, subject: assunto, text: texto });
  } catch (err) {
    console.warn('Falha ao enviar e-mail de notificação:', err.message);
  }
}

module.exports = { notificar };
