# Neuropsicología del Eje — Laberinto Studio

Aplicación web interactiva de generación y resolución de laberintos con todos sus parámetros editables en tiempo real. Diseñada como sitio estático sin dependencias de compilación ni servidor (*zero-build*), lista para desplegarse directamente en **Hostinger**.

## Modos y funcionalidades

- **3 modos de juego**:
  - **Jugar**: movimiento por teclado (`WASD` / flechas), arrastre con ratón o dedo, cruceta táctil adaptable y atajos rápidos (`R` reiniciar, `N` nuevo laberinto, `H` pista, `Z` deshacer paso).
  - **Auto-Resolver**: visualización paso a paso, pausa, avance manual e instantáneo de algoritmos de búsqueda con métricas de nodos explorados, longitud de ruta y tiempo de cómputo.
  - **Carrera vs IA**: compite en tiempo real contra el algoritmo seleccionado.
- **7 algoritmos de generación**: DFS Recursivo (*Backtracker*), Prim Aleatorizado, Kruskal Aleatorizado, Wilson (uniforme), División Recursiva, Árbol Binario y Sidewinder.
- **7 algoritmos de resolución (IA)**: A\* (Manhattan y Euclidiana), BFS, Dijkstra, DFS, Búsqueda Voraz (*Greedy*) y Seguidor de Pared (mano derecha con detección de ciclos).
- **Parámetros editables completos**:
  - *Laberinto*: tamaño (`5×5` a `80×80`), proporción cuadrada opcional, bucles/imperfección (`0%–50%`), semilla reproducible, 6 modos de Inicio/Meta y animación paso a paso.
  - *Juego*: niebla de guerra con radio de visión y memoria espacial, límite de tiempo, velocidad de repetición de tecla, deslizamiento automático en pasillos, rastro con borrado al retroceder, límite y longitud de pistas, cruceta táctil y efectos de sonido Web Audio.
  - *Estilo*: 5 temas curados (*Piedra y Pergamino*, *Jardín Botánico*, *Plano Técnico*, *Obsidiana y Ámbar*, *Terracota y Cal*), edición libre de los 9 colores, estilos de muro (`lines`, `blocks`, `relief`), grosor, redondez y escala.
  - *Herramientas sobre el lienzo*: editar muros internos con un clic y fijar Inicio/Meta personalizados.
  - *Exportar*: enlace compartible (`?cfg=...`), código `<iframe>` con `?embed=1`, descarga en **PNG** / **SVG** y respaldo **JSON**.

## Despliegue en Hostinger

### Opción 1: Despliegue directo por Git desde hPanel (recomendado)

1. En **hPanel** de Hostinger, abre **Avanzado → Git** (o **Websites → Manage → Git**).
2. Conecta este repositorio público (`https://github.com/clopezjimenez97-afk/neuropsicologia-del-eje-app.git`) indicando la rama `main`.
3. Define la ruta de instalación (`public_html` para el dominio principal o `public_html/laberinto` para una subcarpeta) y pulsa **Deploy** / **Desplegar**.
4. Cada vez que actualices el repositorio, Hostinger puede volver a desplegar con un clic o mediante webhook.

### Opción 2: Subida manual desde el Administrador de archivos

Descarga el repositorio como ZIP (o sube el contenido de la raíz donde se encuentran `index.html` y `.htaccess`) dentro de `public_html` o tu subcarpeta destino y extráelo directamente ahí.

### Opción 3: Incrustar en WordPress o Hostinger Website Builder (`<iframe>`)

Añade `?embed=1` a la URL publicada para ocultar la barra superior y mostrar el juego listo para incrustar:

```html
<iframe
  src="https://tudominio.com/laberinto/?embed=1"
  width="100%"
  height="680"
  style="border:0;border-radius:12px;"
  loading="lazy"
  title="Neuropsicología del Eje — Laberinto Studio">
</iframe>
```

Para más detalles de configuración y parámetros por URL, consulta [README-HOSTINGER.md](./README-HOSTINGER.md).
