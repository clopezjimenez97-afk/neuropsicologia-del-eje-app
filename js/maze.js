(function (root) {
  'use strict';

  const prng = root.Laberinto && root.Laberinto.prng
    ? root.Laberinto.prng
    : (typeof require === 'function' ? require('./prng.js') : null);

  // Máscaras de bits de muros (1 = muro cerrado, 0 = paso abierto)
  const N = 1;
  const E = 2;
  const S = 4;
  const W = 8;
  const ALL_WALLS = 15;

  const DIRS = [
    { bit: N, opp: S, dc: 0, dr: -1, name: 'N' },
    { bit: E, opp: W, dc: 1, dr: 0, name: 'E' },
    { bit: S, opp: N, dc: 0, dr: 1, name: 'S' },
    { bit: W, opp: E, dc: -1, dr: 0, name: 'W' }
  ];

  function indexOf(col, row, cols) {
    return row * cols + col;
  }

  function coordsOf(idx, cols) {
    return {
      col: idx % cols,
      row: Math.floor(idx / cols)
    };
  }

  function createClosedGrid(cols, rows) {
    const walls = new Uint8Array(cols * rows);
    walls.fill(ALL_WALLS);
    return walls;
  }

  function createOpenInteriorGrid(cols, rows) {
    const walls = new Uint8Array(cols * rows);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        let mask = 0;
        if (r === 0) mask |= N;
        if (r === rows - 1) mask |= S;
        if (c === 0) mask |= W;
        if (c === cols - 1) mask |= E;
        walls[r * cols + c] = mask;
      }
    }
    return walls;
  }

  function carvePassage(walls, cols, rows, idx, dirIdx, events) {
    const d = DIRS[dirIdx];
    const c = idx % cols;
    const r = Math.floor(idx / cols);
    const nc = c + d.dc;
    const nr = r + d.dr;
    if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) return false;
    const nIdx = nr * cols + nc;
    walls[idx] &= ~d.bit;
    walls[nIdx] &= ~d.opp;
    if (events) {
      events.push({ type: 'carve', idx: idx, dir: dirIdx });
    }
    return true;
  }

  function addWall(walls, cols, rows, idx, dirIdx, events) {
    const d = DIRS[dirIdx];
    const c = idx % cols;
    const r = Math.floor(idx / cols);
    const nc = c + d.dc;
    const nr = r + d.dr;
    if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) return false;
    const nIdx = nr * cols + nc;
    walls[idx] |= d.bit;
    walls[nIdx] |= d.opp;
    if (events) {
      events.push({ type: 'wall', idx: idx, dir: dirIdx });
    }
    return true;
  }

  function applyMazeEvent(walls, cols, rows, ev) {
    if (!ev) return;
    if (ev.type === 'carve') {
      carvePassage(walls, cols, rows, ev.idx, ev.dir, null);
    } else if (ev.type === 'wall') {
      addWall(walls, cols, rows, ev.idx, ev.dir, null);
    }
  }

  function countOpenPassages(wallMask) {
    let open = 0;
    if ((wallMask & N) === 0) open++;
    if ((wallMask & E) === 0) open++;
    if ((wallMask & S) === 0) open++;
    if ((wallMask & W) === 0) open++;
    return open;
  }

  // 1. Backtracker Recursivo (pila explícita)
  function generateBacktracker(cols, rows, rng, events) {
    const total = cols * rows;
    const walls = createClosedGrid(cols, rows);
    const visited = new Uint8Array(total);
    const stack = new Int32Array(total);
    let sp = 0;

    visited[0] = 1;
    stack[sp++] = 0;

    while (sp > 0) {
      const curr = stack[sp - 1];
      const c = curr % cols;
      const r = Math.floor(curr / cols);

      const candidates = [];
      for (let d = 0; d < 4; d++) {
        const nc = c + DIRS[d].dc;
        const nr = r + DIRS[d].dr;
        if (nc >= 0 && nc < cols && nr >= 0 && nr < rows) {
          const nIdx = nr * cols + nc;
          if (!visited[nIdx]) {
            candidates.push({ dir: d, idx: nIdx });
          }
        }
      }

      if (candidates.length > 0) {
        const pick = candidates[Math.floor(rng() * candidates.length)];
        carvePassage(walls, cols, rows, curr, pick.dir, events);
        visited[pick.idx] = 1;
        stack[sp++] = pick.idx;
      } else {
        sp--;
      }
    }

    return { walls: walls, initialWallState: 'closed' };
  }

  // 2. Prim Aleatorizado
  function generatePrim(cols, rows, rng, events) {
    const total = cols * rows;
    const walls = createClosedGrid(cols, rows);
    const inMaze = new Uint8Array(total);
    const inFrontier = new Uint8Array(total);
    const frontier = [];

    function markCell(idx) {
      inMaze[idx] = 1;
      const c = idx % cols;
      const r = Math.floor(idx / cols);
      for (let d = 0; d < 4; d++) {
        const nc = c + DIRS[d].dc;
        const nr = r + DIRS[d].dr;
        if (nc >= 0 && nc < cols && nr >= 0 && nr < rows) {
          const nIdx = nr * cols + nc;
          if (!inMaze[nIdx] && !inFrontier[nIdx]) {
            inFrontier[nIdx] = 1;
            frontier.push(nIdx);
          }
        }
      }
    }

    markCell(0);

    while (frontier.length > 0) {
      const pickPos = Math.floor(rng() * frontier.length);
      const cell = frontier[pickPos];
      frontier[pickPos] = frontier[frontier.length - 1];
      frontier.pop();
      inFrontier[cell] = 0;

      const c = cell % cols;
      const r = Math.floor(cell / cols);
      const neighbors = [];
      for (let d = 0; d < 4; d++) {
        const nc = c + DIRS[d].dc;
        const nr = r + DIRS[d].dr;
        if (nc >= 0 && nc < cols && nr >= 0 && nr < rows) {
          const nIdx = nr * cols + nc;
          if (inMaze[nIdx]) {
            neighbors.push({ fromIdx: nIdx, dirToCell: (d + 2) % 4 });
          }
        }
      }

      if (neighbors.length > 0) {
        const chosen = neighbors[Math.floor(rng() * neighbors.length)];
        carvePassage(walls, cols, rows, chosen.fromIdx, chosen.dirToCell, events);
        markCell(cell);
      }
    }

    return { walls: walls, initialWallState: 'closed' };
  }

  // 3. Kruskal Aleatorizado (Union-Find)
  function generateKruskal(cols, rows, rng, events) {
    const total = cols * rows;
    const walls = createClosedGrid(cols, rows);
    const parent = new Int32Array(total);
    const rank = new Uint8Array(total);
    for (let i = 0; i < total; i++) parent[i] = i;

    function find(x) {
      let rootNode = x;
      while (parent[rootNode] !== rootNode) {
        rootNode = parent[rootNode];
      }
      while (parent[x] !== rootNode) {
        const nxt = parent[x];
        parent[x] = rootNode;
        x = nxt;
      }
      return rootNode;
    }

    function union(a, b) {
      const ra = find(a);
      const rb = find(b);
      if (ra === rb) return false;
      if (rank[ra] < rank[rb]) {
        parent[ra] = rb;
      } else if (rank[ra] > rank[rb]) {
        parent[rb] = ra;
      } else {
        parent[rb] = ra;
        rank[ra]++;
      }
      return true;
    }

    const edges = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c;
        if (c + 1 < cols) edges.push({ idx: idx, dir: 1, nIdx: idx + 1 });
        if (r + 1 < rows) edges.push({ idx: idx, dir: 2, nIdx: idx + cols });
      }
    }
    prng.shuffle(edges, rng);

    for (let i = 0; i < edges.length; i++) {
      const edge = edges[i];
      if (union(edge.idx, edge.nIdx)) {
        carvePassage(walls, cols, rows, edge.idx, edge.dir, events);
      }
    }

    return { walls: walls, initialWallState: 'closed' };
  }

  // 4. Wilson (Árbol de expansión uniforme via paseo aleatorio sin bucles)
  function generateWilson(cols, rows, rng, events) {
    const total = cols * rows;
    const walls = createClosedGrid(cols, rows);
    const inMaze = new Uint8Array(total);
    const walkDir = new Int8Array(total);
    walkDir.fill(-1);

    const rootIdx = Math.floor(rng() * total);
    inMaze[rootIdx] = 1;

    const order = new Int32Array(total);
    for (let i = 0; i < total; i++) order[i] = i;
    for (let i = total - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = order[i];
      order[i] = order[j];
      order[j] = tmp;
    }

    for (let k = 0; k < total; k++) {
      const start = order[k];
      if (inMaze[start]) continue;

      let curr = start;
      while (!inMaze[curr]) {
        const c = curr % cols;
        const r = Math.floor(curr / cols);
        const validDirs = [];
        for (let d = 0; d < 4; d++) {
          const nc = c + DIRS[d].dc;
          const nr = r + DIRS[d].dr;
          if (nc >= 0 && nc < cols && nr >= 0 && nr < rows) {
            validDirs.push(d);
          }
        }
        const chosenDir = validDirs[Math.floor(rng() * validDirs.length)];
        walkDir[curr] = chosenDir;
        curr = (r + DIRS[chosenDir].dr) * cols + (c + DIRS[chosenDir].dc);
      }

      curr = start;
      while (!inMaze[curr]) {
        const d = walkDir[curr];
        const c = curr % cols;
        const r = Math.floor(curr / cols);
        const nextIdx = (r + DIRS[d].dr) * cols + (c + DIRS[d].dc);
        carvePassage(walls, cols, rows, curr, d, events);
        inMaze[curr] = 1;
        curr = nextIdx;
      }
    }

    return { walls: walls, initialWallState: 'closed' };
  }

  // 5. División Recursiva (pila explícita, inicia con interior abierto y levanta muros)
  function generateDivision(cols, rows, rng, events) {
    const walls = createOpenInteriorGrid(cols, rows);
    const stack = [{ x: 0, y: 0, w: cols, h: rows }];

    while (stack.length > 0) {
      const reg = stack.pop();
      if (reg.w < 2 || reg.h < 2) continue;

      let horizontal;
      if (reg.w < reg.h) {
        horizontal = true;
      } else if (reg.h < reg.w) {
        horizontal = false;
      } else {
        horizontal = rng() < 0.5;
      }

      if (horizontal) {
        const wy = reg.y + Math.floor(rng() * (reg.h - 1));
        const passageX = reg.x + Math.floor(rng() * reg.w);
        for (let cx = reg.x; cx < reg.x + reg.w; cx++) {
          if (cx !== passageX) {
            addWall(walls, cols, rows, wy * cols + cx, 2, events);
          }
        }
        stack.push({ x: reg.x, y: reg.y, w: reg.w, h: wy - reg.y + 1 });
        stack.push({ x: reg.x, y: wy + 1, w: reg.w, h: reg.y + reg.h - (wy + 1) });
      } else {
        const wx = reg.x + Math.floor(rng() * (reg.w - 1));
        const passageY = reg.y + Math.floor(rng() * reg.h);
        for (let ry = reg.y; ry < reg.y + reg.h; ry++) {
          if (ry !== passageY) {
            addWall(walls, cols, rows, ry * cols + wx, 1, events);
          }
        }
        stack.push({ x: reg.x, y: reg.y, w: wx - reg.x + 1, h: reg.h });
        stack.push({ x: wx + 1, y: reg.y, w: reg.x + reg.w - (wx + 1), h: reg.h });
      }
    }

    return { walls: walls, initialWallState: 'open' };
  }

  // 6. Árbol Binario
  function generateBinaryTree(cols, rows, rng, events) {
    const walls = createClosedGrid(cols, rows);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c;
        const dirs = [];
        if (r > 0) dirs.push(0); // N
        if (c > 0) dirs.push(3); // W
        if (dirs.length === 1) {
          carvePassage(walls, cols, rows, idx, dirs[0], events);
        } else if (dirs.length === 2) {
          carvePassage(walls, cols, rows, idx, dirs[rng() < 0.5 ? 0 : 1], events);
        }
      }
    }
    return { walls: walls, initialWallState: 'closed' };
  }

  // 7. Sidewinder
  function generateSidewinder(cols, rows, rng, events) {
    const walls = createClosedGrid(cols, rows);
    for (let r = 0; r < rows; r++) {
      let run = [];
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c;
        run.push(idx);
        const atEast = c === cols - 1;
        const atNorth = r === 0;
        const closeOut = atEast || (!atNorth && rng() < 0.5);

        if (closeOut) {
          if (!atNorth) {
            const member = run[Math.floor(rng() * run.length)];
            carvePassage(walls, cols, rows, member, 0, events);
          }
          run = [];
        } else {
          carvePassage(walls, cols, rows, idx, 1, events);
        }
      }
    }
    return { walls: walls, initialWallState: 'closed' };
  }

  // Imperfección / Bucles (Braiding)
  function applyBraiding(walls, cols, rows, braidPercent, rng, events) {
    if (braidPercent <= 0) return;
    const total = cols * rows;
    const deadEnds = [];
    for (let i = 0; i < total; i++) {
      if (countOpenPassages(walls[i]) === 1) {
        deadEnds.push(i);
      }
    }
    if (deadEnds.length === 0) return;

    prng.shuffle(deadEnds, rng);
    const target = Math.round(deadEnds.length * (braidPercent / 100));
    let opened = 0;

    for (let i = 0; i < deadEnds.length && opened < target; i++) {
      const idx = deadEnds[i];
      if (countOpenPassages(walls[idx]) !== 1) continue;

      const c = idx % cols;
      const r = Math.floor(idx / cols);
      const closedInternal = [];
      const preferred = [];

      for (let d = 0; d < 4; d++) {
        if ((walls[idx] & DIRS[d].bit) === 0) continue;
        const nc = c + DIRS[d].dc;
        const nr = r + DIRS[d].dr;
        if (nc >= 0 && nc < cols && nr >= 0 && nr < rows) {
          const nIdx = nr * cols + nc;
          closedInternal.push(d);
          if (countOpenPassages(walls[nIdx]) === 1) {
            preferred.push(d);
          }
        }
      }

      const pool = preferred.length > 0 ? preferred : closedInternal;
      if (pool.length > 0) {
        const chosenDir = pool[Math.floor(rng() * pool.length)];
        carvePassage(walls, cols, rows, idx, chosenDir, events);
        opened++;
      }
    }
  }

  function bfsDistances(walls, cols, rows, startIdx) {
    const total = cols * rows;
    const dist = new Int32Array(total);
    dist.fill(-1);
    const queue = new Int32Array(total);
    let head = 0;
    let tail = 0;

    dist[startIdx] = 0;
    queue[tail++] = startIdx;

    let farthestIdx = startIdx;
    let maxDist = 0;

    while (head < tail) {
      const curr = queue[head++];
      const dCurr = dist[curr];
      if (dCurr > maxDist) {
        maxDist = dCurr;
        farthestIdx = curr;
      }

      const c = curr % cols;
      const r = Math.floor(curr / cols);
      const mask = walls[curr];

      for (let d = 0; d < 4; d++) {
        if ((mask & DIRS[d].bit) !== 0) continue;
        const nc = c + DIRS[d].dc;
        const nr = r + DIRS[d].dr;
        if (nc >= 0 && nc < cols && nr >= 0 && nr < rows) {
          const nIdx = nr * cols + nc;
          if (dist[nIdx] === -1) {
            dist[nIdx] = dCurr + 1;
            queue[tail++] = nIdx;
          }
        }
      }
    }

    return { dist: dist, farthestIdx: farthestIdx, maxDist: maxDist };
  }

  function resolveStartGoal(walls, cols, rows, mode, customStart, customGoal, rng) {
    const total = cols * rows;
    let startIdx = 0;
    let goalIdx = total - 1;

    if (mode === 'corners_bl_tr') {
      startIdx = (rows - 1) * cols;
      goalIdx = cols - 1;
    } else if (mode === 'center_to_edge') {
      const sc = Math.floor(cols / 2);
      const sr = Math.floor(rows / 2);
      startIdx = sr * cols + sc;
      const bfs = bfsDistances(walls, cols, rows, startIdx);
      let bestEdge = total - 1;
      let bestD = -1;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (r !== 0 && r !== rows - 1 && c !== 0 && c !== cols - 1) continue;
          const idx = r * cols + c;
          if (idx !== startIdx && bfs.dist[idx] > bestD) {
            bestD = bfs.dist[idx];
            bestEdge = idx;
          }
        }
      }
      goalIdx = bestEdge;
    } else if (mode === 'random') {
      startIdx = Math.floor(rng() * total);
      const sc = startIdx % cols;
      const sr = Math.floor(startIdx / cols);
      const minManh = Math.max(2, Math.floor((cols + rows) / 4));
      let fallback = (startIdx + Math.floor(total / 2)) % total;
      let picked = -1;
      for (let attempt = 0; attempt < 40; attempt++) {
        const cand = Math.floor(rng() * total);
        if (cand === startIdx) continue;
        const cc = cand % cols;
        const cr = Math.floor(cand / cols);
        if (Math.abs(cc - sc) + Math.abs(cr - sr) >= minManh) {
          picked = cand;
          break;
        }
        fallback = cand;
      }
      goalIdx = picked !== -1 ? picked : fallback;
    } else if (mode === 'diameter') {
      const pass1 = bfsDistances(walls, cols, rows, 0);
      startIdx = pass1.farthestIdx;
      const pass2 = bfsDistances(walls, cols, rows, startIdx);
      goalIdx = pass2.farthestIdx;
    } else if (mode === 'custom') {
      if (customStart && typeof customStart.col === 'number' && typeof customStart.row === 'number') {
        const sc = Math.min(cols - 1, Math.max(0, Math.round(customStart.col)));
        const sr = Math.min(rows - 1, Math.max(0, Math.round(customStart.row)));
        startIdx = sr * cols + sc;
      } else {
        startIdx = 0;
      }
      if (customGoal && typeof customGoal.col === 'number' && typeof customGoal.row === 'number') {
        const gc = Math.min(cols - 1, Math.max(0, Math.round(customGoal.col)));
        const gr = Math.min(rows - 1, Math.max(0, Math.round(customGoal.row)));
        goalIdx = gr * cols + gc;
      } else {
        goalIdx = total - 1;
      }
      if (goalIdx === startIdx) {
        goalIdx = startIdx === total - 1 ? 0 : total - 1;
      }
    }

    return { startIdx: startIdx, goalIdx: goalIdx };
  }

  function generateMaze(options) {
    const opts = options || {};
    const cols = Math.min(80, Math.max(5, Math.round(Number(opts.cols) || 21)));
    const rows = Math.min(80, Math.max(5, Math.round(Number(opts.rows) || 21)));
    const generator = opts.generator || 'backtracker';
    const braidPercent = Math.min(50, Math.max(0, Math.round(Number(opts.braidPercent) || 0)));
    const seedStr = String(opts.seed || 'LAB-2026');
    const startGoalMode = opts.startGoalMode || 'corners_tl_br';

    const rng = prng.mulberry32(seedStr + '|' + cols + 'x' + rows + '|' + generator);
    const events = [];
    let genRes;

    switch (generator) {
      case 'prim':
        genRes = generatePrim(cols, rows, rng, events);
        break;
      case 'kruskal':
        genRes = generateKruskal(cols, rows, rng, events);
        break;
      case 'wilson':
        genRes = generateWilson(cols, rows, rng, events);
        break;
      case 'division':
        genRes = generateDivision(cols, rows, rng, events);
        break;
      case 'binary':
        genRes = generateBinaryTree(cols, rows, rng, events);
        break;
      case 'sidewinder':
        genRes = generateSidewinder(cols, rows, rng, events);
        break;
      case 'backtracker':
      default:
        genRes = generateBacktracker(cols, rows, rng, events);
        break;
    }

    if (braidPercent > 0) {
      applyBraiding(genRes.walls, cols, rows, braidPercent, rng, events);
    }

    const sgRng = prng.mulberry32(seedStr + '|sg|' + startGoalMode);
    const sg = resolveStartGoal(genRes.walls, cols, rows, startGoalMode, opts.customStart, opts.customGoal, sgRng);

    return {
      cols: cols,
      rows: rows,
      generator: generator,
      braidPercent: braidPercent,
      seed: seedStr,
      walls: genRes.walls,
      initialWallState: genRes.initialWallState,
      events: events,
      startIdx: sg.startIdx,
      goalIdx: sg.goalIdx
    };
  }

  function createInitialAnimWalls(maze) {
    return maze.initialWallState === 'open'
      ? createOpenInteriorGrid(maze.cols, maze.rows)
      : createClosedGrid(maze.cols, maze.rows);
  }

  function toggleInternalWall(maze, col, row, dirIdx) {
    if (!maze || dirIdx < 0 || dirIdx > 3) return false;
    if (col < 0 || col >= maze.cols || row < 0 || row >= maze.rows) return false;
    const d = DIRS[dirIdx];
    const nc = col + d.dc;
    const nr = row + d.dr;
    // Protege el perímetro exterior para que nunca se abra hacia fuera
    if (nc < 0 || nc >= maze.cols || nr < 0 || nr >= maze.rows) return false;

    const idx = row * maze.cols + col;
    const nIdx = nr * maze.cols + nc;
    const hasWall = (maze.walls[idx] & d.bit) !== 0;

    if (hasWall) {
      maze.walls[idx] &= ~d.bit;
      maze.walls[nIdx] &= ~d.opp;
    } else {
      maze.walls[idx] |= d.bit;
      maze.walls[nIdx] |= d.opp;
    }
    return true;
  }

  function hasPassage(maze, idx, dirIdx) {
    const d = DIRS[dirIdx];
    if ((maze.walls[idx] & d.bit) !== 0) return false;
    const c = idx % maze.cols;
    const r = Math.floor(idx / maze.cols);
    const nc = c + d.dc;
    const nr = r + d.dr;
    return nc >= 0 && nc < maze.cols && nr >= 0 && nr < maze.rows;
  }

  function stepIndex(maze, idx, dirIdx) {
    if (!hasPassage(maze, idx, dirIdx)) return -1;
    const d = DIRS[dirIdx];
    return idx + d.dr * maze.cols + d.dc;
  }

  const api = {
    N: N,
    E: E,
    S: S,
    W: W,
    ALL_WALLS: ALL_WALLS,
    DIRS: DIRS,
    indexOf: indexOf,
    coordsOf: coordsOf,
    countOpenPassages: countOpenPassages,
    createClosedGrid: createClosedGrid,
    createOpenInteriorGrid: createOpenInteriorGrid,
    createInitialAnimWalls: createInitialAnimWalls,
    applyMazeEvent: applyMazeEvent,
    generateMaze: generateMaze,
    resolveStartGoal: resolveStartGoal,
    bfsDistances: bfsDistances,
    toggleInternalWall: toggleInternalWall,
    hasPassage: hasPassage,
    stepIndex: stepIndex
  };

  root.Laberinto = root.Laberinto || {};
  root.Laberinto.maze = api;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
