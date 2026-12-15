import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CollectionRequest, CollectionRequestsService, RequestStatus } from '../collection-requests/collection-requests.service';
import { ADMIN_CSS } from './admin-styles';

type Filter = 'pending' | 'done' | 'all';

const STATUS_LABEL: Record<RequestStatus, string> = { pending: 'Pendiente', added: 'Añadida', dismissed: 'Descartada' };

/** Peticiones de nuevas colecciones enviadas por visitantes y usuarios. */
@Component({
  selector: 'app-admin-requests',
  standalone: true,
  template: `
    <header class="kr-page-header">
      <div>
        <h2>Peticiones de colecciones</h2>
        @if (state() === 'ready') {
          <p class="kr-count">{{ pendingCount() === 1 ? '1 pendiente' : pendingCount() + ' pendientes' }} · {{ requests().length }} en total</p>
        }
      </div>
    </header>

    @if (feedback()) {
      <p class="alert" [class.alert--error]="feedbackError()" [class.alert--ok]="!feedbackError()" [attr.role]="feedbackError() ? 'alert' : 'status'">{{ feedback() }}</p>
    }

    @switch (state()) {
      @case ('loading') {
        <p class="muted" role="status">Cargando peticiones…</p>
      }
      @case ('error') {
        <p class="alert alert--error" role="alert">{{ error() }}</p>
        <button type="button" class="kr-btn kr-btn--secondary" (click)="load()">Reintentar</button>
      }
      @default {
        <div class="filters" role="group" aria-label="Filtrar peticiones">
          <button type="button" class="chip" [attr.aria-pressed]="filter() === 'pending'" (click)="filter.set('pending')">Pendientes</button>
          <button type="button" class="chip" [attr.aria-pressed]="filter() === 'done'" (click)="filter.set('done')">Atendidas</button>
          <button type="button" class="chip" [attr.aria-pressed]="filter() === 'all'" (click)="filter.set('all')">Todas</button>
        </div>

        @if (visible().length === 0) {
          <p class="muted empty">{{ filter() === 'pending' ? 'No hay peticiones pendientes.' : 'No hay peticiones en esta vista.' }}</p>
        } @else {
          <ul class="list">
            @for (item of visible(); track item.id) {
              <li class="card item">
                <div class="info">
                  <p class="text">{{ item.suggestion }}</p>
                  <p class="muted">{{ date(item) }} · {{ item.userId ? 'Usuario registrado' : 'Visitante' }}</p>
                </div>
                <span class="badge badge--{{ item.status }}">{{ label(item.status) }}</span>
                <div class="control">
                  @if (confirmingDelete() === item.id) {
                    <span class="ask">¿Eliminar?</span>
                    <button type="button" class="kr-btn kr-btn--danger kr-btn--small" [disabled]="busy()" (click)="remove(item)">Confirmar</button>
                    <button type="button" class="kr-btn kr-btn--secondary kr-btn--small" [disabled]="busy()" (click)="confirmingDelete.set(null)">Cancelar</button>
                  } @else {
                    @if (item.status !== 'added') {
                      <button type="button" class="kr-btn kr-btn--primary kr-btn--small" [disabled]="busy()" (click)="change(item, 'added')">Añadida</button>
                    }
                    @if (item.status !== 'dismissed') {
                      <button type="button" class="kr-btn kr-btn--secondary kr-btn--small" [disabled]="busy()" (click)="change(item, 'dismissed')">Descartar</button>
                    }
                    @if (item.status !== 'pending') {
                      <button type="button" class="kr-btn kr-btn--secondary kr-btn--small" [disabled]="busy()" (click)="change(item, 'pending')">Reabrir</button>
                    }
                    <button type="button" class="kr-btn kr-btn--danger kr-btn--small" [disabled]="busy()" (click)="confirmingDelete.set(item.id)">Eliminar</button>
                  }
                </div>
              </li>
            }
          </ul>
        }
      }
    }
  `,
  styles: [
    ADMIN_CSS,
    `
      .filters { display: flex; flex-wrap: wrap; gap: var(--kr-space-2); margin-block-end: var(--kr-space-4); }
      .chip { min-height: 2.5rem; padding: 0 var(--kr-space-4); font: inherit; font-size: 0.875rem; color: var(--kr-ink); cursor: pointer; background: var(--kr-surface); border: 1px solid var(--kr-line-strong); border-radius: var(--kr-radius-full); }
      .chip[aria-pressed='true'] { font-weight: 600; color: var(--kr-blue-700); background: var(--kr-blue-100); border-color: var(--kr-blue-600); }
      .list { display: grid; gap: var(--kr-space-3); margin: 0; padding: 0; list-style: none; }
      .item { display: flex; align-items: center; flex-wrap: wrap; gap: var(--kr-space-3); }
      .info { flex: 1; min-width: 12rem; }
      .text { margin: 0 0 0.125rem; overflow-wrap: anywhere; white-space: pre-wrap; }
      .control { display: flex; align-items: center; flex-wrap: wrap; gap: var(--kr-space-2); }
      .ask { font-size: 0.8125rem; font-weight: 600; color: var(--kr-ink); }
      .badge--pending { color: var(--kr-orange-600); background: #fff7ed; border: 1px solid #fdba74; }
      .badge--added { color: var(--kr-green-700); background: var(--kr-green-100); }
      .badge--dismissed { color: var(--kr-muted); background: var(--kr-bg); border: 1px solid var(--kr-line); }
      .empty { padding: var(--kr-space-6) 0; text-align: center; }
    `
  ]
})
export class AdminRequestsComponent implements OnInit {
  private readonly service = inject(CollectionRequestsService);

  protected readonly requests = signal<readonly CollectionRequest[]>([]);
  protected readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly error = signal('');
  protected readonly filter = signal<Filter>('pending');
  protected readonly busy = signal(false);
  protected readonly confirmingDelete = signal<string | null>(null);
  protected readonly feedback = signal('');
  protected readonly feedbackError = signal(false);

  protected readonly pendingCount = computed(() => this.requests().filter((r) => r.status === 'pending').length);
  protected readonly visible = computed(() => {
    const filter = this.filter();
    return this.requests().filter((r) => (filter === 'all' ? true : filter === 'pending' ? r.status === 'pending' : r.status !== 'pending'));
  });

  ngOnInit(): void {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.state.set('loading');
    const result = await this.service.listRequests();
    if (result.ok) {
      this.requests.set(result.value);
      this.state.set('ready');
    } else {
      this.error.set(result.error);
      this.state.set('error');
    }
  }

  protected label(status: RequestStatus): string {
    return STATUS_LABEL[status];
  }

  protected date(item: CollectionRequest): string {
    const date = new Date(item.createdAt);
    return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  protected async change(item: CollectionRequest, status: RequestStatus): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    const result = await this.service.setStatus(item.id, status);
    this.busy.set(false);
    this.feedbackError.set(!result.ok);
    if (!result.ok) {
      this.feedback.set(result.error);
      return;
    }
    this.requests.update((list) => list.map((r) => (r.id === item.id ? { ...r, status: result.value } : r)));
    this.feedback.set(`Petición marcada como «${STATUS_LABEL[status].toLowerCase()}».`);
  }

  protected async remove(item: CollectionRequest): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    const result = await this.service.deleteRequest(item.id);
    this.busy.set(false);
    this.confirmingDelete.set(null);
    this.feedbackError.set(!result.ok);
    if (!result.ok) {
      this.feedback.set(result.error);
      return;
    }
    this.requests.update((list) => list.filter((r) => r.id !== item.id));
    this.feedback.set('Petición eliminada.');
  }
}
