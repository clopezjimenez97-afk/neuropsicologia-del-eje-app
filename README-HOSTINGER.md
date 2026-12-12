# Despliegue de Laberinto Studio en Hostinger

Este paquete contiene un sitio web estático 100% compatible con cualquier plan de **Hostinger** (Shared Hosting, Cloud, WordPress o Hostinger Website Builder). No requiere Node.js, compilación ni base de datos.

## 1. Subir a tu página principal o subcarpeta en Hostinger (hPanel)

1. Inicia sesión en **hPanel** de Hostinger y abre **Administrador de archivos** (*File Manager*).
2. Entra en la carpeta `public_html` (para tu dominio principal) o crea una subcarpeta como `public_html/laberinto`.
3. Sube el archivo `laberinto-hostinger.zip` y haz clic derecho → **Extract** (Extraer) en `.` para que `index.html`, `.htaccess`, `favicon.svg`, `css/` y `js/` queden directamente dentro de esa carpeta.
4. Abre tu dominio en el navegador (`https://tudominio.com/` o `https://tudominio.com/laberinto/`).

> **Nota sobre `.htaccess`:** Incluye compresión GZIP, tipos MIME y cabeceras de caché seguras, sin bloquear `<iframe>`.

---

## 2. Incrustar dentro de WordPress o Hostinger Website Builder (`<iframe>`)

Puedes publicar el juego en una subcarpeta (por ejemplo `https://tudominio.com/laberinto/`) e incrustarlo en cualquier página o entrada mediante un bloque HTML con `?embed=1`:

```html
<iframe
  src="https://tudominio.com/laberinto/?embed=1"
  width="100%"
  height="680"
  style="border:0;border-radius:12px;"
  loading="lazy"
  title="Laberinto Studio">
</iframe>
```

También puedes generar automáticamente el enlace y el código `<iframe>` con tus parámetros personalizados desde la pestaña **Exportar** dentro del propio juego.

### Parámetros rápidos por URL

Puedes combinar `?embed=1` o `?cfg=...` con parámetros legibles:
- `cols` y `rows` (`5`–`80`)
- `generator` (`backtracker`, `prim`, `kruskal`, `wilson`, `division`, `binary`, `sidewinder`)
- `braid` (`0`–`50`)
- `seed` (cualquier texto)
- `mode` (`play`, `solve`, `race`)
- `solver` (`astar_manhattan`, `astar_euclidean`, `bfs`, `dijkstra`, `dfs`, `greedy`, `wall_follower`)
- `theme` (`parchment`, `botanical`, `blueprint`, `obsidian`, `terracotta`)
- `style` (`lines`, `blocks`, `relief`)
- `fog` (`1` o `0`)

Ejemplo:
`https://tudominio.com/laberinto/?embed=1&cols=25&rows=25&theme=blueprint&mode=solve&solver=bfs`

---

## 3. Cambiar los parámetros por defecto en el código

Si deseas fijar tu propia configuración inicial para todos los visitantes que abran tu web por primera vez, edita el objeto `DEFAULT_CONFIG` en el archivo `js/config.js`.
