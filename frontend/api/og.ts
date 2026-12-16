/*
 * Vista previa (Open Graph) de los enlaces públicos `/c/:code`. Vercel reescribe aquí SOLO las peticiones de los
 * rastreadores de WhatsApp, Messenger, Telegram, redes sociales, etc. (ver `vercel.json`); las personas reciben la SPA.
 * CommonJS (sin "type": "module" en package.json). Solo se usan datos PÚBLICOS del álbum: nunca los del propietario.
 *
 * Variables de entorno en Vercel: SUPABASE_URL y SUPABASE_ANON_KEY (ambas públicas por diseño). Si faltan o el
 * código no existe, se devuelve la vista previa genérica de Kromly.
 */
interface ApiRequest {
  query?: Record<string, string | string[] | undefined>;
}
interface ApiResponse {
  status(code: number): ApiResponse;
  setHeader(name: string, value: string): ApiResponse;
  send(body: string): void;
}

const SITE = 'https://kromly.es';
const IMAGE = `${SITE}/og-image.png`;
const CODE_PATTERN = /^[A-Za-z0-9]{8}$/;

const escapeHtml = (v: string): string =>
  v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

interface PublicAlbum {
  title: string;
  coverUrl: string;
}

async function loadAlbum(code: string): Promise<PublicAlbum | null> {
  const url = (process.env['SUPABASE_URL'] ?? '').trim().replace(/\/+$/, '');
  const key = (process.env['SUPABASE_ANON_KEY'] ?? '').trim();
  if (!url || !key) return null;
  try {
    const res = await fetch(`${url}/rest/v1/rpc/get_shared_collection`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: key, Authorization: `Bearer ${key}` },
      body: JSON.stringify({ p_code: code }),
      signal: AbortSignal.timeout(4000)
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { album?: { title?: unknown; cover_url?: unknown } } | null;
    const title = typeof data?.album?.title === 'string' ? data.album.title.trim().slice(0, 120) : '';
    if (!title) return null;
    const cover = typeof data?.album?.cover_url === 'string' ? data.album.cover_url.trim() : '';
    return { title, coverUrl: /^https:\/\/\S+$/i.test(cover) ? cover : '' };
  } catch {
    return null;
  }
}

async function ogHandler(req: ApiRequest, res: ApiResponse): Promise<void> {
  const raw = req.query?.['code'];
  const code = typeof raw === 'string' ? raw : '';
  const valid = CODE_PATTERN.test(code);
  const album = valid ? await loadAlbum(code) : null;

  const title = album ? `${album.title} · Mis cromos en Kromly` : 'Kromly — Gestiona y cambia tus cromos';
  const description = album
    ? `Echa un vistazo a mi colección «${album.title}»: mira qué cromos me faltan y cuáles tengo repetidos para cambiar.`
    : 'Gestiona tu colección de cromos y cartas, cruza listas y cambia con otros coleccionistas.';
  const pageUrl = valid ? `${SITE}/c/${code}` : SITE;
  // La imagen de Kromly (1200×630) es la fiable para todos los rastreadores; la portada del álbum no tiene formato garantizado.
  const image = IMAGE;

  const html = `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<title>${escapeHtml(title)}</title>
<meta name="description" content="${escapeHtml(description)}">
<link rel="canonical" href="${escapeHtml(pageUrl)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Kromly">
<meta property="og:locale" content="es_ES">
<meta property="og:title" content="${escapeHtml(title)}">
<meta property="og:description" content="${escapeHtml(description)}">
<meta property="og:url" content="${escapeHtml(pageUrl)}">
<meta property="og:image" content="${escapeHtml(image)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Kromly: gestiona y cambia tus cromos">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${escapeHtml(title)}">
<meta name="twitter:description" content="${escapeHtml(description)}">
<meta name="twitter:image" content="${escapeHtml(image)}">
</head>
<body><p><a href="${escapeHtml(pageUrl)}">${escapeHtml(title)}</a></p></body>
</html>`;

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=3600');
  res.status(200).send(html);
}

module.exports = ogHandler;
