import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LegalPageComponent } from './legal-page.component';

/** Política de cookies y almacenamiento local (art. 22.2 LSSI-CE). */
@Component({
  selector: 'app-cookies',
  standalone: true,
  imports: [LegalPageComponent, RouterLink],
  template: `
    <app-legal-page heading="Política de cookies">
      <h2>1. Qué usamos</h2>
      <p>Kromly utiliza únicamente cookies técnicas y almacenamiento local del navegador (<code>localStorage</code> y <code>sessionStorage</code>) estrictamente necesarios para mantener tu sesión iniciada, recordar tus datos de uso y asegurar el funcionamiento técnico de la aplicación.</p>
      <p>Al ser estrictamente necesarios, están exentos de consentimiento previo conforme al artículo 22.2 de la LSSI-CE. <strong>No utilizamos</strong> cookies publicitarias, de seguimiento comercial ni analítica invasiva.</p>

      <h2>2. Resumen</h2>
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>Nombre / clave</th><th>Finalidad</th><th>Tipo</th><th>Duración</th></tr>
          </thead>
          <tbody>
            <tr><td>Sesión de autenticación (clave <code>sb-…-auth-token</code>) y <code>kromly_session</code></td><td>Mantener la sesión iniciada</td><td>Técnica / estrictamente necesaria</td><td>Hasta cerrar sesión o borrar el almacenamiento</td></tr>
            <tr><td><code>kromly_profile_…</code></td><td>Guardar los datos del perfil</td><td>Técnica / estrictamente necesaria</td><td>Hasta borrar el almacenamiento</td></tr>
            <tr><td><code>kromly.trades.v1.…</code></td><td>Recordar los nombres y colores de tus cambios</td><td>Técnica / estrictamente necesaria</td><td>Hasta borrar el almacenamiento</td></tr>
            <tr><td><code>kromly.share-codes.v1</code></td><td>Recordar los enlaces compartidos activados</td><td>Técnica / estrictamente necesaria</td><td>Hasta borrar el almacenamiento</td></tr>
            <tr><td><code>kromly.collection-requests</code></td><td>Conservar sugerencias de colecciones pendientes de envío</td><td>Técnica / estrictamente necesaria</td><td>Hasta borrar el almacenamiento</td></tr>
            <tr><td><code>kromly.return-url</code> (<code>sessionStorage</code>)</td><td>Volver a la página que querías abrir tras iniciar sesión</td><td>Técnica / estrictamente necesaria</td><td>Hasta cerrar la pestaña (o 1 uso)</td></tr>
          </tbody>
        </table>
      </div>

      <h2>3. Cómo gestionar o borrar el almacenamiento</h2>
      <p>Puedes eliminar los datos guardados desde los ajustes de tu navegador. Ten en cuenta que, si borras la sesión, tendrás que volver a iniciarla.</p>
      <ul>
        <li><strong>Chrome:</strong> Ajustes → Privacidad y seguridad → Eliminar datos de navegación → Cookies y otros datos de sitios.</li>
        <li><strong>Firefox:</strong> Ajustes → Privacidad y seguridad → Cookies y datos del sitio → Gestionar datos.</li>
        <li><strong>Safari:</strong> Ajustes → Privacidad → Gestionar datos de sitios web.</li>
        <li><strong>Edge:</strong> Configuración → Cookies y permisos del sitio → Administrar y eliminar cookies y datos del sitio.</li>
      </ul>

      <h2>4. Más información</h2>
      <p>Consulta la <a routerLink="/privacidad">Política de privacidad</a> o escribe a <a href="mailto:marinbalaguer@gmail.com">marinbalaguer@gmail.com</a>.</p>
    </app-legal-page>
  `
})
export class CookiesComponent {}
