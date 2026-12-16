/**
 * Avisa qué notas recientes no tienen anotada la fuente.
 *
 * El campo `fuente` es de uso interno: no se publica en ningún lado. Está para
 * que cualquier revisión posterior pueda comparar la nota con el material del
 * que salió, y comprobar que la redacción es propia (ver REDACCION.md).
 *
 * Sin ese dato la revisión se vuelve imposible: en diciembre de 2026 quedaron
 * dos notas que no se pudieron auditar porque nadie recordaba de dónde habían
 * salido y los medios locales no estaban indexados en los buscadores.
 *
 *   node scripts/revisar-fuentes.mjs          → avisa (no corta el build)
 *   node scripts/revisar-fuentes.mjs --cortar → sale con error si falta alguna
 */
import { readdirSync, readFileSync } from 'node:fs';

// El campo se incorporó el 14 de diciembre de 2026. Las notas anteriores no se
// reclaman: en su momento no existía y reconstruirlas ya no es posible.
const DESDE = '2026-12-14';
const CARPETA = 'src/content/notas';

const limite = new Date(`${DESDE}T00:00:00-03:00`).getTime();
const sinFuente = [];

for (const archivo of readdirSync(CARPETA)) {
  if (!archivo.endsWith('.md') || archivo.startsWith('_')) continue;

  const texto = readFileSync(`${CARPETA}/${archivo}`, 'utf-8');
  const frente = texto.split(/^---$/m)[1] ?? '';

  const fecha = frente.match(/^fecha:\s*["']?([\dT:+-]{10,})/m)?.[1];
  if (!fecha || new Date(fecha).getTime() < limite) continue;

  // Acepta `fuente: [...]` en una línea o la lista con guiones debajo.
  const enLinea = frente.match(/^fuente:\s*\[([^\]]*)\]/m);
  const enLista = frente.match(/^fuente:\s*\n(\s+-\s+\S[^\n]*\n?)+/m);
  const tiene = (enLinea && enLinea[1].trim() !== '') || Boolean(enLista);

  if (!tiene) sinFuente.push({ archivo, fecha: fecha.slice(0, 10) });
}

if (sinFuente.length === 0) {
  console.log(`Fuentes: todas las notas desde el ${DESDE} la tienen anotada.`);
  process.exit(0);
}

console.log(`\nNotas desde el ${DESDE} sin fuente anotada (${sinFuente.length}):\n`);
for (const n of sinFuente.sort((a, b) => b.fecha.localeCompare(a.fecha))) {
  console.log(`  ${n.fecha}  ${n.archivo}`);
}
console.log(`
Agregá el campo al frontmatter antes de publicar, por ejemplo:

  fuente: ["https://ejemplo.com/la-nota-original"]
  fuente: ["parte de prensa del municipio"]
  fuente: ["entrevista propia"]
`);

if (process.argv.includes('--cortar')) process.exit(1);
