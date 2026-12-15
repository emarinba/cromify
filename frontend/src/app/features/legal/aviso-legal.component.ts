import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LegalPageComponent } from './legal-page.component';

/** Aviso legal (art. 10 LSSI-CE). */
@Component({
  selector: 'app-aviso-legal',
  standalone: true,
  imports: [LegalPageComponent, RouterLink],
  template: `
    <app-legal-page heading="Aviso legal">
      <h2>1. Datos identificativos del titular</h2>
      <p>En cumplimiento del artículo 10 de la Ley 34/2002, de Servicios de la Sociedad de la Información y de Comercio Electrónico (LSSI-CE), se informa de que el sitio web <strong>Kromly</strong> es titularidad de:</p>
      <ul>
        <li><strong>Servicio / marca:</strong> Kromly</li>
        <li><strong>Titular:</strong> Emilio Luis Marín Balaguer</li>
        <li><strong>NIF:</strong> 73085029E</li>
        <li><strong>Domicilio:</strong> Calle Escultor Ramírez, 23, 7.º C, Zaragoza (España)</li>
        <li><strong>Correo electrónico de contacto:</strong> <a href="mailto:marinbalaguer@gmail.com">marinbalaguer@gmail.com</a></li>
      </ul>

      <h2>2. Objeto y ámbito de aplicación</h2>
      <p>Kromly es una plataforma web gratuita que permite organizar colecciones de cromos y tarjetas, gestionar las faltas y los repetidos, exportar listas y compartir enlaces públicos de solo lectura. Este aviso regula el acceso y el uso del sitio web y de sus funcionalidades.</p>

      <h2>3. Condiciones de uso y registro</h2>
      <ul>
        <li>El acceso a la parte pública es libre. Algunas funciones requieren crear una cuenta, para lo que hay que facilitar datos veraces y mantener la confidencialidad de las credenciales.</li>
        <li>El usuario se compromete a hacer un uso lícito, diligente y de buena fe del servicio, sin vulnerar derechos de terceros, sin intentar acceder a datos ajenos y sin perjudicar el funcionamiento de la plataforma.</li>
        <li>El titular podrá suspender o cancelar cuentas que incumplan estas condiciones.</li>
        <li>La información de la cuenta se trata conforme a la <a routerLink="/privacidad">Política de privacidad</a>.</li>
      </ul>

      <h2>4. Enlaces compartidos</h2>
      <p>El usuario puede activar voluntariamente un enlace público de solo lectura (<code>/c/:code</code>) de una de sus colecciones. Quien dispone del enlace puede ver el estado de los cromos de esa colección, sin acceder a datos de la cuenta. El usuario es el único responsable de decidir con quién comparte el enlace y puede desactivarlo en cualquier momento, con lo que deja de funcionar al instante.</p>

      <h2>5. Propiedad intelectual e industrial</h2>
      <p>Kromly es una herramienta independiente de gestión, creada por y para coleccionistas. El diseño, el código y los contenidos propios del sitio pertenecen a su titular, y no pueden reproducirse ni distribuirse sin autorización.</p>
      <p>Las marcas, los nombres de colecciones, los escudos, los nombres de equipos o jugadores y las imágenes de referencia pertenecen exclusivamente a sus respectivos titulares y editoriales. Se utilizan únicamente con fines identificativos y de catalogación personal, sin afiliación, patrocinio ni respaldo oficial. Si eres titular de algún derecho y quieres solicitar su revisión o retirada, escribe a <a href="mailto:marinbalaguer@gmail.com">marinbalaguer@gmail.com</a>.</p>

      <h2>6. Exclusión de garantías y disponibilidad</h2>
      <p>El servicio se ofrece «tal cual», de forma gratuita. El titular no garantiza su disponibilidad continuada ni la ausencia de errores, y podrá modificarlo, interrumpirlo o retirarlo por mantenimiento u otras causas. Los datos del catálogo pueden contener errores u omisiones. El titular no responde de los daños derivados de un uso indebido del servicio ni de interrupciones ajenas a su control, sin perjuicio de la responsabilidad que no pueda excluirse legalmente.</p>

      <h2>7. Enlaces externos</h2>
      <p>El sitio puede incluir enlaces a páginas de terceros. El titular no controla sus contenidos ni responde de ellos.</p>

      <h2>8. Legislación aplicable y jurisdicción</h2>
      <p>Este aviso se rige por la legislación española. Para cualquier controversia, las partes se someten a los juzgados y tribunales de Zaragoza, sin perjuicio de los derechos imperativos que correspondan a los consumidores y usuarios.</p>
    </app-legal-page>
  `
})
export class AvisoLegalComponent {}
