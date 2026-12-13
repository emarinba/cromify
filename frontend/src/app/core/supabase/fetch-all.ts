/** Supabase limita cada respuesta a 1000 filas por defecto; se pide por páginas hasta agotar los datos. */
const PAGE_SIZE = 1000;

interface PageResponse {
  readonly data: unknown[] | null;
  readonly error: { readonly message: string } | null;
}

/**
 * Lee todas las filas de una consulta paginando con `range`. La consulta debe tener un orden estable
 * (por ejemplo `sort_order` y después `id`) para que las páginas no se solapen. Lanza `Error` si falla.
 */
export async function fetchAll(page: (from: number, to: number) => PromiseLike<PageResponse>): Promise<unknown[]> {
  const rows: unknown[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await page(from, from + PAGE_SIZE - 1);
    if (error) throw new Error(error.message);
    const chunk = data ?? [];
    rows.push(...chunk);
    if (chunk.length < PAGE_SIZE) return rows;
  }
}
