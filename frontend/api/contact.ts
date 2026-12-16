/*
 * Función serverless de Vercel en CommonJS: frontend/package.json no define "type": "module"
 * (Angular no lo necesita), así que aquí se usan `require` y `module.exports`, sin sintaxis ESM.
 * `typeof import(...)` es solo un tipo y no convierte el archivo en módulo ES.
 */
const nodemailer = require('nodemailer') as typeof import('nodemailer');

/** Tipos mínimos de la función serverless de Vercel (evita depender de @vercel/node). */
interface ApiRequest {
  method?: string;
  body?: unknown;
}
interface ApiResponse {
  status(code: number): ApiResponse;
  setHeader(name: string, value: string): ApiResponse;
  json(body: unknown): void;
}

const CONTACT_EMAIL = 'info@kromly.es';
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MAX = { name: 120, email: 254, subject: 200, message: 5000 } as const;

function text(value: unknown, max: number): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

async function contactHandler(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ ok: false, error: 'Método no permitido.' });
    return;
  }

  let body: Record<string, unknown>;
  try {
    const raw = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new Error('invalid');
    body = raw as Record<string, unknown>;
  } catch {
    res.status(400).json({ ok: false, error: 'Petición no válida.' });
    return;
  }

  // Honeypot: un bot lo ha marcado. Se responde como si fuera bien, sin enviar nada.
  if (body['botcheck'] === true || body['botcheck'] === 'true' || body['botcheck'] === 'on') {
    res.status(200).json({ ok: true });
    return;
  }

  const name = text(body['name'], MAX.name);
  const email = text(body['email'], MAX.email);
  const subject = text(body['subject'], MAX.subject);
  const message = text(body['message'], MAX.message);

  if (!name || !email || !message || !EMAIL_PATTERN.test(email)) {
    res.status(400).json({ ok: false, error: 'Faltan datos obligatorios o el correo no es válido.' });
    return;
  }

  const user = process.env['GMAIL_USER'];
  const pass = process.env['GMAIL_APP_PASSWORD'];
  if (!user || !pass) {
    console.error('contact: faltan GMAIL_USER o GMAIL_APP_PASSWORD');
    res.status(500).json({ ok: false, error: 'El envío no está disponible ahora mismo.' });
    return;
  }

  try {
    const transporter = nodemailer.createTransport({ service: 'gmail', auth: { user, pass } });
    await transporter.sendMail({
      from: `"Kromly Web" <${user}>`,
      to: CONTACT_EMAIL,
      replyTo: email,
      subject: subject || 'Nuevo contacto desde Kromly',
      text: `Nombre: ${name}\nCorreo: ${email}\n\nMensaje:\n${message}`
    });
    res.status(200).json({ ok: true });
  } catch (error) {
    console.error('contact: error al enviar', error);
    res.status(500).json({ ok: false, error: 'No se ha podido enviar el mensaje.' });
  }
}

module.exports = contactHandler;
