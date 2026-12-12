(function (root) {
  'use strict';

  const mazeMod = root.Laberinto && root.Laberinto.maze
    ? root.Laberinto.maze
    : (typeof require === 'function' ? require('./maze.js') : null);

  const DIRS = mazeMod.DIRS;

  class MinHeap {
    constructor(compareFn) {
      this.data = [];
      this.compare = compareFn;
    }

    get size() {
      return this.data.length;
    }

    push(item) {
      const arr = this.data;
      arr.push(item);
      let i = arr.length - 1;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (this.compare(arr[i], arr[p]) >= 0) break;
        const tmp = arr[i];
        arr[i] = arr[p];
        arr[p] = tmp;
        i = p;
      }
    }

    pop() {
      const arr = this.data;
      const len = arr.length;
      if (len === 0) return null;
      const top = arr[0];
      const last = arr.pop();
      if (len > 1) {
        arr[0] = last;
        let i = 0;
        const half = (len - 1) >> 1;
        while (i < half) {
          let left = (i << 1) + 1;
          let right = left + 1;
          let smallest = left;
          if (right < len - 1 && this.compare(arr[right], arr[left]) < 0) {
            smallest = right;
          }
          if (this.compare(arr[i], arr[smallest]) <= 0) break;
          const tmp = arr[i];
          arr[i] = arr[smallest];
          arr[smallest] = tmp;
          i = smallest;
        }
      }
      return top;
    }
  }

  function nowMs() {
    return typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
  }

  function reconstructPath(parent, startIdx, goalIdx) {
    const path = [];
    let curr = goalIdx;
    while (curr !== -1) {
      path.push(curr);
      if (curr === startIdx) break;
      curr = parent[curr];
    }
    path.reverse();
    if (path.length === 0 || path[0] !== startIdx) return [];
    return path;
  }

  function heuristic(idx, goalCol, goalRow, cols, kind) {
    const c = idx % cols;
    const r = Math.floor(idx / cols);
    const dx = Math.abs(c - goalCol);
    const dy = Math.abs(r - goalRow);
    if (kind === 'euclidean') {
      return Math.sqrt(dx * dx + dy * dy);
    }
    return dx + dy;
  }

  function runWeightedSearch(maze, startIdx, goalIdx, mode) {
    const cols = maze.cols;
    const rows = maze.rows;
    const walls = maze.walls;
    const total = cols * rows;
    const goalCol = goalIdx % cols;
    const goalRow = Math.floor(goalIdx / cols);

    const gScore = new Float64Array(total);
    gScore.fill(Infinity);
    const parent = new Int32Array(total);
    parent.fill(-1);
    const closed = new Uint8Array(total);

    const steps = [];
    let nodesExplored = 0;
    let seq = 0;

    const heap = new MinHeap(function (a, b) {
      if (a.f !== b.f) return a.f - b.f;
      if (a.h !== b.h) return a.h - b.h;
      return a.seq - b.seq;
    });

    const hKind = mode === 'astar_euclidean' ? 'euclidean' : 'manhattan';
    const useG = mode !== 'greedy';
    const useH = mode !== 'dijkstra';

    gScore[startIdx] = 0;
    const h0 = useH ? heuristic(startIdx, goalCol, goalRow, cols, hKind) : 0;
    heap.push({ idx: startIdx, g: 0, f: h0, h: h0, seq: seq++ });
    steps.push({ type: 'frontier', idx: startIdx });

    let found = false;

    while (heap.size > 0) {
      const node = heap.pop();
      const curr = node.idx;
      if (closed[curr]) continue;
      closed[curr] = 1;
      nodesExplored++;
      steps.push({ type: 'visit', idx: curr });

      if (curr === goalIdx) {
        found = true;
        break;
      }

      const c = curr % cols;
      const r = Math.floor(curr / cols);
      const mask = walls[curr];

      for (let d = 0; d < 4; d++) {
        if ((mask & DIRS[d].bit) !== 0) continue;
        const nc = c + DIRS[d].dc;
        const nr = r + DIRS[d].dr;
        if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
        const nIdx = nr * cols + nc;
        if (closed[nIdx]) continue;

        const tentativeG = gScore[curr] + 1;
        if (tentativeG < gScore[nIdx]) {
          gScore[nIdx] = tentativeG;
          parent[nIdx] = curr;
          const hVal = useH ? heuristic(nIdx, goalCol, goalRow, cols, hKind) : 0;
          const fVal = (useG ? tentativeG : 0) + hVal;
          heap.push({ idx: nIdx, g: tentativeG, f: fVal, h: hVal, seq: seq++ });
          steps.push({ type: 'frontier', idx: nIdx });
        }
      }
    }

    const path = found ? reconstructPath(parent, startIdx, goalIdx) : [];
    return {
      found: found,
      reason: found ? 'ok' : 'unreachable',
      steps: steps,
      path: path,
      nodesExplored: nodesExplored,
      pathLength: path.length > 0 ? path.length - 1 : 0
    };
  }

  function runBFS(maze, startIdx, goalIdx) {
    const cols = maze.cols;
    const rows = maze.rows;
    const walls = maze.walls;
    const total = cols * rows;

    const visited = new Uint8Array(total);
    const parent = new Int32Array(total);
    parent.fill(-1);
    const queue = new Int32Array(total);
    let head = 0;
    let tail = 0;

    const steps = [];
    let nodesExplored = 0;
    let found = false;

    visited[startIdx] = 1;
    queue[tail++] = startIdx;
    steps.push({ type: 'frontier', idx: startIdx });

    while (head < tail) {
      const curr = queue[head++];
      nodesExplored++;
      steps.push({ type: 'visit', idx: curr });

      if (curr === goalIdx) {
        found = true;
        break;
      }

      const c = curr % cols;
      const r = Math.floor(curr / cols);
      const mask = walls[curr];

      for (let d = 0; d < 4; d++) {
        if ((mask & DIRS[d].bit) !== 0) continue;
        const nc = c + DIRS[d].dc;
        const nr = r + DIRS[d].dr;
        if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
        const nIdx = nr * cols + nc;
        if (!visited[nIdx]) {
          visited[nIdx] = 1;
          parent[nIdx] = curr;
          queue[tail++] = nIdx;
          steps.push({ type: 'frontier', idx: nIdx });
        }
      }
    }

    const path = found ? reconstructPath(parent, startIdx, goalIdx) : [];
    return {
      found: found,
      reason: found ? 'ok' : 'unreachable',
      steps: steps,
      path: path,
      nodesExplored: nodesExplored,
      pathLength: path.length > 0 ? path.length - 1 : 0
    };
  }

  function runDFS(maze, startIdx, goalIdx) {
    const cols = maze.cols;
    const rows = maze.rows;
    const walls = maze.walls;
    const total = cols * rows;

    const visited = new Uint8Array(total);
    const parent = new Int32Array(total);
    parent.fill(-1);
    const stack = [startIdx];

    const steps = [];
    let nodesExplored = 0;
    let found = false;

    steps.push({ type: 'frontier', idx: startIdx });

    while (stack.length > 0) {
      const curr = stack.pop();
      if (visited[curr]) continue;
      visited[curr] = 1;
      nodesExplored++;
      steps.push({ type: 'visit', idx: curr });

      if (curr === goalIdx) {
        found = true;
        break;
      }

      const c = curr % cols;
      const r = Math.floor(curr / cols);
      const mask = walls[curr];

      // Empujar en orden inverso para explorar N, E, S, W naturalmente
      for (let d = 3; d >= 0; d--) {
        if ((mask & DIRS[d].bit) !== 0) continue;
        const nc = c + DIRS[d].dc;
        const nr = r + DIRS[d].dr;
        if (nc < 0 || nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
        const nIdx = nr * cols + nc;
        if (!visited[nIdx]) {
          if (parent[nIdx] === -1 && nIdx !== startIdx) {
            parent[nIdx] = curr;
          }
          stack.push(nIdx);
          steps.push({ type: 'frontier', idx: nIdx });
        }
      }
    }

    const path = found ? reconstructPath(parent, startIdx, goalIdx) : [];
    return {
      found: found,
      reason: found ? 'ok' : 'unreachable',
      steps: steps,
      path: path,
      nodesExplored: nodesExplored,
      pathLength: path.length > 0 ? path.length - 1 : 0
    };
  }

  // Seguidor de pared (Regla de la mano derecha) con detección de ciclos dirigida
  function runWallFollower(maze, startIdx, goalIdx) {
    const cols = maze.cols;
    const rows = maze.rows;
    const walls = maze.walls;
    const total = cols * rows;

    const seenDirMask = new Uint8Array(total);
    const uniqueVisited = new Uint8Array(total);
    const steps = [];
    const pathStack = [startIdx];

    let curr = startIdx;
    let heading = 1; // Inicia mirando al Este
    let nodesExplored = 1;
    let found = curr === goalIdx;
    let reason = found ? 'ok' : 'cycle';

    uniqueVisited[curr] = 1;
    steps.push({ type: 'visit', idx: curr });

    const maxSteps = total * 4 + 16;
    let iter = 0;

    while (!found && iter < maxSteps) {
      iter++;
      const dirBit = 1 << heading;
      if ((seenDirMask[curr] & dirBit) !== 0) {
        reason = 'cycle';
        break;
      }
      seenDirMask[curr] |= dirBit;

      const c = curr % cols;
      const r = Math.floor(curr / cols);
      const mask = walls[curr];

      // Mano derecha: derecha -> frente -> izquierda -> atrás
      const order = [
        (heading + 1) & 3,
        heading,
        (heading + 3) & 3,
        (heading + 2) & 3
      ];

      let moved = false;
      for (let i = 0; i < 4; i++) {
        const d = order[i];
        if ((mask & DIRS[d].bit) !== 0) continue;
        const nc = c + DIRS[d].dc;
        const nr = r + DIRS[d].dr;
        if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;

        const nextIdx = nr * cols + nc;
        curr = nextIdx;
        heading = d;
        moved = true;

        if (!uniqueVisited[curr]) {
          uniqueVisited[curr] = 1;
          nodesExplored++;
        }
        steps.push({ type: 'visit', idx: curr });

        // Limpiar retrocesos inmediatos para mostrar la ruta ganadora limpia
        if (pathStack.length >= 2 && pathStack[pathStack.length - 2] === curr) {
          pathStack.pop();
        } else {
          pathStack.push(curr);
        }

        if (curr === goalIdx) {
          found = true;
          reason = 'ok';
        }
        break;
      }

      if (!moved) {
        reason = 'unreachable';
        break;
      }
    }

    const finalPath = found ? pathStack : [];
    return {
      found: found,
      reason: reason,
      steps: steps,
      path: finalPath,
      nodesExplored: nodesExplored,
      pathLength: finalPath.length > 0 ? finalPath.length - 1 : 0
    };
  }

  function solveMaze(maze, solverName, startOverride, goalOverride) {
    const startIdx = typeof startOverride === 'number' ? startOverride : maze.startIdx;
    const goalIdx = typeof goalOverride === 'number' ? goalOverride : maze.goalIdx;
    const t0 = nowMs();

    let res;
    switch (solverName) {
      case 'astar_euclidean':
        res = runWeightedSearch(maze, startIdx, goalIdx, 'astar_euclidean');
        break;
      case 'dijkstra':
        res = runWeightedSearch(maze, startIdx, goalIdx, 'dijkstra');
        break;
      case 'greedy':
        res = runWeightedSearch(maze, startIdx, goalIdx, 'greedy');
        break;
      case 'bfs':
        res = runBFS(maze, startIdx, goalIdx);
        break;
      case 'dfs':
        res = runDFS(maze, startIdx, goalIdx);
        break;
      case 'wall_follower':
        res = runWallFollower(maze, startIdx, goalIdx);
        break;
      case 'astar_manhattan':
      default:
        res = runWeightedSearch(maze, startIdx, goalIdx, 'astar_manhattan');
        break;
    }

    res.computeTimeMs = Math.max(0, Math.round((nowMs() - t0) * 100) / 100);
    res.solver = solverName;
    return res;
  }

  function getOptimalPath(maze, fromIdx, toIdx) {
    const start = typeof fromIdx === 'number' ? fromIdx : maze.startIdx;
    const goal = typeof toIdx === 'number' ? toIdx : maze.goalIdx;
    const res = runBFS(maze, start, goal);
    return res.path;
  }

  const api = {
    MinHeap: MinHeap,
    solveMaze: solveMaze,
    getOptimalPath: getOptimalPath
  };

  root.Laberinto = root.Laberinto || {};
  root.Laberinto.solver = api;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
