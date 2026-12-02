# BattleTrack

Aplicación web para organizar **torneos y ligas de freestyle**: crea los cruces, marca los ganadores, lleva la clasificación y guarda una base de datos de freestylers. Está pensada primero para móvil y funciona también en ordenador.

No necesita servidor ni instalación: es HTML, CSS y JavaScript puro, y todo se guarda en el navegador.

## Qué puede hacer

### Formatos de competición

- **Torneo (eliminatoria):** cruces al azar por fases hasta la final. Al ganar la final aparece el ganador.
- **Liga:** todos contra todos por jornadas. Tú eliges cuántas (de 1 a 30) y, al terminar cada jornada, se muestra la tabla de puntos.

### Modalidades

- **Individual**, **parejas** o **tríos**.
- En parejas y tríos, los equipos se pueden formar de tres maneras:
  - **Manual:** escribes tú los nombres de cada equipo.
  - **Al azar:** escribes a todos los freestylers y la app sortea los equipos.
  - **Equilibrado (para mancos):** eliges el nivel de cada freestyler (de 1 a 7) y los equipos salen al azar con la suma de niveles lo más igualada posible.
- Tras el sorteo puedes volver a sortear tantas veces como quieras antes de empezar.

### Repesca (solo en torneo)

Cuando en una fase sobra un participante hay dos opciones:

- **Eliminación directa:** el sobrante pasa directo a la siguiente fase.
- **Con repesca:** el sobrante espera y, al terminar la fase, se juega la plaza en un combate contra un eliminado de esa misma fase elegido al azar.

### Réplica y puntos (liga)

En cada combate de liga puedes marcar una victoria directa o pulsar **Réplica**, que abre una ventana para elegir quién gana (no hay empates en freestyle).

| Resultado | Puntos |
|---|---|
| Victoria directa | 3 |
| Victoria en réplica | 2 |
| Derrota | 0 |

La clasificación se ordena por puntos y, si hay empate, por número de victorias directas. Si dos participantes siguen igualados al final de la liga, se muestra «Empate en cabeza».

Si hay un número impar de participantes, uno descansa en cada jornada.

### Base de datos de freestylers

Se abre desde el menú de **ajustes** (el círculo de arriba a la izquierda).

- Cada ficha tiene **foto**, **nombre** (obligatorio), **estilo** (Metriquero, Agresivo, Libre, Flow o Humor) y **parque** de origen. Los parques se registran al crear una ficha y después aparecen en un desplegable.
- No puede haber dos freestylers con el mismo nombre.
- **Editar:** con el botón del lápiz o tocando la tarjeta.
- **Eliminar:** con la papelera (pide confirmación) o desde la propia ficha.
- **Filtros:** buscador por nombre, por estilo, por parque y orden A-Z, Z-A o recientes.
- Al crear un torneo, los nombres de la base de datos aparecen en el desplegable de cada casilla.

### Otros detalles

- **Modo claro y modo oscuro** desde el menú de ajustes. Se recuerda la elección.
- Al escribir nombres en un torneo, la app propone los usados anteriormente y avisa si repites alguno.
- Menú de redes sociales en la esquina superior derecha.

## Cómo ejecutarlo

1. Descarga o clona el proyecto.
2. Abre la carpeta en **Visual Studio Code** e instala la extensión **Live Server**.
3. Haz clic derecho en `index.html` y elige **Open with Live Server**.

También sirve cualquier servidor estático. Por ejemplo, desde la carpeta del proyecto:

```bash
python3 -m http.server 8000
```

y abre `http://localhost:8000`.

## Estructura del proyecto

```
├── index.html          Estructura de todas las pantallas
├── styles.css          Diseño, modo claro y oscuro, adaptación a móvil y PC
├── app.js              Navegación, torneo, liga, equipos e historial de nombres
├── logica.js           Lógica pura: cruces, repesca, calendario, puntos y sorteo de equipos
├── freestylers.js      Ajustes, modo claro/oscuro y base de datos de freestylers
└── imagenes/
    ├── perfil.jpg
    └── Imagen-fondo.png
```

`logica.js` no toca la pantalla, así que se puede probar con Node:

```js
const Logica = require('./logica.js');
```

## Dónde se guardan los datos

Todo se guarda en el **localStorage** del navegador de cada persona. No hay servidor ni cuentas.

| Clave | Contenido |
|---|---|
| `freestyle.freestylers` | Fichas de freestylers (la foto se guarda reducida a 192×192) |
| `freestyle.plazas` | Parques registrados |
| `freestyle.historial` | Nombres usados en torneos |
| `freestyle.tema` | Modo claro u oscuro |

Hay que tener en cuenta:

- Los datos son **por navegador y por dispositivo**: no se comparten entre móviles ni entre personas.
- Cada dirección web tiene sus propios datos. Lo guardado en `localhost` no aparece en la web publicada, y al revés.
- Se pierden si se borran los datos del sitio y no se guardan en ventanas de incógnito.
- El límite del navegador ronda los 5 MB.

## Publicar en GitHub Pages

1. Crea un repositorio en GitHub y sube **todos los archivos, incluida la carpeta `imagenes`**.
2. Entra en **Settings → Pages**.
3. En **Source** elige **Deploy from a branch**, la rama `main` y la carpeta `/ (root)`.
4. Guarda y espera uno o dos minutos. La web quedará en `https://TU-USUARIO.github.io/NOMBRE-DEL-REPOSITORIO/`.

Antes de subirlo, ten en cuenta:

- GitHub Pages distingue mayúsculas y minúsculas: `imagenes/Imagen-fondo.png` e `imagenes/perfil.jpg` tienen que llamarse exactamente así.
- Todas las rutas del proyecto son relativas, así que funciona dentro de la subcarpeta del repositorio.
- Las tipografías (Google Fonts) y la imagen del banner de la base de datos (Unsplash) se cargan desde internet.

## Tecnologías

- HTML, CSS y JavaScript sin librerías ni dependencias.
- Tipografías: Syne, Space Grotesk y JetBrains Mono.
- Almacenamiento: `localStorage`.

## Ideas para más adelante

- Copia de seguridad: exportar e importar la base de datos en un archivo.
- Base de datos en la nube para que todos vean los mismos freestylers.
- Torneos compartidos en tiempo real con códigos de sala.
- App Android (APK) empaquetando la web con Capacitor.
- Ranking de plazas (parques) a partir de los resultados.

## Autor

Creado por **Lopacio**.

- YouTube: [youtube.com/@Lopacio](https://www.youtube.com/@Lopacio/)
- Instagram: [@lopacio.prod](https://www.instagram.com/lopacio.prod)
- TikTok: [@lopacio.prod](https://www.tiktok.com/@lopacio.prod)
