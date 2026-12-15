import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LegalPageComponent } from './legal-page.component';

/** Política de privacidad (RGPD y LOPDGDD). */
@Component({
  selector: 'app-privacidad',
  standalone: true,
  imports: [LegalPageComponent, RouterLink],
  template: `
    <app-legal-page heading="Política de privacidad">
      <h2>1. Responsable del tratamiento</h2>
      <ul>
        <li><strong>Responsable:</strong> Emilio Luis Marín Balaguer</li>
        <li><strong>NIF:</strong> 73085029E</li>
        <li><strong>Domicilio:</strong> Calle Escultor Ramírez, 23, 7.º C, Zaragoza (España)</li>
        <li><strong>Contacto:</strong> <a href="mailto:marinbalaguer@gmail.com">marinbalaguer@gmail.com</a></li>
      </ul>

      <h2>2. Datos personales que tratamos</h2>
      <ul>
        <li>Correo electrónico, identificador de cuenta y credenciales cifradas.</li>
        <li>Datos de perfil asociados al proveedor de inicio de sesión elegido (correo y contraseña, o autenticación federada).</li>
        <li>El inventario de tus colecciones y cromos (los que tienes, repetidos y cambiados).</li>
        <li>Los códigos de los enlaces compartidos públicos que decidas activar.</li>
      </ul>

      <h2>3. Finalidades y base jurídica</h2>
      <ul>
        <li><strong>Prestar el servicio y gestionar tu cuenta</strong> — ejecución de un contrato (art. 6.1.b RGPD).</li>
        <li><strong>Seguridad, prevención de abusos y mantenimiento técnico</strong> — interés legítimo (art. 6.1.f RGPD).</li>
        <li><strong>Atender sugerencias o contactos voluntarios</strong> — consentimiento (art. 6.1.a RGPD), que puedes retirar cuando quieras.</li>
      </ul>
      <p>No elaboramos perfiles comerciales ni vendemos datos a terceros.</p>

      <h2>4. Plazo de conservación</h2>
      <p>Conservamos tus datos mientras mantengas la cuenta activa. Si te das de baja o solicitas la supresión, los eliminaremos de forma definitiva en un plazo máximo de 30 días, salvo obligación legal de conservarlos.</p>

      <h2>5. Encargados del tratamiento y transferencias internacionales</h2>
      <p>Para prestar el servicio recurrimos a los siguientes proveedores:</p>
      <ul>
        <li><strong>Vercel Inc.</strong> — alojamiento web.</li>
        <li><strong>Supabase Inc.</strong> — base de datos y autenticación.</li>
      </ul>
      <p>Cuando estos proveedores traten datos fuera del Espacio Económico Europeo, la transferencia se ampara en cláusulas contractuales tipo (CCT) y en marcos reconocidos por la Comisión Europea, para garantizar un nivel adecuado de protección.</p>

      <h2>6. Tus derechos</h2>
      <p>Puedes ejercer tus derechos de acceso, rectificación, supresión, oposición, limitación del tratamiento y portabilidad enviando una solicitud a <a href="mailto:marinbalaguer@gmail.com">marinbalaguer@gmail.com</a>, indicando el derecho que ejerces y el correo de tu cuenta. Además, puedes eliminar tu cuenta y todos tus datos directamente en cualquier momento desde <strong>Perfil → Eliminar cuenta</strong>, sin necesidad de solicitarlo por correo. Si consideras que no hemos tratado tus datos correctamente, puedes reclamar ante la Agencia Española de Protección de Datos (AEPD, <a href="https://www.aepd.es" target="_blank" rel="noopener noreferrer">www.aepd.es</a>).</p>

      <h2>7. Más información</h2>
      <p>Consulta también el <a routerLink="/aviso-legal">Aviso legal</a> y la <a routerLink="/cookies">Política de cookies</a>.</p>
    </app-legal-page>
  `
})
export class PrivacidadComponent {}
