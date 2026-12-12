(function (root) {
  'use strict';

  const mazeMod = root.Laberinto && root.Laberinto.maze
    ? root.Laberinto.maze
    : (typeof require === 'function' ? require('./maze.js') : null);

  const N = mazeMod.N;
  const E = mazeMod.E;
  const S = mazeMod.S;
  const W = mazeMod.W;

  function computeLayout(maze, cfg, containerWidth, containerHeight) {
    const cols = maze.cols;
    const rows = maze.rows;
    let cellSize;

    if (cfg.zoomMode === 'manual') {
      cellSize = cfg.cellSize;
    } else {
      const availW = Math.max(200, (containerWidth || 640) - 28);
      const availH = Math.max(200, (containerHeight || 560) - 28);
      const raw = Math.floor(Math.min(availW / cols, availH / rows));
      cellSize = Math.max(5, Math.min(54, raw));
    }

    const pad = Math.max(8, Math.round(cellSize * 0.45));
    const width = Math.round(cols * cellSize + pad * 2);
    const height = Math.round(rows * cellSize + pad * 2);

    return {
      cellSize: cellSize,
      pad: pad,
      width: width,
      height: height
    };
  }

  function hexToRgba(hex, alpha) {
    if (!hex || hex.charAt(0) !== '#' || hex.length !== 7) {
      return 'rgba(0,0,0,' + alpha + ')';
    }
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return 'rgba(' + r + ',' + g + ',' + b + ',' + alpha + ')';
  }

  function isDarkColor(hex) {
    if (!hex || hex.charAt(0) !== '#' || hex.length !== 7) return false;
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    return luma < 128;
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    if (rad <= 0) {
      ctx.rect(x, y, w, h);
      return;
    }
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
  }

  function collectWallSegments(walls, cols, rows) {
    const horiz = [];
    const vert = [];

    // Segmentos horizontales (fila 0 norte, y filas 0..rows-1 sur)
    for (let r = 0; r <= rows; r++) {
      let startC = -1;
      for (let c = 0; c < cols; c++) {
        const hasWall = r === 0
          ? (walls[c] & N) !== 0
          : (walls[(r - 1) * cols + c] & S) !== 0;
        if (hasWall) {
          if (startC === -1) startC = c;
        } else if (startC !== -1) {
          horiz.push({ x1: startC, x2: c, y: r });
          startC = -1;
        }
      }
      if (startC !== -1) {
        horiz.push({ x1: startC, x2: cols, y: r });
      }
    }

    // Segmentos verticales (col 0 oeste, y cols 0..cols-1 este)
    for (let c = 0; c <= cols; c++) {
      let startR = -1;
      for (let r = 0; r < rows; r++) {
        const hasWall = c === 0
          ? (walls[r * cols] & W) !== 0
          : (walls[r * cols + (c - 1)] & E) !== 0;
        if (hasWall) {
          if (startR === -1) startR = r;
        } else if (startR !== -1) {
          vert.push({ x: c, y1: startR, y2: r });
          startR = -1;
        }
      }
      if (startR !== -1) {
        vert.push({ x: c, y1: startR, y2: rows });
      }
    }

    return { horiz: horiz, vert: vert };
  }

  function strokeMergedWalls(ctx, segments, pad, cs, lineWidth, color, lineCap, offsetX, offsetY) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = lineCap;
    ctx.lineJoin = 'round';
    ctx.beginPath();

    const ox = offsetX || 0;
    const oy = offsetY || 0;

    for (let i = 0; i < segments.horiz.length; i++) {
      const seg = segments.horiz[i];
      const y = pad + seg.y * cs + oy;
      ctx.moveTo(pad + seg.x1 * cs + ox, y);
      ctx.lineTo(pad + seg.x2 * cs + ox, y);
    }
    for (let i = 0; i < segments.vert.length; i++) {
      const seg = segments.vert[i];
      const x = pad + seg.x * cs + ox;
      ctx.moveTo(x, pad + seg.y1 * cs + oy);
      ctx.lineTo(x, pad + seg.y2 * cs + oy);
    }

    ctx.stroke();
    ctx.restore();
  }

  function fillBlockWalls(ctx, segments, pad, cs, thickPx, radiusRatio, color, offsetX, offsetY) {
    ctx.save();
    ctx.fillStyle = color;
    const half = thickPx / 2;
    const ox = offsetX || 0;
    const oy = offsetY || 0;
    const rad = Math.min(half, (radiusRatio / 100) * half);

    ctx.beginPath();
    for (let i = 0; i < segments.horiz.length; i++) {
      const seg = segments.horiz[i];
      const x = pad + seg.x1 * cs - half + ox;
      const y = pad + seg.y * cs - half + oy;
      const w = (seg.x2 - seg.x1) * cs + thickPx;
      drawRoundedRect(ctx, x, y, w, thickPx, rad);
    }
    for (let i = 0; i < segments.vert.length; i++) {
      const seg = segments.vert[i];
      const x = pad + seg.x * cs - half + ox;
      const y = pad + seg.y1 * cs - half + oy;
      const h = (seg.y2 - seg.y1) * cs + thickPx;
      drawRoundedRect(ctx, x, y, thickPx, h, rad);
    }
    ctx.fill();
    ctx.restore();
  }

  function drawPolyline(ctx, indices, cols, pad, cs, color, widthPx, dashed) {
    if (!indices || indices.length < 2) return;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(2, widthPx);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (dashed) {
      ctx.setLineDash([Math.max(4, cs * 0.22), Math.max(3, cs * 0.18)]);
    }
    ctx.beginPath();
    for (let i = 0; i < indices.length; i++) {
      const idx = indices[i];
      const c = idx % cols;
      const r = Math.floor(idx / cols);
      const px = pad + (c + 0.5) * cs;
      const py = pad + (r + 0.5) * cs;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawCellBadge(ctx, idx, cols, pad, cs, color, kind) {
    const c = idx % cols;
    const r = Math.floor(idx / cols);
    const cx = pad + (c + 0.5) * cs;
    const cy = pad + (r + 0.5) * cs;
    const size = Math.max(4, cs * 0.62);
    const half = size / 2;

    ctx.save();
    ctx.fillStyle = color;

    if (kind === 'start') {
      ctx.beginPath();
      drawRoundedRect(ctx, cx - half, cy - half, size, size, Math.max(2, size * 0.25));
      ctx.fill();

      if (cs >= 16) {
        ctx.fillStyle = isDarkColor(color) ? '#FFFFFF' : '#111827';
        ctx.beginPath();
        ctx.arc(cx, cy, Math.max(2, size * 0.18), 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (kind === 'goal') {
      // Rombo / estrella geométrica de meta
      const rOuter = size * 0.55;
      const rInner = size * 0.26;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const rad = i % 2 === 0 ? rOuter : rInner;
        const ang = (i * Math.PI) / 4 - Math.PI / 2;
        const px = cx + Math.cos(ang) * rad;
        const py = cy + Math.sin(ang) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();

      if (cs >= 16) {
        ctx.fillStyle = isDarkColor(color) ? '#FFFFFF' : '#111827';
        ctx.beginPath();
        ctx.arc(cx, cy, Math.max(1.8, size * 0.13), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawPlayerToken(ctx, idx, cols, pad, cs, color, radiusPct, isAI) {
    const c = idx % cols;
    const r = Math.floor(idx / cols);
    const cx = pad + (c + 0.5) * cs;
    const cy = pad + (r + 0.5) * cs;
    const rad = Math.max(3, cs * 0.34);

    ctx.save();
    if (isAI) {
      // Marcador rombo para la IA en carrera
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(cx, cy - rad * 1.1);
      ctx.lineTo(cx + rad * 1.1, cy);
      ctx.lineTo(cx, cy + rad * 1.1);
      ctx.lineTo(cx - rad * 1.1, cy);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = isDarkColor(color) ? '#FFFFFF' : '#111827';
      ctx.lineWidth = Math.max(1.2, cs * 0.06);
      ctx.stroke();
    } else {
      ctx.fillStyle = color;
      ctx.beginPath();
      if (radiusPct < 20) {
        drawRoundedRect(ctx, cx - rad, cy - rad, rad * 2, rad * 2, rad * 0.2);
      } else {
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      }
      ctx.fill();

      if (cs >= 14) {
        ctx.strokeStyle = isDarkColor(color) ? '#FFFFFF' : '#111827';
        ctx.lineWidth = Math.max(1.5, cs * 0.07);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function renderToContext(ctx, maze, cfg, state, layout) {
    const cols = maze.cols;
    const rows = maze.rows;
    const cs = layout.cellSize;
    const pad = layout.pad;
    const walls = state.activeWalls || maze.walls;

    // 1. Fondo del lienzo y piso del laberinto
    ctx.save();
    ctx.fillStyle = cfg.floorColor;
    ctx.fillRect(0, 0, layout.width, layout.height);

    // 2. Capas del solucionador (nodos visitados y frontera)
    if (state.solverVisited && cfg.showVisitedNodes) {
      ctx.fillStyle = cfg.visitedColor;
      const inset = Math.max(0.5, cs * 0.08);
      for (let i = 0; i < state.solverVisited.length; i++) {
        if (!state.solverVisited[i]) continue;
        const c = i % cols;
        const r = Math.floor(i / cols);
        ctx.fillRect(
          pad + c * cs + inset,
          pad + r * cs + inset,
          Math.max(1, cs - inset * 2),
          Math.max(1, cs - inset * 2)
        );
      }
    }

    if (state.solverFrontier && cfg.showFrontierNodes) {
      ctx.fillStyle = hexToRgba(cfg.frontierColor, 0.45);
      const insetF = Math.max(1, cs * 0.16);
      for (let i = 0; i < state.solverFrontier.length; i++) {
        if (!state.solverFrontier[i]) continue;
        const c = i % cols;
        const r = Math.floor(i / cols);
        ctx.fillRect(
          pad + c * cs + insetF,
          pad + r * cs + insetF,
          Math.max(1, cs - insetF * 2),
          Math.max(1, cs - insetF * 2)
        );
      }
    }

    // 3. Celda activa durante animación de generación
    if (state.isGeneratingAnim && state.genActiveCell >= 0) {
      const gc = state.genActiveCell % cols;
      const gr = Math.floor(state.genActiveCell / cols);
      ctx.fillStyle = hexToRgba(cfg.playerColor, 0.35);
      ctx.fillRect(pad + gc * cs, pad + gr * cs, cs, cs);
    }

    // 4. Rastro del jugador y ruta de IA
    if (cfg.showTrail && state.playerTrail && state.playerTrail.length > 1) {
      drawPolyline(ctx, state.playerTrail, cols, pad, cs, hexToRgba(cfg.trailColor, 0.65), cs * 0.22, false);
    }

    if (cfg.gameMode === 'race' && state.aiTrail && state.aiTrail.length > 1) {
      drawPolyline(ctx, state.aiTrail, cols, pad, cs, hexToRgba(cfg.frontierColor, 0.55), cs * 0.18, true);
    }

    // 5. Pista
    if (state.hintPath && state.hintPath.length > 1) {
      drawPolyline(ctx, state.hintPath, cols, pad, cs, cfg.goalColor, cs * 0.24, true);
    }

    // 6. Ruta solución del solucionador
    if (state.solutionPath && state.solutionDrawCount > 1) {
      const slice = state.solutionPath.slice(0, state.solutionDrawCount);
      drawPolyline(ctx, slice, cols, pad, cs, cfg.pathColor, cs * 0.28, false);
    }

    // 7. Marcadores de Inicio y Meta
    drawCellBadge(ctx, maze.startIdx, cols, pad, cs, cfg.startColor, 'start');
    drawCellBadge(ctx, maze.goalIdx, cols, pad, cs, cfg.goalColor, 'goal');

    // 8. Muros del laberinto
    const wallWidth = Math.max(1.5, cs * cfg.wallThickness);
    const lineCap = cfg.wallRadius >= 20 ? 'round' : 'square';
    const segments = collectWallSegments(walls, cols, rows);

    if (cfg.wallStyle === 'relief') {
      const shadowColor = isDarkColor(cfg.floorColor) ? 'rgba(0,0,0,0.55)' : 'rgba(28,25,23,0.18)';
      const offset = Math.max(1.2, wallWidth * 0.32);
      fillBlockWalls(ctx, segments, pad, cs, wallWidth, cfg.wallRadius, shadowColor, offset, offset * 1.15);
      fillBlockWalls(ctx, segments, pad, cs, wallWidth, cfg.wallRadius, cfg.wallColor, 0, 0);
    } else if (cfg.wallStyle === 'blocks') {
      fillBlockWalls(ctx, segments, pad, cs, wallWidth, cfg.wallRadius, cfg.wallColor, 0, 0);
    } else {
      strokeMergedWalls(ctx, segments, pad, cs, wallWidth, cfg.wallColor, lineCap, 0, 0);
    }

    // 9. Fichas de Jugador / IA
    if (cfg.gameMode === 'race' && typeof state.aiIdx === 'number' && state.aiIdx >= 0) {
      drawPlayerToken(ctx, state.aiIdx, cols, pad, cs, cfg.frontierColor, cfg.wallRadius, true);
    }

    if ((cfg.gameMode === 'play' || cfg.gameMode === 'race') && typeof state.playerIdx === 'number' && !state.isGeneratingAnim) {
      drawPlayerToken(ctx, state.playerIdx, cols, pad, cs, cfg.playerColor, cfg.wallRadius, false);
    }

    // 10. Niebla de guerra (solo en jugar o carrera, no durante exportación de diseño si está desactivada)
    if (cfg.fogOfWar && (cfg.gameMode === 'play' || cfg.gameMode === 'race') && !state.disableFogOverlay) {
      const pc = state.playerIdx % cols;
      const pr = Math.floor(state.playerIdx / cols);
      const rad = cfg.visionRadius;
      const radSq = rad * rad;
      const seen = state.seenCells;
      const darkFloor = isDarkColor(cfg.floorColor);
      const unseenFill = darkFloor ? 'rgba(10, 11, 14, 0.96)' : 'rgba(28, 25, 23, 0.94)';
      const memoryFill = darkFloor ? 'rgba(10, 11, 14, 0.56)' : 'rgba(28, 25, 23, 0.48)';

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const dx = c - pc;
          const dy = r - pr;
          const dSq = dx * dx + dy * dy;
          if (dSq <= radSq) continue;
          const idx = r * cols + c;
          const isMemorized = cfg.fogMemory && seen && seen[idx] === 1;
          ctx.fillStyle = isMemorized ? memoryFill : unseenFill;
          ctx.fillRect(pad + c * cs - 0.3, pad + r * cs - 0.3, cs + 0.6, cs + 0.6);
        }
      }
    }

    // 11. Previsualización de herramienta sobre lienzo (editar muros o fijar inicio/meta)
    if (state.hoverTool) {
      if (state.hoverTool.type === 'wall') {
        const hw = state.hoverTool;
        const x0 = pad + hw.col * cs;
        const y0 = pad + hw.row * cs;
        ctx.save();
        ctx.strokeStyle = cfg.playerColor;
        ctx.lineWidth = Math.max(3, wallWidth * 1.35);
        ctx.lineCap = 'round';
        ctx.beginPath();
        if (hw.dir === 0) {
          ctx.moveTo(x0, y0);
          ctx.lineTo(x0 + cs, y0);
        } else if (hw.dir === 1) {
          ctx.moveTo(x0 + cs, y0);
          ctx.lineTo(x0 + cs, y0 + cs);
        } else if (hw.dir === 2) {
          ctx.moveTo(x0, y0 + cs);
          ctx.lineTo(x0 + cs, y0 + cs);
        } else if (hw.dir === 3) {
          ctx.moveTo(x0, y0);
          ctx.lineTo(x0, y0 + cs);
        }
        ctx.stroke();
        ctx.restore();
      } else if (state.hoverTool.type === 'cell') {
        const hc = state.hoverTool;
        ctx.save();
        ctx.strokeStyle = hc.tool === 'set_start' ? cfg.startColor : cfg.goalColor;
        ctx.lineWidth = Math.max(2, cs * 0.12);
        ctx.strokeRect(pad + hc.col * cs + 2, pad + hc.row * cs + 2, Math.max(2, cs - 4), Math.max(2, cs - 4));
        ctx.restore();
      }
    }

    ctx.restore();
  }

  function renderCanvas(canvas, maze, cfg, state, containerEl) {
    if (!canvas || !maze) return null;
    const rect = containerEl ? containerEl.getBoundingClientRect() : { width: 640, height: 560 };
    const layout = computeLayout(maze, cfg, rect.width, rect.height);
    const dpr = typeof window !== 'undefined' && window.devicePixelRatio ? Math.min(2.5, window.devicePixelRatio) : 1;

    const targetW = Math.round(layout.width * dpr);
    const targetH = Math.round(layout.height * dpr);

    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    canvas.style.width = layout.width + 'px';
    canvas.style.height = layout.height + 'px';

    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    renderToContext(ctx, maze, cfg, state, layout);
    return layout;
  }

  function hitTestCell(layout, maze, localX, localY) {
    if (!layout || !maze) return null;
    const c = Math.floor((localX - layout.pad) / layout.cellSize);
    const r = Math.floor((localY - layout.pad) / layout.cellSize);
    if (c < 0 || c >= maze.cols || r < 0 || r >= maze.rows) return null;
    return { col: c, row: r, idx: r * maze.cols + c };
  }

  function hitTestInternalWall(layout, maze, localX, localY) {
    const cell = hitTestCell(layout, maze, localX, localY);
    if (!cell) return null;
    const fx = (localX - layout.pad) / layout.cellSize - cell.col;
    const fy = (localY - layout.pad) / layout.cellSize - cell.row;

    const dists = [
      { dir: 0, dist: fy, valid: cell.row > 0 },
      { dir: 1, dist: 1 - fx, valid: cell.col < maze.cols - 1 },
      { dir: 2, dist: 1 - fy, valid: cell.row < maze.rows - 1 },
      { dir: 3, dist: fx, valid: cell.col > 0 }
    ];

    let best = null;
    for (let i = 0; i < 4; i++) {
      if (!dists[i].valid) continue;
      if (dists[i].dist <= 0.34 && (!best || dists[i].dist < best.dist)) {
        best = dists[i];
      }
    }
    if (!best) return null;
    return { col: cell.col, row: cell.row, dir: best.dir };
  }

  function buildSVGString(maze, cfg, state) {
    const cs = Math.max(20, cfg.cellSize);
    const pad = Math.round(cs * 0.5);
    const w = maze.cols * cs + pad * 2;
    const h = maze.rows * cs + pad * 2;
    const wallWidth = Math.max(1.5, cs * cfg.wallThickness);
    const segments = collectWallSegments(maze.walls, maze.cols, maze.rows);
    const parts = [];

    parts.push('<?xml version="1.0" encoding="UTF-8"?>');
    parts.push('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '">');
    parts.push('  <rect width="' + w + '" height="' + h + '" fill="' + cfg.floorColor + '"/>');

    if (state && state.solutionPath && state.solutionPath.length > 1) {
      const pts = [];
      for (let i = 0; i < state.solutionPath.length; i++) {
        const idx = state.solutionPath[i];
        const px = pad + (idx % maze.cols + 0.5) * cs;
        const py = pad + (Math.floor(idx / maze.cols) + 0.5) * cs;
        pts.push(px + ',' + py);
      }
      parts.push('  <polyline points="' + pts.join(' ') + '" fill="none" stroke="' + cfg.pathColor + '" stroke-width="' + (cs * 0.26).toFixed(2) + '" stroke-linecap="round" stroke-linejoin="round"/>');
    }

    // Inicio y Meta
    const sc = maze.startIdx % maze.cols;
    const sr = Math.floor(maze.startIdx / maze.cols);
    const gc = maze.goalIdx % maze.cols;
    const gr = Math.floor(maze.goalIdx / maze.cols);
    const bSize = cs * 0.58;
    parts.push('  <rect x="' + (pad + (sc + 0.5) * cs - bSize / 2).toFixed(2) + '" y="' + (pad + (sr + 0.5) * cs - bSize / 2).toFixed(2) + '" width="' + bSize.toFixed(2) + '" height="' + bSize.toFixed(2) + '" rx="' + (bSize * 0.25).toFixed(2) + '" fill="' + cfg.startColor + '"/>');
    parts.push('  <circle cx="' + (pad + (gc + 0.5) * cs).toFixed(2) + '" cy="' + (pad + (gr + 0.5) * cs).toFixed(2) + '" r="' + (cs * 0.3).toFixed(2) + '" fill="' + cfg.goalColor + '"/>');

    // Ruta única combinada para muros
    const dList = [];
    for (let i = 0; i < segments.horiz.length; i++) {
      const s = segments.horiz[i];
      dList.push('M' + (pad + s.x1 * cs) + ' ' + (pad + s.y * cs) + 'H' + (pad + s.x2 * cs));
    }
    for (let i = 0; i < segments.vert.length; i++) {
      const s = segments.vert[i];
      dList.push('M' + (pad + s.x * cs) + ' ' + (pad + s.y1 * cs) + 'V' + (pad + s.y2 * cs));
    }

    const cap = cfg.wallRadius >= 20 ? 'round' : 'square';
    parts.push('  <path d="' + dList.join('') + '" fill="none" stroke="' + cfg.wallColor + '" stroke-width="' + wallWidth.toFixed(2) + '" stroke-linecap="' + cap + '" stroke-linejoin="round"/>');
    parts.push('</svg>');

    return parts.join('\n');
  }

  function exportPNGDataURL(maze, cfg, state) {
    const cs = Math.max(24, cfg.cellSize);
    const pad = Math.round(cs * 0.5);
    const layout = {
      cellSize: cs,
      pad: pad,
      width: maze.cols * cs + pad * 2,
      height: maze.rows * cs + pad * 2
    };
    const offscreen = document.createElement('canvas');
    offscreen.width = layout.width;
    offscreen.height = layout.height;
    const ctx = offscreen.getContext('2d');
    const safeState = Object.assign({}, state || {}, { disableFogOverlay: true });
    renderToContext(ctx, maze, cfg, safeState, layout);
    return offscreen.toDataURL('image/png');
  }

  const api = {
    computeLayout: computeLayout,
    renderCanvas: renderCanvas,
    renderToContext: renderToContext,
    hitTestCell: hitTestCell,
    hitTestInternalWall: hitTestInternalWall,
    buildSVGString: buildSVGString,
    exportPNGDataURL: exportPNGDataURL
  };

  root.Laberinto = root.Laberinto || {};
  root.Laberinto.renderer = api;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
