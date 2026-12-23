/**
 * Arma el newsletter a partir de las notas publicadas en los últimos días.
 *
 * Genera dos archivos en newsletter/: uno HTML para pegar en el editor de
 * Resend y uno de texto plano, que es el que leen quienes tienen las imágenes
 * desactivadas y el que mejora la entrega en bandeja.
 *
 *   node scripts/armar-newsletter.mjs                 → últimos 7 días
 *   node scripts/armar-newsletter.mjs --dias 1        → el día anterior
 *   node scripts/armar-newsletter.mjs --principales 4 → cuántas van con foto
 *   node scripts/armar-newsletter.mjs --solo-locales  → deja afuera cordoba y nacionales
 *
 * No manda nada: solo arma el contenido. El envío se hace desde Resend
 * (ver NEWSLETTER.md).
 */
import { readdirSync, readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';

const CARPETA = 'src/content/notas';
const SALIDA = 'newsletter';
const SITIO = 'https://www.comunidadfanmj.com.ar';
const SECCIONES_LOCALES = new Set(['marcos-juarez', 'region']);

// ----------------------------------------------------------- argumentos
const args = process.argv.slice(2);
const leer = (nombre, pordefecto) => {
  const i = args.indexOf(nombre);
  if (i === -1 || !args[i + 1]) return pordefecto;
  const n = Number(args[i + 1]);
  return Number.isFinite(n) ? n : pordefecto;
};
const DIAS = leer('--dias', 7);
const PRINCIPALES = leer('--principales', 5);
const SOLO_LOCALES = args.includes('--solo-locales');

// ------------------------------------------------------------- frontmatter
/** Parser mínimo: alcanza para los campos planos y las listas con guion. */
function frontmatter(texto) {
  const m = texto.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) return null;
  const datos = {};
  let clave = null;
  for (const linea of m[1].split(/\r?\n/)) {
    const lista = linea.match(/^\s+-\s+(.*)$/);
    if (lista && clave) {
      if (!Array.isArray(datos[clave])) datos[clave] = [];
      datos[clave].push(quitarComillas(lista[1]));
      continue;
    }
    const campo = linea.match(/^([a-zA-Z_]+):\s*(.*)$/);
    if (campo) {
      clave = campo[1];
      datos[clave] = campo[2] === '' ? [] : quitarComillas(campo[2]);
    }
  }
  return { datos, cuerpo: m[2] };
}
const quitarComillas = (v) => v.trim().replace(/^["'](.*)["']$/s, '$1');

const escapar = (s = '') =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// --------------------------------------------------------------- notas
const ahora = new Date();
const desde = new Date(ahora.getTime() - DIAS * 86400000);

const notas = [];
for (const archivo of readdirSync(CARPETA)) {
  if (!archivo.endsWith('.md')) continue;
  const fm = frontmatter(readFileSync(`${CARPETA}/${archivo}`, 'utf-8'));
  if (!fm) continue;
  const { datos } = fm;
  if (!datos.fecha || !datos.titulo || !datos.seccion) continue;

  const fecha = new Date(datos.fecha);
  if (Number.isNaN(fecha.getTime())) continue;
  // Las notas con fecha futura no están publicadas todavía: el sitio las esconde.
  if (fecha > ahora || fecha < desde) continue;
  if (SOLO_LOCALES && !SECCIONES_LOCALES.has(datos.seccion)) continue;

  notas.push({
    titulo: datos.titulo,
    bajada: datos.bajada || '',
    seccion: datos.seccion,
    destacada: String(datos.destacada) === 'true',
    fecha,
    url: `${SITIO}/${datos.seccion}/${archivo.replace(/\.md$/, '')}/`,
  });
}

if (notas.length === 0) {
  console.error(`No hay notas publicadas en los últimos ${DIAS} días. No se generó nada.`);
  process.exit(1);
}

// Primero las destacadas, y dentro de cada grupo, de la más nueva a la más vieja.
notas.sort((a, b) => (b.destacada - a.destacada) || (b.fecha - a.fecha));
const principales = notas.slice(0, PRINCIPALES);
const resto = notas.slice(PRINCIPALES);

// ---------------------------------------------------------------- fechas
const fmtFecha = new Intl.DateTimeFormat('es-AR', {
  day: 'numeric', month: 'long', timeZone: 'America/Argentina/Cordoba',
});
const periodo = DIAS === 1
  ? `Lo del ${fmtFecha.format(principales[0].fecha)}`
  : `Del ${fmtFecha.format(desde)} al ${fmtFecha.format(ahora)}`;

// ------------------------------------------------------------------ HTML
// Correo: tablas y estilos en línea. Gmail borra la hoja de estilos y
// Outlook no entiende flex ni grid, así que no se usan.
const V = '#2d005d', FUCSIA = '#ff00ff', AMARILLO = '#ffcc33', LILA = '#e9ddf5', TEXTO = '#16131c';

const bloquePrincipal = (n) => `
          <tr>
            <td style="padding:0 0 26px;">
              <a href="${escapar(n.url)}" style="color:${V};text-decoration:none;">
                <span style="display:block;font-size:20px;line-height:1.25;font-weight:800;color:${V};">${escapar(n.titulo)}</span>
              </a>
              ${n.bajada ? `<span style="display:block;margin-top:7px;font-size:15px;line-height:1.55;color:#4a4a55;">${escapar(n.bajada)}</span>` : ''}
              <a href="${escapar(n.url)}" style="display:inline-block;margin-top:10px;font-size:14px;font-weight:700;color:${V};text-decoration:underline;">Leer la nota</a>
            </td>
          </tr>`;

const bloqueBreve = (n) => `
            <tr>
              <td style="padding:0 0 12px;font-size:15px;line-height:1.5;">
                <a href="${escapar(n.url)}" style="color:${V};text-decoration:none;font-weight:700;">${escapar(n.titulo)}</a>
              </td>
            </tr>`;

const html = `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Comunidad FAN Marcos Juárez</title>
</head>
<body style="margin:0;padding:0;background:#f4f1f8;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapar(principales[0].titulo)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f4f1f8;">
    <tr>
      <td align="center" style="padding:24px 12px;">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:100%;background:#ffffff;border-radius:8px;overflow:hidden;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;">

          <tr>
            <td style="background:${V};border-bottom:5px solid ${FUCSIA};padding:26px 30px;">
              <span style="display:block;font-size:21px;font-weight:800;color:#ffffff;letter-spacing:0.3px;">COMUNIDAD FAN</span>
              <span style="display:block;margin-top:3px;font-size:13px;color:${AMARILLO};font-weight:700;">MARCOS JUÁREZ</span>
            </td>
          </tr>

          <tr>
            <td style="padding:26px 30px 6px;">
              <span style="display:block;font-size:13px;font-weight:700;color:#8a7fa0;">${escapar(periodo)}</span>
            </td>
          </tr>

          <tr>
            <td style="padding:14px 30px 0;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
${principales.map(bloquePrincipal).join('')}
              </table>
            </td>
          </tr>
${resto.length ? `
          <tr>
            <td style="padding:6px 30px 0;">
              <div style="border-top:1px solid ${LILA};padding-top:20px;">
                <span style="display:block;font-size:13px;font-weight:800;color:${V};text-transform:uppercase;letter-spacing:0.6px;padding-bottom:14px;">También publicamos</span>
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
${resto.map(bloqueBreve).join('')}
                </table>
              </div>
            </td>
          </tr>` : ''}

          <tr>
            <td style="padding:28px 30px 30px;">
              <a href="${SITIO}/" style="display:inline-block;background:${AMARILLO};color:#1e0040;font-size:15px;font-weight:800;text-decoration:none;padding:13px 24px;border-radius:8px;">Ver todo en el sitio</a>
            </td>
          </tr>

          <tr>
            <td style="background:${V};padding:22px 30px;">
              <span style="display:block;font-size:13px;line-height:1.6;color:${LILA};">
                Comunidad FAN Marcos Juárez · FM 99.9<br />
                Recibís este correo porque te suscribiste en nuestro sitio.
              </span>
              <span style="display:block;margin-top:12px;font-size:13px;">
                <a href="{{{RESEND_UNSUBSCRIBE_URL}}}" style="color:${AMARILLO};text-decoration:underline;">Darme de baja</a>
              </span>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
`;

// ------------------------------------------------------------------ texto
const texto = [
  'COMUNIDAD FAN MARCOS JUÁREZ',
  periodo,
  '',
  ...principales.flatMap((n) => [n.titulo, n.bajada, n.url, '']),
  ...(resto.length ? ['TAMBIÉN PUBLICAMOS', '', ...resto.flatMap((n) => [`- ${n.titulo}`, `  ${n.url}`])] : []),
  '',
  `Ver todo: ${SITIO}/`,
  '',
  'Recibís este correo porque te suscribiste en nuestro sitio.',
  'Para darte de baja: {{{RESEND_UNSUBSCRIBE_URL}}}',
].filter((l) => l !== undefined).join('\n');

// ----------------------------------------------------------------- salida
if (!existsSync(SALIDA)) mkdirSync(SALIDA, { recursive: true });
const sello = ahora.toISOString().slice(0, 10);
writeFileSync(`${SALIDA}/${sello}.html`, html);
writeFileSync(`${SALIDA}/${sello}.txt`, texto);

// Un asunto que no sea "Newsletter del 23/12": el título de la nota más
// importante rinde mucho más en la bandeja de entrada.
const asunto = principales[0].titulo.length > 72
  ? principales[0].titulo.slice(0, 69).trimEnd() + '…'
  : principales[0].titulo;

console.log(`Newsletter armado con ${notas.length} notas de los últimos ${DIAS} días.`);
console.log(`  ${SALIDA}/${sello}.html`);
console.log(`  ${SALIDA}/${sello}.txt`);
console.log('');
console.log(`Asunto sugerido: ${asunto}`);
console.log(`Prelínea sugerida: ${principales[0].bajada.slice(0, 110)}`);
