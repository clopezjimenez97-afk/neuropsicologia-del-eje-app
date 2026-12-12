(function (root) {
  'use strict';

  const L = root.Laberinto || {};
  const prng = L.prng;
  const cfgMod = L.config;
  const mazeMod = L.maze;
  const solverMod = L.solver;
  const audioMod = L.audio;
  const renderer = L.renderer;

  const SOLVER_LABELS = {
    astar_manhattan: 'A* Manhattan',
    astar_euclidean: 'A* Euclidiana',
    bfs: 'BFS',
    dijkstra: 'Dijkstra',
    dfs: 'DFS',
    greedy: 'Voraz (Greedy)',
    wall_follower: 'Mano derecha'
  };

  let cfg = cfgMod.sanitizeConfig(cfgMod.DEFAULT_CONFIG);
  let maze = null;
  let optimalSteps = -1;
  let layout = null;
  let isEmbedMode = false;
  let drawerOpen = true;
  let activeTool = 'move'; // 'move' | 'edit_wall' | 'set_start' | 'set_goal'

  const state = {
    activeWalls: null,
    isGeneratingAnim: false,
    genCursor: 0,
    genAccum: 0,
    genActiveCell: -1,

    playerIdx: 0,
    playerTrail: [],
    stepsCount: 0,
    hintsUsed: 0,
    hintPath: null,
    seenCells: null,

    playStarted: false,
    playFinished: false,
    playStartPerf: 0,
    playElapsedMs: 0,

    solverVisited: null,
    solverFrontier: null,
    solverSteps: [],
    solverStepIdx: 0,
    solverAccum: 0,
    solverResult: null,
    solutionPath: null,
    solutionDrawCount: 0,
    solutionAccum: 0,
    solverState: 'idle', // 'idle' | 'running' | 'paused' | 'done'

    raceState: 'ready', // 'ready' | 'running' | 'finished'
    raceStartPerf: 0,
    raceElapsedMs: 0,
    raceAiPath: [],
    raceAiCursor: 0,
    raceAiAccum: 0,
    aiIdx: -1,
    aiTrail: [],

    hoverTool: null
  };

  let heldDir = null;
  let lastKeyMovePerf = 0;
  let pointerDragging = false;
  let dragAnchor = null;
  let lastRafTime = 0;
  let toastTimer = null;

  function $(id) {
    return document.getElementById(id);
  }

  function formatDuration(ms) {
    const safeMs = Math.max(0, ms);
    const totalSec = safeMs / 1000;
    const mins = Math.floor(totalSec / 60);
    const secs = Math.floor(totalSec % 60);
    const tenths = Math.floor((safeMs % 1000) / 100);
    return String(mins).padStart(2, '0') + ':' + String(secs).padStart(2, '0') + '.' + tenths;
  }

  function showToast(msg, isError) {
    const el = $('toast-status');
    if (!el) return;
    el.textContent = msg;
    el.style.color = isError ? 'var(--ui-danger)' : 'var(--ui-success)';
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.textContent = '';
    }, 2600);
  }

  function isDarkHex(hex) {
    if (!hex || hex.charAt(0) !== '#' || hex.length !== 7) return false;
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return (0.299 * r + 0.587 * g + 0.114 * b) < 120;
  }

  function applyUITheme() {
    const darkTheme = cfg.theme === 'blueprint' || cfg.theme === 'obsidian' || (cfg.theme === 'custom' && isDarkHex(cfg.floorColor));
    if (darkTheme) {
      document.body.setAttribute('data-ui-dark', 'true');
    } else {
      document.body.removeAttribute('data-ui-dark');
    }
  }

  function updateDpadVisibility() {
    const dpad = $('touch-dpad');
    if (!dpad) return;
    let show = false;
    if (cfg.showDpad === 'on') {
      show = true;
    } else if (cfg.showDpad === 'auto') {
      const hasTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
      show = window.innerWidth <= 960 || hasTouch;
    }
    const modeAllows = cfg.gameMode === 'play' || cfg.gameMode === 'race';
    dpad.classList.toggle('is-visible', show && modeAllows);
  }

  function setDrawerOpen(open) {
    drawerOpen = Boolean(open);
    const drawer = $('params-drawer');
    const backdrop = $('drawer-backdrop');
    const toggleBtn = $('btn-toggle-drawer');
    if (drawer) drawer.classList.toggle('is-collapsed', !drawerOpen);
    if (backdrop) backdrop.classList.toggle('is-open', drawerOpen && window.innerWidth <= 960);
    if (toggleBtn) toggleBtn.setAttribute('aria-expanded', drawerOpen ? 'true' : 'false');
    setTimeout(renderCurrent, 190);
  }

  function getBestScoreKey() {
    if (!maze) return '';
    return maze.cols + 'x' + maze.rows + '|' + maze.generator + '|' + maze.braidPercent + '|' + maze.seed + '|' + cfg.startGoalMode;
  }

  function updateExportFields() {
    const urlInput = $('export-url-input');
    const iframeBox = $('export-iframe-code');
    if (!urlInput || !iframeBox) return;

    const encoded = cfgMod.encodeConfigToParam(cfg);
    let baseUrl = '';
    try {
      baseUrl = window.location.origin + window.location.pathname;
    } catch (e) {
      baseUrl = './index.html';
    }
    if (baseUrl.indexOf('http') !== 0) {
      baseUrl = 'https://tudominio.com/laberinto/';
    }

    const shareUrl = baseUrl + (encoded ? '?cfg=' + encoded : '');
    const embedUrl = baseUrl + '?embed=1' + (encoded ? '&cfg=' + encoded : '');
    urlInput.value = shareUrl;
    iframeBox.value = '<iframe src="' + embedUrl + '" width="100%" height="680" style="border:0;border-radius:12px;" loading="lazy" title="Laberinto interactivo"></iframe>';
  }

  function syncControlsFromConfig() {
    applyUITheme();
    audioMod.configure(cfg.soundEnabled, cfg.soundVolume);

    // Segmented mode buttons
    const modeBtns = document.querySelectorAll('#mode-switch .seg-btn');
    for (let i = 0; i < modeBtns.length; i++) {
      const active = modeBtns[i].dataset.mode === cfg.gameMode;
      modeBtns[i].classList.toggle('is-active', active);
      modeBtns[i].setAttribute('aria-selected', active ? 'true' : 'false');
    }

    // Laberinto
    $('param-cols-range').value = cfg.cols;
    $('param-cols-num').value = cfg.cols;
    $('param-cols-val').textContent = cfg.cols;
    $('param-rows-range').value = cfg.rows;
    $('param-rows-num').value = cfg.rows;
    $('param-rows-val').textContent = cfg.rows;
    $('param-rows-range').disabled = cfg.lockSquare;
    $('param-rows-num').disabled = cfg.lockSquare;
    $('param-lock-square').checked = cfg.lockSquare;
    $('param-generator').value = cfg.generator;
    $('param-braid-range').value = cfg.braidPercent;
    $('param-braid-val').textContent = cfg.braidPercent + '%';
    $('param-seed').value = cfg.seed;
    $('param-start-goal').value = cfg.startGoalMode;
    $('param-anim-gen').checked = cfg.animateGeneration;
    $('param-gen-speed').value = cfg.generationSpeed;
    $('param-gen-speed-val').textContent = cfg.generationSpeed + '×';

    // Juego
    $('param-fog').checked = cfg.fogOfWar;
    $('param-vision-range').value = cfg.visionRadius;
    $('param-vision-val').textContent = cfg.visionRadius + ' celdas';
    $('param-fog-memory').checked = cfg.fogMemory;
    $('param-time-limit-on').checked = cfg.timeLimitEnabled;
    $('param-time-limit-sec').value = cfg.timeLimitSeconds;
    $('param-time-limit-val').textContent = cfg.timeLimitSeconds + ' s';
    $('param-move-repeat').value = cfg.moveRepeatMs;
    $('param-move-repeat-val').textContent = cfg.moveRepeatMs + ' ms';
    $('param-auto-slide').checked = cfg.autoSlideCorridors;
    $('param-show-trail').checked = cfg.showTrail;
    $('param-erase-backtrack').checked = cfg.eraseBacktrack;
    $('param-max-hints').value = cfg.maxHints;
    $('param-max-hints-val').textContent = cfg.maxHints === -1 ? 'Ilimitadas' : String(cfg.maxHints);
    $('param-hint-length').value = cfg.hintLength;
    $('param-hint-length-val').textContent = cfg.hintLength === 0 ? 'Completa' : cfg.hintLength + ' pasos';
    $('param-show-dpad').value = cfg.showDpad;
    $('param-sound-on').checked = cfg.soundEnabled;
    $('param-sound-vol').value = cfg.soundVolume;
    $('param-sound-vol-val').textContent = cfg.soundVolume + '%';

    // IA
    $('param-solver').value = cfg.solver;
    $('param-solver-speed').value = cfg.solverSpeed;
    $('param-solver-speed-val').textContent = cfg.solverSpeed + ' pasos/s';
    $('param-show-visited').checked = cfg.showVisitedNodes;
    $('param-show-frontier').checked = cfg.showFrontierNodes;
    $('param-anim-path').checked = cfg.animateSolutionPath;

    // Estilo
    $('param-theme').value = cfg.theme;
    $('color-wall').value = cfg.wallColor;
    $('color-floor').value = cfg.floorColor;
    $('color-player').value = cfg.playerColor;
    $('color-start').value = cfg.startColor;
    $('color-goal').value = cfg.goalColor;
    $('color-path').value = cfg.pathColor;
    $('color-visited').value = cfg.visitedColor;
    $('color-frontier').value = cfg.frontierColor;
    $('color-trail').value = cfg.trailColor;
    $('param-wall-style').value = cfg.wallStyle;
    $('param-wall-thickness').value = cfg.wallThickness;
    $('param-wall-thickness-val').textContent = cfg.wallThickness.toFixed(2);
    $('param-wall-radius').value = cfg.wallRadius;
    $('param-wall-radius-val').textContent = cfg.wallRadius + '%';
    $('param-zoom-mode').value = cfg.zoomMode;
    $('param-cell-size').value = cfg.cellSize;
    $('param-cell-size-val').textContent = cfg.cellSize + ' px';
    $('param-cell-size').disabled = cfg.zoomMode !== 'manual';

    updateDpadVisibility();
    updateExportFields();
  }

  function revealVisionAround(idx) {
    if (!maze || !state.seenCells) return;
    const cols = maze.cols;
    const rows = maze.rows;
    const pc = idx % cols;
    const pr = Math.floor(idx / cols);
    const rad = cfg.visionRadius;
    const radSq = rad * rad;
    const rMin = Math.max(0, pr - rad);
    const rMax = Math.min(rows - 1, pr + rad);
    const cMin = Math.max(0, pc - rad);
    const cMax = Math.min(cols - 1, pc + rad);
    for (let r = rMin; r <= rMax; r++) {
      for (let c = cMin; c <= cMax; c++) {
        const dx = c - pc;
        const dy = r - pr;
        if (dx * dx + dy * dy <= radSq) {
          state.seenCells[r * cols + c] = 1;
        }
      }
    }
  }

  function recomputeOptimal() {
    if (!maze) return;
    const optPath = solverMod.getOptimalPath(maze, maze.startIdx, maze.goalIdx);
    optimalSteps = optPath.length > 0 ? optPath.length - 1 : -1;
  }

  function closeOverlay() {
    $('stage-overlay').classList.remove('is-open');
  }

  function openOverlay(opts) {
    const badge = $('overlay-badge');
    badge.textContent = opts.badge || 'Resultado';
    badge.className = 'overlay-badge ' + (opts.badgeClass || '');
    $('overlay-title').textContent = opts.title || '';
    $('overlay-desc').textContent = opts.desc || '';
    $('overlay-stat-time').textContent = opts.timeText || '—';
    $('overlay-stat-steps').textContent = opts.stepsText || '—';
    $('overlay-stat-opt').textContent = opts.optText || '—';
    $('stage-overlay').classList.add('is-open');
  }

  function updateHUD() {
    const playGroup = $('hud-play-group');
    const solveGroup = $('hud-solve-group');
    const raceGroup = $('hud-race-group');

    playGroup.hidden = cfg.gameMode !== 'play';
    solveGroup.hidden = cfg.gameMode !== 'solve';
    raceGroup.hidden = cfg.gameMode !== 'race';
    $('btn-skip-gen').hidden = !state.isGeneratingAnim;
    $('btn-hint').disabled = cfg.gameMode === 'solve' || cfg.maxHints === 0 || (cfg.maxHints > 0 && state.hintsUsed >= cfg.maxHints);

    if (cfg.gameMode === 'play') {
      let displayMs = state.playElapsedMs;
      if (cfg.timeLimitEnabled) {
        const rem = Math.max(0, cfg.timeLimitSeconds * 1000 - state.playElapsedMs);
        displayMs = rem;
        $('hud-time').style.color = rem <= 10000 ? 'var(--ui-danger)' : '';
      } else {
        $('hud-time').style.color = '';
      }
      $('hud-time').textContent = formatDuration(displayMs);
      $('hud-steps').textContent = state.stepsCount + ' / ' + (optimalSteps >= 0 ? optimalSteps : '∞');
      $('hud-hints').textContent = cfg.maxHints === -1 ? '∞' : String(Math.max(0, cfg.maxHints - state.hintsUsed));
      const best = cfgMod.loadBestScore(getBestScoreKey());
      $('hud-best').textContent = best ? formatDuration(best.timeMs) : '—';
    } else if (cfg.gameMode === 'solve') {
      $('hud-solver-name').textContent = SOLVER_LABELS[cfg.solver] || cfg.solver;
      let visitedCount = 0;
      if (state.solverVisited) {
        for (let i = 0; i < state.solverVisited.length; i++) {
          if (state.solverVisited[i]) visitedCount++;
        }
      }
      $('hud-nodes').textContent = String(visitedCount);
      if (state.solverResult) {
        $('hud-path-len').textContent = state.solverResult.found ? String(state.solverResult.pathLength) : 'Sin ruta';
        $('hud-compute-ms').textContent = state.solverResult.computeTimeMs + ' ms';
      } else {
        $('hud-path-len').textContent = '—';
        $('hud-compute-ms').textContent = '0 ms';
      }
      const toggleBtn = $('btn-solver-toggle');
      if (state.solverState === 'running') toggleBtn.textContent = 'Pausar';
      else if (state.solverState === 'done') toggleBtn.textContent = 'Repetir';
      else toggleBtn.textContent = 'Reanudar';
    } else if (cfg.gameMode === 'race') {
      $('hud-race-time').textContent = formatDuration(state.raceElapsedMs);
      const totalDist = optimalSteps > 0 ? optimalSteps : 1;
      const pDist = mazeMod.bfsDistances(maze.walls, maze.cols, maze.rows, state.playerIdx).dist[maze.goalIdx];
      const pPct = pDist === -1 ? 0 : Math.max(0, Math.min(100, Math.round((1 - pDist / totalDist) * 100)));
      const aiTotal = state.raceAiPath.length > 1 ? state.raceAiPath.length - 1 : 1;
      const aiPct = state.raceAiPath.length > 1 ? Math.round((state.raceAiCursor / aiTotal) * 100) : 0;
      $('hud-race-player').textContent = pPct + '%';
      $('hud-race-ai').textContent = aiPct + '%';
      $('btn-race-start').textContent = state.raceState === 'running' ? 'En curso…' : (state.raceState === 'finished' ? 'Reiniciar carrera' : 'Iniciar carrera');
    }
  }

  function renderCurrent() {
    if (!maze) return;
    const canvas = $('maze-canvas');
    const viewport = $('maze-viewport');
    layout = renderer.renderCanvas(canvas, maze, cfg, state, viewport);
  }

  function resetRunState() {
    closeOverlay();
    const total = maze.cols * maze.rows;

    state.playerIdx = maze.startIdx;
    state.playerTrail = [maze.startIdx];
    state.stepsCount = 0;
    state.hintsUsed = 0;
    state.hintPath = null;
    state.seenCells = new Uint8Array(total);
    revealVisionAround(maze.startIdx);

    state.playStarted = false;
    state.playFinished = false;
    state.playStartPerf = 0;
    state.playElapsedMs = 0;

    state.solverVisited = null;
    state.solverFrontier = null;
    state.solverSteps = [];
    state.solverStepIdx = 0;
    state.solverAccum = 0;
    state.solverResult = null;
    state.solutionPath = null;
    state.solutionDrawCount = 0;
    state.solutionAccum = 0;
    state.solverState = 'idle';

    state.raceState = 'ready';
    state.raceStartPerf = 0;
    state.raceElapsedMs = 0;
    state.raceAiPath = [];
    state.raceAiCursor = 0;
    state.raceAiAccum = 0;
    state.aiIdx = maze.startIdx;
    state.aiTrail = [maze.startIdx];

    if (cfg.gameMode === 'solve' && !state.isGeneratingAnim) {
      prepareSolver(true);
    } else if (cfg.gameMode === 'race' && !state.isGeneratingAnim) {
      prepareRace();
    }

    updateHUD();
    renderCurrent();
  }

  function prepareSolver(autoRun) {
    if (!maze) return;
    const total = maze.cols * maze.rows;
    const res = solverMod.solveMaze(maze, cfg.solver, maze.startIdx, maze.goalIdx);
    state.solverResult = res;
    state.solverSteps = res.steps;
    state.solverStepIdx = 0;
    state.solverAccum = 0;
    state.solverVisited = new Uint8Array(total);
    state.solverFrontier = new Uint8Array(total);
    state.solutionPath = res.path;
    state.solutionDrawCount = 0;
    state.solutionAccum = 0;
    state.solverState = autoRun ? 'running' : 'paused';
    updateHUD();
    renderCurrent();
  }

  function applyOneSolverStep() {
    if (!state.solverResult) return false;
    if (state.solverStepIdx < state.solverSteps.length) {
      const ev = state.solverSteps[state.solverStepIdx++];
      if (ev.type === 'frontier') {
        state.solverFrontier[ev.idx] = 1;
      } else if (ev.type === 'visit') {
        state.solverFrontier[ev.idx] = 0;
        state.solverVisited[ev.idx] = 1;
      }
      return true;
    }
    if (state.solverResult.found && state.solutionDrawCount < state.solutionPath.length) {
      if (!cfg.animateSolutionPath) {
        state.solutionDrawCount = state.solutionPath.length;
      } else {
        state.solutionDrawCount++;
      }
      return true;
    }
    state.solverState = 'done';
    if (!state.solverResult.found) {
      const msg = state.solverResult.reason === 'cycle'
        ? 'El seguidor de pared detectó un ciclo (usa A* o BFS para laberintos con bucles).'
        : 'No existe ruta entre Inicio y Meta.';
      showToast(msg, true);
    }
    return false;
  }

  function finishSolverInstant() {
    if (!state.solverResult) prepareSolver(false);
    while (state.solverStepIdx < state.solverSteps.length) {
      const ev = state.solverSteps[state.solverStepIdx++];
      if (ev.type === 'frontier') state.solverFrontier[ev.idx] = 1;
      else if (ev.type === 'visit') {
        state.solverFrontier[ev.idx] = 0;
        state.solverVisited[ev.idx] = 1;
      }
    }
    state.solutionDrawCount = state.solutionPath ? state.solutionPath.length : 0;
    state.solverState = 'done';
    if (state.solverResult && !state.solverResult.found) {
      showToast(
        state.solverResult.reason === 'cycle'
          ? 'Ciclo detectado en Seguidor de Pared.'
          : 'No existe ruta entre Inicio y Meta.',
        true
      );
    }
    updateHUD();
    renderCurrent();
  }

  function prepareRace() {
    if (!maze) return;
    const res = solverMod.solveMaze(maze, cfg.solver, maze.startIdx, maze.goalIdx);
    state.raceAiPath = res.found ? res.path : [];
    state.raceAiCursor = 0;
    state.raceAiAccum = 0;
    state.aiIdx = maze.startIdx;
    state.aiTrail = [maze.startIdx];
    state.raceState = 'ready';
    state.raceElapsedMs = 0;
    if (!res.found) {
      showToast('La IA no puede resolver con este algoritmo/laberinto.', true);
    }
  }

  function startRace() {
    if (state.isGeneratingAnim) finishGenerationAnim();
    if (state.raceState === 'finished') {
      resetRunState();
    }
    if (state.raceAiPath.length === 0) {
      prepareRace();
    }
    state.raceState = 'running';
    state.raceStartPerf = performance.now();
    updateHUD();
  }

  function rebuildMaze(opts) {
    const animateIfEnabled = opts && opts.animateIfEnabled;
    maze = mazeMod.generateMaze({
      cols: cfg.cols,
      rows: cfg.rows,
      generator: cfg.generator,
      braidPercent: cfg.braidPercent,
      seed: cfg.seed,
      startGoalMode: cfg.startGoalMode,
      customStart: cfg.customStart,
      customGoal: cfg.customGoal
    });
    recomputeOptimal();

    if (animateIfEnabled && cfg.animateGeneration && maze.events.length > 0) {
      state.activeWalls = mazeMod.createInitialAnimWalls(maze);
      state.isGeneratingAnim = true;
      state.genCursor = 0;
      state.genAccum = 0;
      state.genActiveCell = -1;
    } else {
      state.activeWalls = null;
      state.isGeneratingAnim = false;
      state.genCursor = 0;
      state.genActiveCell = -1;
    }

    resetRunState();
  }

  function finishGenerationAnim() {
    if (!state.isGeneratingAnim) return;
    state.isGeneratingAnim = false;
    state.activeWalls = null;
    state.genActiveCell = -1;
    if (cfg.gameMode === 'solve') prepareSolver(true);
    else if (cfg.gameMode === 'race') prepareRace();
    updateHUD();
    renderCurrent();
  }

  function pushTrailStep(nextIdx) {
    if (cfg.eraseBacktrack && state.playerTrail.length >= 2 && state.playerTrail[state.playerTrail.length - 2] === nextIdx) {
      state.playerTrail.pop();
    } else {
      state.playerTrail.push(nextIdx);
    }
  }

  function handlePlayerWin() {
    if (cfg.gameMode === 'play') {
      state.playFinished = true;
      state.playElapsedMs = state.playStarted ? performance.now() - state.playStartPerf : 0;
      audioMod.playWin();
      cfgMod.saveBestScore(getBestScoreKey(), {
        timeMs: Math.round(state.playElapsedMs),
        steps: state.stepsCount
      });
      updateHUD();
      openOverlay({
        badge: 'Completado',
        badgeClass: 'is-win',
        title: '¡Laberinto resuelto!',
        desc: 'Alcanzaste la meta en ' + state.stepsCount + ' pasos.',
        timeText: formatDuration(state.playElapsedMs),
        stepsText: String(state.stepsCount),
        optText: optimalSteps >= 0 ? String(optimalSteps) : '—'
      });
    } else if (cfg.gameMode === 'race') {
      state.raceState = 'finished';
      state.raceElapsedMs = performance.now() - state.raceStartPerf;
      audioMod.playWin();
      updateHUD();
      openOverlay({
        badge: 'Victoria',
        badgeClass: 'is-win',
        title: '¡Ganaste a la IA!',
        desc: 'Completaste el laberinto antes que ' + (SOLVER_LABELS[cfg.solver] || cfg.solver) + '.',
        timeText: formatDuration(state.raceElapsedMs),
        stepsText: String(state.stepsCount),
        optText: optimalSteps >= 0 ? String(optimalSteps) : '—'
      });
    }
  }

  function movePlayerDir(dirIdx) {
    if (!maze || state.isGeneratingAnim) return false;
    if (cfg.gameMode !== 'play' && cfg.gameMode !== 'race') return false;
    if (cfg.gameMode === 'play' && state.playFinished) return false;
    if (cfg.gameMode === 'race' && state.raceState === 'finished') return false;

    const nextIdx = mazeMod.stepIndex(maze, state.playerIdx, dirIdx);
    if (nextIdx === -1) {
      audioMod.playWallBump();
      return false;
    }

    if (cfg.gameMode === 'play' && !state.playStarted) {
      state.playStarted = true;
      state.playStartPerf = performance.now();
    } else if (cfg.gameMode === 'race' && state.raceState === 'ready') {
      startRace();
    }

    state.playerIdx = nextIdx;
    state.stepsCount++;
    pushTrailStep(nextIdx);
    revealVisionAround(nextIdx);
    state.hintPath = null;
    audioMod.playStep();

    if (cfg.autoSlideCorridors && state.playerIdx !== maze.goalIdx) {
      const maxSlide = maze.cols + maze.rows;
      let slid = 0;
      while (slid < maxSlide) {
        if (state.playerIdx === maze.goalIdx) break;
        const exits = mazeMod.countOpenPassages(maze.walls[state.playerIdx]);
        if (exits > 2) break;
        const fwd = mazeMod.stepIndex(maze, state.playerIdx, dirIdx);
        if (fwd === -1) break;
        state.playerIdx = fwd;
        state.stepsCount++;
        pushTrailStep(fwd);
        revealVisionAround(fwd);
        slid++;
      }
    }

    if (state.playerIdx === maze.goalIdx) {
      handlePlayerWin();
    } else {
      updateHUD();
    }
    renderCurrent();
    return true;
  }

  function undoLastStep() {
    if (!maze || state.isGeneratingAnim) return;
    if (cfg.gameMode !== 'play' || state.playFinished) return;
    if (state.playerTrail.length < 2) return;
    state.playerTrail.pop();
    state.playerIdx = state.playerTrail[state.playerTrail.length - 1];
    state.stepsCount++;
    revealVisionAround(state.playerIdx);
    updateHUD();
    renderCurrent();
  }

  function requestHint() {
    if (!maze || state.isGeneratingAnim) return;
    if (cfg.gameMode === 'solve') {
      prepareSolver(true);
      return;
    }
    if (cfg.maxHints === 0) {
      showToast('Pistas desactivadas en parámetros.', true);
      return;
    }
    if (cfg.maxHints > 0 && state.hintsUsed >= cfg.maxHints) {
      showToast('Alcanzaste el límite de pistas.', true);
      return;
    }
    const path = solverMod.getOptimalPath(maze, state.playerIdx, maze.goalIdx);
    if (path.length < 2) {
      showToast('No hay ruta hacia la meta.', true);
      return;
    }
    state.hintPath = cfg.hintLength === 0 ? path : path.slice(0, cfg.hintLength + 1);
    state.hintsUsed++;
    audioMod.playHint();
    updateHUD();
    renderCurrent();
  }

  function updateConfig(patch, opts) {
    const options = opts || {};
    cfg = cfgMod.sanitizeConfig(Object.assign({}, cfg, patch));
    if (!isEmbedMode) cfgMod.saveStoredConfig(cfg);
    syncControlsFromConfig();

    if (options.rebuild) {
      rebuildMaze({ animateIfEnabled: options.animate });
    } else if (options.recomputeStartGoal) {
      const sgRng = prng.mulberry32(cfg.seed + '|sg|' + cfg.startGoalMode);
      const sg = mazeMod.resolveStartGoal(
        maze.walls,
        maze.cols,
        maze.rows,
        cfg.startGoalMode,
        cfg.customStart,
        cfg.customGoal,
        sgRng
      );
      maze.startIdx = sg.startIdx;
      maze.goalIdx = sg.goalIdx;
      recomputeOptimal();
      resetRunState();
    } else {
      if (options.resetSolver && cfg.gameMode === 'solve') {
        prepareSolver(true);
      } else if (options.resetRace && cfg.gameMode === 'race') {
        prepareRace();
      }
      updateHUD();
      renderCurrent();
    }
  }

  function setActiveTool(tool) {
    activeTool = tool;
    state.hoverTool = null;
    const btns = document.querySelectorAll('#canvas-tools .tool-btn');
    for (let i = 0; i < btns.length; i++) {
      btns[i].classList.toggle('is-active', btns[i].dataset.tool === tool);
    }
    const canvas = $('maze-canvas');
    canvas.classList.remove('tool-wall', 'tool-point');
    if (tool === 'edit_wall') canvas.classList.add('tool-wall');
    else if (tool === 'set_start' || tool === 'set_goal') canvas.classList.add('tool-point');
    renderCurrent();
  }

  function bindAllEvents() {
    // Modo superior
    const modeBtns = document.querySelectorAll('#mode-switch .seg-btn');
    for (let i = 0; i < modeBtns.length; i++) {
      modeBtns[i].addEventListener('click', function () {
        const nextMode = this.dataset.mode;
        if (nextMode === cfg.gameMode) return;
        updateConfig({ gameMode: nextMode });
        resetRunState();
      });
    }

    // Acciones cabecera
    $('btn-new-maze').addEventListener('click', function () {
      updateConfig({ seed: prng.randomSeedCode() }, { rebuild: true, animate: true });
    });
    $('btn-hint').addEventListener('click', requestHint);
    $('btn-reset-run').addEventListener('click', resetRunState);
    $('btn-toggle-drawer').addEventListener('click', function () {
      setDrawerOpen(!drawerOpen);
    });
    $('btn-close-drawer').addEventListener('click', function () {
      setDrawerOpen(false);
    });
    $('drawer-backdrop').addEventListener('click', function () {
      setDrawerOpen(false);
    });
    $('btn-embed-params').addEventListener('click', function () {
      setDrawerOpen(!drawerOpen);
    });

    // Botones HUD Solve & Race & Gen
    $('btn-skip-gen').addEventListener('click', finishGenerationAnim);
    $('btn-solver-toggle').addEventListener('click', function () {
      if (!state.solverResult || state.solverState === 'done') {
        prepareSolver(true);
      } else if (state.solverState === 'running') {
        state.solverState = 'paused';
      } else {
        state.solverState = 'running';
      }
      updateHUD();
    });
    $('btn-solver-step').addEventListener('click', function () {
      if (!state.solverResult) prepareSolver(false);
      state.solverState = 'paused';
      applyOneSolverStep();
      updateHUD();
      renderCurrent();
    });
    $('btn-solver-instant').addEventListener('click', finishSolverInstant);
    $('btn-solver-clear').addEventListener('click', function () {
      prepareSolver(false);
    });
    $('btn-race-start').addEventListener('click', startRace);

    // Herramientas lienzo
    const toolBtns = document.querySelectorAll('#canvas-tools .tool-btn');
    for (let i = 0; i < toolBtns.length; i++) {
      toolBtns[i].addEventListener('click', function () {
        setActiveTool(this.dataset.tool);
      });
    }

    // Overlay buttons
    $('btn-overlay-replay').addEventListener('click', resetRunState);
    $('btn-overlay-new').addEventListener('click', function () {
      closeOverlay();
      updateConfig({ seed: prng.randomSeedCode() }, { rebuild: true, animate: true });
    });
    $('btn-overlay-close').addEventListener('click', closeOverlay);

    // Tabs del Drawer
    const tabBtns = document.querySelectorAll('.drawer-tabs .tab-btn');
    for (let i = 0; i < tabBtns.length; i++) {
      tabBtns[i].addEventListener('click', function () {
        const target = this.dataset.tab;
        for (let j = 0; j < tabBtns.length; j++) {
          const isAct = tabBtns[j].dataset.tab === target;
          tabBtns[j].classList.toggle('is-active', isAct);
          tabBtns[j].setAttribute('aria-selected', isAct ? 'true' : 'false');
        }
        const panels = document.querySelectorAll('.drawer-body .tab-panel');
        for (let j = 0; j < panels.length; j++) {
          panels[j].classList.toggle('is-active', panels[j].id === 'tab-' + target);
        }
      });
    }

    // Presets
    $('preset-select').addEventListener('change', function () {
      const preset = cfgMod.PRESETS[this.value];
      if (!preset) return;
      const patch = Object.assign({}, preset.patch);
      if (preset.patch.theme) {
        Object.assign(patch, cfgMod.applyThemeColors(cfg, preset.patch.theme));
      }
      updateConfig(patch, { rebuild: true, animate: false });
      showToast('Preajuste cargado: ' + preset.label);
    });

    // Parámetros Tab Laberinto
    function onDimChange(key, val) {
      $('preset-select').value = '';
      const patch = {};
      patch[key] = val;
      if (cfg.lockSquare) {
        patch.cols = val;
        patch.rows = val;
      }
      updateConfig(patch, { rebuild: true, animate: false });
    }
    $('param-cols-range').addEventListener('input', function () { onDimChange('cols', this.value); });
    $('param-cols-num').addEventListener('change', function () { onDimChange('cols', this.value); });
    $('param-rows-range').addEventListener('input', function () { onDimChange('rows', this.value); });
    $('param-rows-num').addEventListener('change', function () { onDimChange('rows', this.value); });
    $('param-lock-square').addEventListener('change', function () {
      updateConfig({ lockSquare: this.checked, rows: this.checked ? cfg.cols : cfg.rows }, { rebuild: this.checked && cfg.rows !== cfg.cols });
    });
    $('param-generator').addEventListener('change', function () {
      $('preset-select').value = '';
      updateConfig({ generator: this.value }, { rebuild: true, animate: cfg.animateGeneration });
    });
    $('param-braid-range').addEventListener('input', function () {
      $('preset-select').value = '';
      updateConfig({ braidPercent: this.value }, { rebuild: true, animate: false });
    });
    $('btn-apply-seed').addEventListener('click', function () {
      updateConfig({ seed: $('param-seed').value }, { rebuild: true, animate: cfg.animateGeneration });
    });
    $('param-seed').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        updateConfig({ seed: this.value }, { rebuild: true, animate: cfg.animateGeneration });
      }
    });
    $('btn-random-seed').addEventListener('click', function () {
      updateConfig({ seed: prng.randomSeedCode() }, { rebuild: true, animate: cfg.animateGeneration });
    });
    $('param-start-goal').addEventListener('change', function () {
      updateConfig({ startGoalMode: this.value }, { recomputeStartGoal: true });
    });
    $('param-anim-gen').addEventListener('change', function () {
      updateConfig({ animateGeneration: this.checked });
    });
    $('param-gen-speed').addEventListener('input', function () {
      updateConfig({ generationSpeed: this.value });
    });

    // Parámetros Tab Juego
    $('param-fog').addEventListener('change', function () { updateConfig({ fogOfWar: this.checked }); });
    $('param-vision-range').addEventListener('input', function () {
      updateConfig({ visionRadius: this.value });
      revealVisionAround(state.playerIdx);
      renderCurrent();
    });
    $('param-fog-memory').addEventListener('change', function () { updateConfig({ fogMemory: this.checked }); });
    $('param-time-limit-on').addEventListener('change', function () { updateConfig({ timeLimitEnabled: this.checked }); });
    $('param-time-limit-sec').addEventListener('input', function () { updateConfig({ timeLimitSeconds: this.value }); });
    $('param-move-repeat').addEventListener('input', function () { updateConfig({ moveRepeatMs: this.value }); });
    $('param-auto-slide').addEventListener('change', function () { updateConfig({ autoSlideCorridors: this.checked }); });
    $('param-show-trail').addEventListener('change', function () { updateConfig({ showTrail: this.checked }); });
    $('param-erase-backtrack').addEventListener('change', function () { updateConfig({ eraseBacktrack: this.checked }); });
    $('param-max-hints').addEventListener('input', function () { updateConfig({ maxHints: this.value }); });
    $('param-hint-length').addEventListener('input', function () { updateConfig({ hintLength: this.value }); });
    $('param-show-dpad').addEventListener('change', function () { updateConfig({ showDpad: this.value }); });
    $('param-sound-on').addEventListener('change', function () { updateConfig({ soundEnabled: this.checked }); });
    $('param-sound-vol').addEventListener('input', function () { updateConfig({ soundVolume: this.value }); });

    // Parámetros Tab IA
    $('param-solver').addEventListener('change', function () {
      updateConfig({ solver: this.value }, { resetSolver: true, resetRace: true });
    });
    $('param-solver-speed').addEventListener('input', function () { updateConfig({ solverSpeed: this.value }); });
    $('param-show-visited').addEventListener('change', function () { updateConfig({ showVisitedNodes: this.checked }); });
    $('param-show-frontier').addEventListener('change', function () { updateConfig({ showFrontierNodes: this.checked }); });
    $('param-anim-path').addEventListener('change', function () { updateConfig({ animateSolutionPath: this.checked }); });
    $('btn-ia-solve-now').addEventListener('click', function () {
      updateConfig({ gameMode: 'solve' });
      prepareSolver(true);
    });
    $('btn-ia-instant-now').addEventListener('click', function () {
      updateConfig({ gameMode: 'solve' });
      finishSolverInstant();
    });

    // Parámetros Tab Estilo
    $('param-theme').addEventListener('change', function () {
      if (this.value === 'custom') {
        updateConfig({ theme: 'custom' });
        return;
      }
      const next = cfgMod.applyThemeColors(cfg, this.value);
      updateConfig(next);
    });

    const colorMap = [
      ['color-wall', 'wallColor'],
      ['color-floor', 'floorColor'],
      ['color-player', 'playerColor'],
      ['color-start', 'startColor'],
      ['color-goal', 'goalColor'],
      ['color-path', 'pathColor'],
      ['color-visited', 'visitedColor'],
      ['color-frontier', 'frontierColor'],
      ['color-trail', 'trailColor']
    ];
    for (let i = 0; i < colorMap.length; i++) {
      (function (elId, key) {
        $(elId).addEventListener('input', function () {
          const patch = { theme: 'custom' };
          patch[key] = this.value;
          updateConfig(patch);
        });
      })(colorMap[i][0], colorMap[i][1]);
    }

    $('param-wall-style').addEventListener('change', function () { updateConfig({ wallStyle: this.value }); });
    $('param-wall-thickness').addEventListener('input', function () { updateConfig({ wallThickness: this.value }); });
    $('param-wall-radius').addEventListener('input', function () { updateConfig({ wallRadius: this.value }); });
    $('param-zoom-mode').addEventListener('change', function () { updateConfig({ zoomMode: this.value }); });
    $('param-cell-size').addEventListener('input', function () { updateConfig({ cellSize: this.value }); });

    // Parámetros Tab Exportar
    $('btn-copy-url').addEventListener('click', function () {
      copyText($('export-url-input').value, 'Enlace copiado al portapapeles.');
    });
    $('btn-copy-iframe').addEventListener('click', function () {
      copyText($('export-iframe-code').value, 'Código iframe copiado.');
    });
    $('btn-download-png').addEventListener('click', function () {
      if (!maze) return;
      const dataUrl = renderer.exportPNGDataURL(maze, cfg, state);
      triggerDownload(dataUrl, 'laberinto-' + cfg.seed + '.png');
      showToast('Imagen PNG descargada.');
    });
    $('btn-download-svg').addEventListener('click', function () {
      if (!maze) return;
      const svg = renderer.buildSVGString(maze, cfg, state);
      const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      triggerDownload(url, 'laberinto-' + cfg.seed + '.svg');
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      showToast('Vector SVG descargado.');
    });
    $('btn-export-json').addEventListener('click', function () {
      const json = JSON.stringify(cfg, null, 2);
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      triggerDownload(url, 'laberinto-config-' + cfg.seed + '.json');
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      showToast('Configuración JSON exportada.');
    });
    $('btn-import-json').addEventListener('click', function () {
      $('import-json-file').click();
    });
    $('import-json-file').addEventListener('change', function () {
      const file = this.files && this.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = function () {
        try {
          const parsed = JSON.parse(String(reader.result));
          updateConfig(parsed, { rebuild: true, animate: false });
          showToast('Configuración importada.');
        } catch (err) {
          showToast('Archivo JSON inválido.', true);
        }
      };
      reader.readAsText(file);
      this.value = '';
    });

    $('btn-reset-defaults').addEventListener('click', function () {
      $('preset-select').value = 'classic';
      updateConfig(Object.assign({}, cfgMod.DEFAULT_CONFIG), { rebuild: true, animate: false });
      showToast('Valores restablecidos.');
    });

    // D-Pad táctil
    const dpadDirs = [
      ['dpad-up', 0],
      ['dpad-right', 1],
      ['dpad-down', 2],
      ['dpad-left', 3]
    ];
    for (let i = 0; i < dpadDirs.length; i++) {
      (function (elId, dirIdx) {
        $(elId).addEventListener('click', function () {
          movePlayerDir(dirIdx);
        });
      })(dpadDirs[i][0], dpadDirs[i][1]);
    }

    // Interacción sobre el Canvas
    const canvas = $('maze-canvas');
    function getCanvasLocalCoords(e) {
      const rect = canvas.getBoundingClientRect();
      return {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top
      };
    }

    canvas.addEventListener('pointermove', function (e) {
      if (!maze || !layout) return;
      const pt = getCanvasLocalCoords(e);

      if (activeTool === 'edit_wall') {
        const hit = renderer.hitTestInternalWall(layout, maze, pt.x, pt.y);
        state.hoverTool = hit ? { type: 'wall', col: hit.col, row: hit.row, dir: hit.dir } : null;
        renderCurrent();
        return;
      }
      if (activeTool === 'set_start' || activeTool === 'set_goal') {
        const cell = renderer.hitTestCell(layout, maze, pt.x, pt.y);
        state.hoverTool = cell ? { type: 'cell', tool: activeTool, col: cell.col, row: cell.row } : null;
        renderCurrent();
        return;
      }

      if (pointerDragging && activeTool === 'move') {
        const cell = renderer.hitTestCell(layout, maze, pt.x, pt.y);
        if (cell && cell.idx !== state.playerIdx) {
          const pc = state.playerIdx % maze.cols;
          const pr = Math.floor(state.playerIdx / maze.cols);
          const dc = cell.col - pc;
          const dr = cell.row - pr;
          if (Math.abs(dc) + Math.abs(dr) === 1) {
            const dir = dr === -1 ? 0 : (dc === 1 ? 1 : (dr === 1 ? 2 : 3));
            movePlayerDir(dir);
            dragAnchor = pt;
            return;
          }
        }
        if (dragAnchor) {
          const dx = pt.x - dragAnchor.x;
          const dy = pt.y - dragAnchor.y;
          const thresh = Math.max(18, layout.cellSize * 0.85);
          if (Math.hypot(dx, dy) >= thresh) {
            const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0);
            movePlayerDir(dir);
            dragAnchor = pt;
          }
        }
      }
    });

    canvas.addEventListener('pointerleave', function () {
      if (state.hoverTool) {
        state.hoverTool = null;
        renderCurrent();
      }
    });

    canvas.addEventListener('pointerdown', function (e) {
      if (!maze || !layout) return;
      const pt = getCanvasLocalCoords(e);

      if (activeTool === 'edit_wall') {
        const hit = renderer.hitTestInternalWall(layout, maze, pt.x, pt.y);
        if (hit && mazeMod.toggleInternalWall(maze, hit.col, hit.row, hit.dir)) {
          recomputeOptimal();
          if (optimalSteps === -1) {
            showToast('Atención: la meta quedó aislada.', true);
          }
          if (cfg.gameMode === 'solve') prepareSolver(true);
          else if (cfg.gameMode === 'race') prepareRace();
          updateHUD();
          renderCurrent();
        }
        return;
      }

      if (activeTool === 'set_start' || activeTool === 'set_goal') {
        const cell = renderer.hitTestCell(layout, maze, pt.x, pt.y);
        if (!cell) return;
        const patch = { startGoalMode: 'custom' };
        if (activeTool === 'set_start') {
          if (cell.idx === maze.goalIdx) {
            showToast('Inicio y Meta no pueden coincidir.', true);
            return;
          }
          patch.customStart = { col: cell.col, row: cell.row };
          patch.customGoal = { col: maze.goalIdx % maze.cols, row: Math.floor(maze.goalIdx / maze.cols) };
        } else {
          if (cell.idx === maze.startIdx) {
            showToast('Inicio y Meta no pueden coincidir.', true);
            return;
          }
          patch.customGoal = { col: cell.col, row: cell.row };
          patch.customStart = { col: maze.startIdx % maze.cols, row: Math.floor(maze.startIdx / maze.cols) };
        }
        updateConfig(patch, { recomputeStartGoal: true });
        showToast(activeTool === 'set_start' ? 'Inicio fijado.' : 'Meta fijada.');
        return;
      }

      // Tool === 'move'
      pointerDragging = true;
      dragAnchor = pt;
      if (canvas.setPointerCapture) {
        try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
      }
      const cell = renderer.hitTestCell(layout, maze, pt.x, pt.y);
      if (cell && cell.idx !== state.playerIdx) {
        const pc = state.playerIdx % maze.cols;
        const pr = Math.floor(state.playerIdx / maze.cols);
        const dc = cell.col - pc;
        const dr = cell.row - pr;
        if (Math.abs(dc) + Math.abs(dr) === 1) {
          const dir = dr === -1 ? 0 : (dc === 1 ? 1 : (dr === 1 ? 2 : 3));
          movePlayerDir(dir);
        }
      }
    });

    function endDrag() {
      pointerDragging = false;
      dragAnchor = null;
    }
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);

    // Teclado
    const KEY_DIR = {
      ArrowUp: 0, KeyW: 0,
      ArrowRight: 1, KeyD: 1,
      ArrowDown: 2, KeyS: 2,
      ArrowLeft: 3, KeyA: 3
    };

    window.addEventListener('keydown', function (e) {
      const tag = document.activeElement && document.activeElement.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
        if (e.key === 'Escape') document.activeElement.blur();
        return;
      }

      if (e.key === 'Escape') {
        closeOverlay();
        return;
      }

      if (KEY_DIR[e.code] !== undefined || KEY_DIR[e.key] !== undefined) {
        e.preventDefault();
        if (e.repeat) return;
        const dir = KEY_DIR[e.code] !== undefined ? KEY_DIR[e.code] : KEY_DIR[e.key];
        heldDir = dir;
        lastKeyMovePerf = performance.now();
        movePlayerDir(dir);
        return;
      }

      const lower = (e.key || '').toLowerCase();
      if (lower === 'r') {
        e.preventDefault();
        resetRunState();
      } else if (lower === 'n') {
        e.preventDefault();
        updateConfig({ seed: prng.randomSeedCode() }, { rebuild: true, animate: true });
      } else if (lower === 'h') {
        e.preventDefault();
        requestHint();
      } else if (lower === 'z') {
        e.preventDefault();
        undoLastStep();
      } else if (e.code === 'Space') {
        if (cfg.gameMode === 'solve') {
          e.preventDefault();
          $('btn-solver-toggle').click();
        } else if (cfg.gameMode === 'race') {
          e.preventDefault();
          startRace();
        }
      }
    });

    window.addEventListener('keyup', function (e) {
      const dir = KEY_DIR[e.code] !== undefined ? KEY_DIR[e.code] : KEY_DIR[e.key];
      if (dir !== undefined && heldDir === dir) {
        heldDir = null;
      }
    });

    window.addEventListener('resize', function () {
      updateDpadVisibility();
      renderCurrent();
    });
  }

  function copyText(text, successMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        showToast(successMsg);
      }).catch(function () {
        fallbackCopy(text, successMsg);
      });
    } else {
      fallbackCopy(text, successMsg);
    }
  }

  function fallbackCopy(text, successMsg) {
    const tmp = document.createElement('textarea');
    tmp.value = text;
    document.body.appendChild(tmp);
    tmp.select();
    try {
      document.execCommand('copy');
      showToast(successMsg);
    } catch (e) {
      showToast('No se pudo copiar automáticamente.', true);
    }
    document.body.removeChild(tmp);
  }

  function triggerDownload(url, filename) {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  function tick(now) {
    if (!lastRafTime) lastRafTime = now;
    const dt = Math.min(100, now - lastRafTime);
    lastRafTime = now;
    let needsRender = false;
    let needsHud = false;

    // 1. Animación de generación del laberinto
    if (state.isGeneratingAnim && maze) {
      const eventsPerSec = Math.max(8, cfg.generationSpeed * 8);
      state.genAccum += (dt / 1000) * eventsPerSec;
      const stepsToApply = Math.floor(state.genAccum);
      if (stepsToApply > 0) {
        state.genAccum -= stepsToApply;
        for (let i = 0; i < stepsToApply && state.genCursor < maze.events.length; i++) {
          const ev = maze.events[state.genCursor++];
          mazeMod.applyMazeEvent(state.activeWalls, maze.cols, maze.rows, ev);
          state.genActiveCell = ev.idx;
        }
        needsRender = true;
        if (state.genCursor >= maze.events.length) {
          finishGenerationAnim();
        }
      }
    }

    // 2. Repetición de tecla mantenida
    if (heldDir !== null && !state.isGeneratingAnim && now - lastKeyMovePerf >= cfg.moveRepeatMs) {
      lastKeyMovePerf = now;
      movePlayerDir(heldDir);
    }

    // 3. Temporizador de juego (modo Jugar)
    if (cfg.gameMode === 'play' && state.playStarted && !state.playFinished && !state.isGeneratingAnim) {
      state.playElapsedMs = now - state.playStartPerf;
      needsHud = true;
      if (cfg.timeLimitEnabled && state.playElapsedMs >= cfg.timeLimitSeconds * 1000) {
        state.playFinished = true;
        audioMod.playLose();
        openOverlay({
          badge: 'Tiempo agotado',
          badgeClass: 'is-lose',
          title: 'Se acabó el tiempo',
          desc: 'Llegaste a ' + state.stepsCount + ' pasos antes de que terminara el reloj.',
          timeText: formatDuration(cfg.timeLimitSeconds * 1000),
          stepsText: String(state.stepsCount),
          optText: optimalSteps >= 0 ? String(optimalSteps) : '—'
        });
      }
    }

    // 4. Animación del solucionador (modo Auto-Resolver)
    if (cfg.gameMode === 'solve' && state.solverState === 'running' && !state.isGeneratingAnim) {
      state.solverAccum += (dt / 1000) * cfg.solverSpeed;
      const count = Math.floor(state.solverAccum);
      if (count > 0) {
        state.solverAccum -= count;
        for (let i = 0; i < count; i++) {
          if (!applyOneSolverStep()) break;
        }
        needsRender = true;
        needsHud = true;
      }
    }

    // 5. Carrera vs IA (modo Carrera)
    if (cfg.gameMode === 'race' && state.raceState === 'running' && !state.isGeneratingAnim) {
      state.raceElapsedMs = now - state.raceStartPerf;
      needsHud = true;
      if (state.raceAiPath.length > 1) {
        const aiSpeedCellsPerSec = Math.max(1.5, cfg.solverSpeed * 0.2);
        state.raceAiAccum += (dt / 1000) * aiSpeedCellsPerSec;
        const advance = Math.floor(state.raceAiAccum);
        if (advance > 0) {
          state.raceAiAccum -= advance;
          state.raceAiCursor = Math.min(state.raceAiPath.length - 1, state.raceAiCursor + advance);
          state.aiIdx = state.raceAiPath[state.raceAiCursor];
          state.aiTrail = state.raceAiPath.slice(0, state.raceAiCursor + 1);
          needsRender = true;

          if (state.aiIdx === maze.goalIdx) {
            state.raceState = 'finished';
            audioMod.playLose();
            openOverlay({
              badge: 'Derrota',
              badgeClass: 'is-lose',
              title: 'La IA llegó primero',
              desc: (SOLVER_LABELS[cfg.solver] || cfg.solver) + ' completó el laberinto antes.',
              timeText: formatDuration(state.raceElapsedMs),
              stepsText: String(state.stepsCount),
              optText: optimalSteps >= 0 ? String(optimalSteps) : '—'
            });
          }
        }
      }
    }

    if (needsHud) updateHUD();
    if (needsRender) renderCurrent();

    requestAnimationFrame(tick);
  }

  function init() {
    const stored = cfgMod.loadStoredConfig();
    const probe = cfgMod.decodeQueryParams(window.location.search, cfgMod.DEFAULT_CONFIG);
    const parsed = (probe.hasUrlParams || probe.embed)
      ? probe
      : cfgMod.decodeQueryParams(window.location.search, stored || cfgMod.DEFAULT_CONFIG);
    cfg = parsed.config;
    isEmbedMode = parsed.embed;

    if (isEmbedMode) {
      document.body.classList.add('is-embed');
      drawerOpen = false;
    } else if (window.innerWidth <= 960) {
      drawerOpen = false;
    }

    setDrawerOpen(drawerOpen);
    syncControlsFromConfig();
    bindAllEvents();
    rebuildMaze({ animateIfEnabled: false });

    if (typeof ResizeObserver === 'function') {
      const ro = new ResizeObserver(function () {
        renderCurrent();
      });
      ro.observe($('maze-viewport'));
    }

    requestAnimationFrame(tick);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
