/** Estilos compartidos por las pantallas de administración (mismos tokens que la zona de usuario). */
export const ADMIN_CSS = `
  :host { display: block; }
  h2 { margin: 0; font-family: var(--kr-font-display); font-size: 1.0625rem; font-weight: 600; line-height: 1.41; }
  .card { padding: var(--kr-space-4); background: var(--kr-surface); border: 1px solid var(--kr-line); border-radius: var(--kr-radius-lg); }
  .muted { margin: 0; font-size: 0.8125rem; line-height: 1.38; color: var(--kr-muted); }
  .alert { margin: 0 0 var(--kr-space-4); padding: var(--kr-space-3) var(--kr-space-4); font-size: 0.875rem; border-radius: var(--kr-radius-md); }
  .alert--error { color: var(--kr-red-700); background: #fdecec; border: 1px solid #f3c2c2; }
  .alert--ok { color: var(--kr-green-700); background: var(--kr-green-100); border: 1px solid #b9e0c9; }
  .badge { display: inline-flex; align-items: center; justify-content: center; text-align: center; padding: 0.25rem 0.625rem; font-size: 0.75rem; font-weight: 600; line-height: 1.15; border-radius: var(--kr-radius-full); white-space: nowrap; }
  .badge--superadmin { color: #fff; background: var(--kr-orange-600); }
  .badge--admin { color: var(--kr-blue-700); background: var(--kr-blue-100); }
  .badge--user { color: var(--kr-muted); background: var(--kr-bg); border: 1px solid var(--kr-line); }
  .badge--published { color: var(--kr-green-700); background: var(--kr-green-100); }
  .badge--draft { color: var(--kr-muted); background: var(--kr-bg); border: 1px solid var(--kr-line); }
  /* Acciones: cajita con borde, relleno y estados hover/active definidos. Nunca llevan flecha. */
  .kr-btn { transition: background-color 0.15s, border-color 0.15s, transform 0.1s, box-shadow 0.15s; }
  .kr-btn:active:not([disabled]) { transform: translateY(1px); box-shadow: none; }
  .kr-btn--primary { border-color: var(--kr-blue-700); box-shadow: 0 2px 0 var(--kr-blue-900); }
  .kr-btn--primary:hover:not([disabled]) { background: var(--kr-blue-700); }
  .kr-btn--secondary { border-color: var(--kr-blue-600); }
  .kr-btn--secondary:hover:not([disabled]) { border-color: var(--kr-blue-700); }
  .kr-btn--danger { border-width: 1px; }
  /* Navegación hacia atrás: pill suave con flecha izquierda (igual que «Volver al catálogo»). */
  .back-pill { display: inline-flex; align-items: center; gap: 0.375rem; min-height: 2.5rem; padding: 0 0.875rem 0 0.625rem; font-size: 0.9375rem; font-weight: 600; color: var(--kr-blue-700); text-decoration: none; background: var(--kr-blue-100); border: 1px solid #c3d3f7; border-radius: var(--kr-radius-full); transition: background-color 0.15s; }
  .back-pill:hover { background: #d5e1fb; }
  .back-pill svg { transition: transform 0.15s; }
  .back-pill:hover svg { transform: translateX(-2px); }
  .kr-btn--danger { color: var(--kr-red-700); background: var(--kr-surface); border-color: var(--kr-red-700); }
  .kr-btn--danger:hover { background: #fdecec; }
  .kr-btn[disabled] { cursor: not-allowed; opacity: 0.6; }
  .kr-btn--small { min-height: 2.25rem; padding: 0 var(--kr-space-3); font-size: 0.8125rem; }
  input, textarea, select { width: 100%; min-height: 2.75rem; padding: var(--kr-space-2) var(--kr-space-3); font: inherit; font-size: 0.9375rem; color: var(--kr-ink); background: var(--kr-surface); border: 1px solid var(--kr-line-strong); border-radius: var(--kr-radius-md); }
  textarea { min-height: 6rem; resize: vertical; }
`;
