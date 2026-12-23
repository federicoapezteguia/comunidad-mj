# Newsletter de Comunidad FAN Marcos Juárez

> **Todavía no está publicado.** La base está armada y probada, pero nada de
> esto se ve en el sitio ni está activo. Ver "Cómo encenderlo" acá abajo.

El alta de suscriptores la hace el sitio; la lista y los envíos viven en
**Resend**. Esta es la puesta en marcha y la rutina de cada envío.

## Cómo encenderlo

Son dos cosas, y conviene hacerlas en este orden: primero el endpoint, que no
se ve, y recién cuando esté probado el formulario, que sí se ve.

**1. Poner el endpoint en servicio.** Mover el archivo a la carpeta que se
publica:

```bash
git mv api-pendiente-suscribir.php public/api/suscribir.php
```

Está afuera a propósito: todo lo que vive en `public/` se sube al hosting en
el primer deploy. Sin credenciales el endpoint responde 503 y no rompe nada,
pero mientras no se use no tiene sentido tenerlo arriba.

**2. Mostrar el formulario.** El componente existe y está terminado; solo
falta llamarlo. En la portada (`src/pages/index.astro`), importarlo y
ponerlo antes de cerrar:

```astro
import Newsletter from '../components/Newsletter.astro';
...
  <div class="wrap bloque">
    <Newsletter />
  </div>
</Base>
```

Y al final de cada nota (`src/pages/[seccion]/[nota].astro`), después del
último `<Compartir />` y antes de cerrar el `</article>`:

```astro
import Newsletter from '../../components/Newsletter.astro';
...
      <Newsletter
        variante="tarjeta"
        titulo="¿Te sirvió esta nota?"
        texto="Suscribite y te mandamos lo de Marcos Juárez y la zona a tu correo."
      />
```

Conviene no mostrar el formulario antes de haber hecho la puesta en marcha de
Resend: si alguien se anota y el alta falla, ese lector no vuelve a intentarlo.

## Por qué Resend y por qué Broadcasts

Resend tiene dos productos con límites distintos, y conviene no confundirlos:

| | Para qué | Límite del plan gratuito |
|---|---|---|
| **Emails** (`/emails`) | Correos sueltos: el formulario de contacto, un aviso | 3.000 por mes, **tope de 100 por día** |
| **Broadcasts** | El newsletter | **Envíos ilimitados a hasta 1.000 contactos** |

El newsletter va **siempre por Broadcasts**. Si se mandara por la API de
correos sueltos, cada suscriptor consumiría un envío y con 100 suscriptores
se agotaría el cupo diario en un solo envío.

El techo real del plan gratuito son los **1.000 contactos**. Pasado eso se
pueden seguir sumando suscriptores, pero no se puede enviar hasta pasar a un
plan pago. Con 1.000 suscriptores en Marcos Juárez ya estaríamos muy bien.

## Puesta en marcha (una sola vez)

### 1. Verificar el dominio

En Resend, **Domains → Add Domain** y cargar `comunidadfanmj.com.ar`. Resend
devuelve unos registros DNS (DKIM, SPF y conviene sumar DMARC).

Esos registros se cargan en **Cloudflare**, que es donde ahora están los DNS.
Importante: van con la **nube gris**, no naranja. El proxy solo entiende
tráfico web y rompe los registros de correo.

Sin este paso los envíos salen con el remitente de prueba de Resend y caen
en spam.

### 2. Crear la audiencia

**Audiences → Create Audience**. Un nombre cualquiera, por ejemplo
"Suscriptores del sitio". Copiar el **id** que queda en la URL o en la ficha:
es un UUID largo.

### 3. Crear la API key

**API Keys → Create API Key**, con permiso de envío. Se muestra **una sola
vez**: copiarla en ese momento.

### 4. Subir el archivo de credenciales

Tomar `resend.php.ejemplo` de la raíz del repositorio, completarlo con la key
y el id de audiencia, y subirlo por FTP como:

```
/comunidad-mj-secretos/resend.php
```

Esa carpeta es **hermana** de la raíz web, no está adentro: así no se puede
pedir por HTTP ni la pisa el deploy. Si el hosting no deja salir de la raíz,
la alternativa es `/comunidadfanmj.com.ar/api/.resend.php`.

**Esa clave nunca va al repositorio**, que es público. El `.gitignore` ya
bloquea los dos nombres posibles.

### 5. Probar

Cargar un correo propio en el formulario del sitio y verificar que aparezca
en la audiencia de Resend.

## Rutina de cada envío

### 1. Armar el contenido

```bash
node scripts/armar-newsletter.mjs            # últimos 7 días
node scripts/armar-newsletter.mjs --dias 1   # el día anterior
```

Opciones:

- `--dias N` — qué período abarca.
- `--principales N` — cuántas notas van desarrolladas, con bajada. El resto
  queda como lista de títulos. Por defecto 5.
- `--solo-locales` — deja afuera las secciones de Córdoba y nacionales.

Deja dos archivos en `newsletter/`: el HTML y el texto plano. Imprime además
un **asunto sugerido**, que es el título de la nota más importante, y una
prelínea. Un asunto con la noticia adentro rinde mucho más en la bandeja que
"Newsletter del 23 de diciembre".

Las notas se ordenan poniendo primero las destacadas y, dentro de cada grupo,
de la más nueva a la más vieja. Las notas con fecha futura quedan afuera,
igual que en el sitio.

### 2. Enviar

En Resend, **Broadcasts → Create Broadcast**, elegir la audiencia, pegar el
HTML y el texto plano, poner el asunto y mandar una prueba a uno mismo antes
de enviar a todos.

El HTML trae `{{{RESEND_UNSUBSCRIBE_URL}}}` en el pie. Resend lo reemplaza
por el enlace de baja de cada persona. **No hay que tocarlo ni sacarlo**: el
enlace de baja es obligatorio y sin él los envíos terminan marcados como spam.

## Decisiones que están tomadas en el código

- **Email en tablas y con estilos en línea.** Gmail borra la hoja de estilos
  y Outlook no entiende flex ni grid. Por eso el HTML es más feo por dentro
  de lo que sería una página.
- **Sin imágenes.** Muchos clientes las bloquean por defecto, y un newsletter
  que se ve roto sin imágenes es peor que uno que no las usa. Si más adelante
  se quieren agregar, hay que subirlas a un lugar público y dejar el `alt`
  bien escrito.
- **Texto plano además del HTML.** Mejora la entrega en bandeja y es lo que
  leen quienes tienen las imágenes o el HTML desactivados.
- **El alta no guarda nada en el hosting.** La lista vive en Resend. El sitio
  solo hace de puente, con un límite de 5 altas por IP por hora y un campo
  trampa para robots.
- **Si el contacto ya existía, se responde que salió bien.** No tiene sentido
  avisarle a alguien que ya estaba anotado.

## Qué falta decidir

- **Frecuencia.** El código no la fija: la define con qué `--dias` se corre.
  Arrancar semanal es lo más sostenible; si después se quiere diario, es
  cambiar un número.
- **Dónde más poner el formulario.** Hoy está en la portada y al final de
  cada nota.
- **Remitente.** Definir con qué dirección sale, por ejemplo
  `newsletter@comunidadfanmj.com.ar`, y que esa casilla exista o al menos no
  rebote.
