# Inglés desde 0

Libro web para aprender inglés desde el español: 5.323 entradas de vocabulario, frases y gramática, organizadas por uso diario, con ejemplos traducidos y audio.

## Qué incluye

- **Formato de libro.** Cubierta, índice con números de página y páginas que se pasan: dobles en computadora y sencillas en el celular.
- **Pronunciación escrita con letras del español**, donde la sílaba fuerte se ve más ancha y más negra.
- **Audio en inglés americano**, normal o lento, con las voces del dispositivo.
- **Buscador** en inglés y en español, que también mira dentro de los ejemplos.
- **Repaso con tarjetas**, por capítulo o con las palabras que marques.
- **Modo estudio**, que tapa las traducciones hasta que las tocas.
- **Notas, cambios y palabras propias**, con copia de seguridad descargable.
- **Lectura sin conexión** después de la primera visita, cuando se abre desde una dirección `https`.

## Abrirlo

Haz doble clic en `index.html`. No hay que instalar nada.

Para verlo como en internet, con lectura sin conexión, usa un servidor local y abre `http://localhost:4173`:

```
python -m http.server 4173
```

## Publicarlo con GitHub Pages

En el repositorio: **Settings → Pages → Deploy from a branch → `main` / `(root)`**. Con una cuenta gratuita de GitHub, el repositorio tiene que ser público.

En el iPhone, abre la dirección en Safari, toca **Compartir** y luego **Añadir a pantalla de inicio**.

## Actualizar el contenido

El texto sale del libro original en un solo archivo HTML. Cuando tengas una versión nueva:

```
python herramientas/convertir.py "ruta/Ingles_desde_0.html"
```

Esto vuelve a crear la carpeta `datos/`. Las notas y el repaso se guardan por capítulo y número de entrada, así que conviene añadir las entradas nuevas al final de cada capítulo.

## Dónde está cada cosa

| Ruta | Contenido |
| --- | --- |
| `index.html` | Estructura de la página e iconos |
| `css/estilos.css` | Diseño, tema claro y oscuro |
| `js/libro.js` | Carga de capítulos y datos guardados en el navegador |
| `js/audio.js` | Lectura en voz alta |
| `js/app.js` | Páginas, índice, buscador, repaso, notas y ajustes |
| `datos/` | Un archivo por capítulo, generado por `convertir.py` |
| `sw.js` | Lectura sin conexión |

## Privacidad

El progreso, las notas y las palabras propias se quedan en el navegador de cada persona. La página no envía esos datos a ningún servidor. Las tipografías se cargan desde Google Fonts.
