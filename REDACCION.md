# Criterio de redacción

Reglas obligatorias para el escaneo de noticias y la redacción de notas.
Se aplican a todas las notas, sin excepción.

## El problema que estas reglas evitan

El 15 de diciembre de 2026 se detectó que una nota publicada conservaba casi
intacto el título de la fuente: donde el original decía "La auditoría comenzó y
los resultados finales estarían en marzo", la nota decía "La auditoría del
municipio ya empezó y los resultados llegarían en marzo". Al revisar el resto
apareció el mismo patrón en otras cinco notas: el título y la bajada mantenían
el esqueleto del original con sinónimos encima.

Eso no es redacción propia. Es una copia con maquillaje, y expone al sitio a un
reclamo y a perder credibilidad frente al lector y frente a los colegas de la
zona.

## La regla de fondo

**De la fuente se toman los hechos. Nunca la forma.**

Los hechos no son de nadie: fechas, nombres, cifras, lugares, qué dijo quién.
La forma sí es de quien la escribió: el título, el orden de los párrafos, los
subtítulos, las imágenes del lenguaje, la manera de encadenar la información.

## Cómo se trabaja una nota

1. **Leer la fuente y cerrarla.** Anotar aparte solo los datos duros: qué pasó,
   dónde, cuándo, quién, cuánto. Si hay una frase textual que vale la pena, se
   anota entre comillas y se marca como cita.
2. **Decidir el ángulo propio antes de escribir.** ¿Cuál es el dato más útil
   para el vecino de Marcos Juárez? Muchas veces no es el que eligió la fuente.
   Ese dato va al título y al primer párrafo.
3. **Escribir sin la fuente a la vista.** Si hay que volver a mirarla, es para
   chequear un dato, no para ver cómo lo contaron.
4. **Armar los subtítulos según la estructura propia**, no según la de la
   fuente.

## Chequeo obligatorio antes de publicar

Para cada nota, comparar con la fuente y responder:

- ¿El título comparte el esqueleto con el de la fuente? Si al cambiar dos o tres
  palabras se llega del uno al otro, hay que rehacerlo.
- ¿La bajada sigue el mismo orden de ideas y las mismas construcciones?
- ¿Los subtítulos dicen lo mismo con otras palabras? ("Qué pasa si empatan"
  frente a "Qué pasa si terminan empatados" no es una reescritura.)
- ¿Hay alguna frase de más de seis palabras seguidas igual a la del original,
  fuera de una cita entre comillas?
- ¿Los párrafos avanzan en el mismo orden que los de la fuente?

Si alguna respuesta es que sí, la nota no sale: se reescribe.

## Citas

Las declaraciones textuales van entre comillas y se atribuyen a quien las dijo.
Nunca se atribuyen a un medio ni se enlaza a la fuente: el sitio no menciona
otros medios. Si la única manera de contar algo es reproduciendo la redacción
ajena, se cuenta de otra forma o no se cuenta.

Las entrevistas propias son la excepción feliz: ahí las citas son nuestras y se
pueden usar con libertad.

## Chequeo de fechas

Antes de redactar, confirmar que el hecho es reciente. Los agregadores mezclan
notas viejas con nuevas y ya hubo dos casos de material de años anteriores que
llegó a la mesa de edición como si fuera del día. Si no se puede fechar con
certeza, no se publica.

## Anotar siempre la fuente

Toda nota lleva en el frontmatter el campo `fuente`, con el enlace del material
del que salió. Es de uso interno: no se muestra en el sitio, ni en el RSS, ni en
los sitemaps. Está para que cualquier revisión posterior pueda comparar la nota
con el original.

```yaml
fuente: ["https://ejemplo.com/la-nota-original"]
fuente: ["parte de prensa del municipio"]
fuente: ["entrevista propia"]
```

Si hubo más de una fuente, van todas. Si no hubo enlace, se describe de dónde
vino la información con esas mismas palabras.

Para ver qué notas recientes quedaron sin el dato:

```
node scripts/revisar-fuentes.mjs
```

## Qué hacer cuando no se puede verificar

Si no se consigue el texto original de una nota ya publicada, se avisa y se
pide el enlace, en lugar de dar por buena la redacción.
