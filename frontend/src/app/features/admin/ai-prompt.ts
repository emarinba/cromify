/**
 * Prompt para generar un álbum con cualquier IA gratuita (ChatGPT, Gemini, Claude…) y pegar el resultado
 * en «Importar desde CSV / JSON». El formato es exactamente el de `album-io.ts` (`kromly-album`, versión 1).
 */
export interface AiPromptInput {
  readonly query: string;
  readonly publisher?: string;
  readonly seasonYear?: string;
  readonly category?: string;
}

export function buildAiFallbackPrompt(input: AiPromptInput): string {
  const lines = [`Colección: ${input.query.trim() || '[describe aquí la colección, p. ej. «Panini Adrenalyn XL LaLiga EA Sports 2024-2025»]'}`];
  if (input.publisher?.trim()) lines.push(`Editorial: ${input.publisher.trim()}`);
  if (input.seasonYear?.trim()) lines.push(`Temporada/año: ${input.seasonYear.trim()}`);
  if (input.category?.trim()) lines.push(`Categoría: ${input.category.trim()}`);

  return `Eres un documentalista de colecciones de cromos, cartas y pegatinas. Busca en la web la checklist COMPLETA y real de la siguiente colección y devuélvela en el formato JSON exacto que se indica al final.

${lines.join('\n')}

Reglas:
- No inventes cromos ni códigos. Usa los códigos oficiales de la colección. Si solo encuentras parte de la checklist, dilo antes del JSON.
- "category" debe ser uno de: deportes, dibujos, series, peliculas, otras.
- "kind" debe ser uno de: cromos, pegatinas, cartas.
- "variant" debe ser uno de: normal, especial, brillante, holografica, dorada, rara (usa "normal" si no hay variante).
- "sections" lista las secciones del álbum en orden (sortOrder empieza en 1). En cada cromo, "section" es el título EXACTO de una de esas secciones.
- Cada "code" es único dentro del álbum. "imageUrl" es una URL directa a la imagen del cromo o "" si no la conoces. "coverUrl" es la URL directa de la portada o "".
- Responde SOLO con un bloque de código JSON, sin texto adicional dentro del bloque.

Formato:
{
  "format": "kromly-album",
  "version": 1,
  "album": {
    "title": "…",
    "publisher": "…",
    "seasonYear": "2024-25",
    "category": "deportes",
    "kind": "cromos",
    "description": "…",
    "coverUrl": ""
  },
  "sections": [
    { "title": "Equipos de Primera", "sortOrder": 1 }
  ],
  "stickers": [
    { "section": "Equipos de Primera", "code": "LIG-001", "name": "Escudo 1", "variant": "normal", "imageUrl": "", "sortOrder": 1 }
  ]
}`;
}
