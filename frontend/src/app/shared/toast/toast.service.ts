import { Injectable, signal } from '@angular/core';

export interface Toast {
  readonly id: number;
  readonly message: string;
  readonly actionLabel?: string;
  readonly action?: () => void;
}

export interface ToastOptions {
  /** Texto del botón de acción (p. ej. «Deshacer»). Con acción, el aviso dura más. */
  readonly actionLabel?: string;
  readonly action?: () => void;
}

const DURATION_MS = 3500;
const DURATION_WITH_ACTION_MS = 12000;
const MAX_VISIBLE = 3;

/** Avisos flotantes globales y discretos. Se cierran solos o con la `×`. */
@Injectable({ providedIn: 'root' })
export class ToastService {
  private readonly state = signal<readonly Toast[]>([]);
  readonly toasts = this.state.asReadonly();

  private nextId = 1;
  private readonly timers = new Map<number, ReturnType<typeof setTimeout>>();

  show(message: string, options: ToastOptions = {}): number {
    const id = this.nextId++;
    const toast: Toast = { id, message, actionLabel: options.actionLabel, action: options.action };
    this.state.update((list) => [...list, toast].slice(-MAX_VISIBLE));
    this.timers.set(
      id,
      setTimeout(() => this.dismiss(id), options.action ? DURATION_WITH_ACTION_MS : DURATION_MS)
    );
    return id;
  }

  /** Ejecuta la acción del aviso («Deshacer») y lo cierra. */
  runAction(id: number): void {
    const toast = this.state().find((item) => item.id === id);
    this.dismiss(id);
    toast?.action?.();
  }

  dismiss(id: number): void {
    clearTimeout(this.timers.get(id));
    this.timers.delete(id);
    this.state.update((list) => list.filter((toast) => toast.id !== id));
  }
}
