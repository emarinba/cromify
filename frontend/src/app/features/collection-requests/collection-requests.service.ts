import { Injectable, inject } from '@angular/core';
import { AuthSessionService } from '../../core/auth/auth-session.service';
import { fetchAll } from '../../core/supabase/fetch-all';
import { isSupabaseConfigured, supabase } from '../../core/supabase/supabase.client';

export type RequestStatus = 'pending' | 'added' | 'dismissed';

export const SUGGESTION_MIN = 3;
export const SUGGESTION_MAX = 500;

export interface CollectionRequest {
  readonly id: string;
  readonly suggestion: string;
  readonly userId: string | null;
  readonly status: RequestStatus;
  readonly createdAt: string;
}

export type RequestOutcome<T = void> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: string };

interface RequestRow {
  readonly id: string;
  readonly suggestion: string;
  readonly user_id: string | null;
  readonly status: string;
  readonly created_at: string;
}

const LOCAL_KEY = 'kromly.collection-requests';
const NOT_CONFIGURED = 'Supabase no está configurado en este entorno.';

function parseStatus(value: string): RequestStatus {
  return value === 'added' || value === 'dismissed' ? value : 'pending';
}

/** Buzón de sugerencias de nuevas colecciones: envío (público) y gestión (solo administradores). */
@Injectable({ providedIn: 'root' })
export class CollectionRequestsService {
  private readonly auth = inject(AuthSessionService);

  /** Valida y guarda una sugerencia. Sin Supabase la deja en `localStorage` como respaldo. */
  async submitRequest(suggestion: string): Promise<RequestOutcome> {
    const text = suggestion.trim();
    if (text.length < SUGGESTION_MIN) {
      return { ok: false, error: `Escribe al menos ${SUGGESTION_MIN} caracteres.` };
    }
    if (text.length > SUGGESTION_MAX) {
      return { ok: false, error: `La sugerencia no puede superar los ${SUGGESTION_MAX} caracteres.` };
    }

    if (!isSupabaseConfigured || !supabase) {
      return this.saveLocally(text);
    }

    try {
      await this.auth.ready;
      const userId = this.auth.currentUser()?.id ?? null;
      // Sin `.select()`: los visitantes pueden insertar pero no leer la fila.
      const { error } = await supabase
        .from('collection_requests')
        .insert({ suggestion: text, user_id: userId });
      if (error) return { ok: false, error: 'No hemos podido enviar tu sugerencia. Inténtalo de nuevo en unos minutos.' };
      return { ok: true, value: undefined };
    } catch {
      return { ok: false, error: 'No hemos podido enviar tu sugerencia. Comprueba tu conexión.' };
    }
  }

  private saveLocally(text: string): RequestOutcome {
    try {
      const raw = localStorage.getItem(LOCAL_KEY);
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      const list = Array.isArray(parsed) ? parsed : [];
      list.push({ suggestion: text, createdAt: new Date().toISOString() });
      localStorage.setItem(LOCAL_KEY, JSON.stringify(list));
      return { ok: true, value: undefined };
    } catch {
      return { ok: false, error: 'No hemos podido guardar tu sugerencia en este dispositivo.' };
    }
  }

  /** Admin: todas las peticiones, de la más reciente a la más antigua. */
  async listRequests(): Promise<RequestOutcome<readonly CollectionRequest[]>> {
    const client = supabase;
    if (!client) return { ok: false, error: NOT_CONFIGURED };
    try {
      const rows = await fetchAll((from, to) =>
        client
          .from('collection_requests')
          .select('id,suggestion,user_id,status,created_at')
          .order('created_at', { ascending: false })
          .order('id')
          .range(from, to)
      );
      return {
        ok: true,
        value: (rows as RequestRow[]).map((row) => ({
          id: row.id,
          suggestion: row.suggestion,
          userId: row.user_id,
          status: parseStatus(row.status),
          createdAt: row.created_at
        }))
      };
    } catch {
      return { ok: false, error: 'No hemos podido cargar las peticiones.' };
    }
  }

  /** Admin: cambia el estado de una petición. */
  async setStatus(id: string, status: RequestStatus): Promise<RequestOutcome<RequestStatus>> {
    const client = supabase;
    if (!client) return { ok: false, error: NOT_CONFIGURED };
    try {
      const { data, error } = await client
        .from('collection_requests')
        .update({ status })
        .eq('id', id)
        .select('id');
      if (error || !data || data.length === 0) return { ok: false, error: 'No hemos podido actualizar la petición.' };
      return { ok: true, value: status };
    } catch {
      return { ok: false, error: 'No hemos podido actualizar la petición.' };
    }
  }

  /** Admin: elimina una petición. */
  async deleteRequest(id: string): Promise<RequestOutcome> {
    const client = supabase;
    if (!client) return { ok: false, error: NOT_CONFIGURED };
    try {
      const { data, error } = await client.from('collection_requests').delete().eq('id', id).select('id');
      if (error || !data || data.length === 0) return { ok: false, error: 'No hemos podido eliminar la petición.' };
      return { ok: true, value: undefined };
    } catch {
      return { ok: false, error: 'No hemos podido eliminar la petición.' };
    }
  }
}
