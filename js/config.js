(function (root) {
  'use strict';

  const THEMES = {
    parchment: {
      id: 'parchment',
      label: 'Piedra y Pergamino',
      darkUI: false,
      wallColor: '#232625',
      floorColor: '#FAF8F4',
      playerColor: '#C84B31',
      startColor: '#2D6A4F',
      goalColor: '#D97706',
      pathColor: '#B45309',
      visitedColor: '#DDD8CE',
      frontierColor: '#0284C7',
      trailColor: '#E07A5F'
    },
    botanical: {
      id: 'botanical',
      label: 'Jardín Botánico',
      darkUI: false,
      wallColor: '#1B4332',
      floorColor: '#F6FBF7',
      playerColor: '#D97706',
      startColor: '#2D6A4F',
      goalColor: '#B91C1C',
      pathColor: '#059669',
      visitedColor: '#D8EAE0',
      frontierColor: '#0D9488',
      trailColor: '#65A30D'
    },
    blueprint: {
      id: 'blueprint',
      label: 'Plano Técnico',
      darkUI: true,
      wallColor: '#E2E8F0',
      floorColor: '#0F2544',
      playerColor: '#F59E0B',
      startColor: '#10B981',
      goalColor: '#EF4444',
      pathColor: '#38BDF8',
      visitedColor: '#1E3A5F',
      frontierColor: '#60A5FA',
      trailColor: '#FBBF24'
    },
    obsidian: {
      id: 'obsidian',
      label: 'Obsidiana y Ámbar',
      darkUI: true,
      wallColor: '#D6D3D1',
      floorColor: '#171717',
      playerColor: '#F97316',
      startColor: '#10B981',
      goalColor: '#FBBF24',
      pathColor: '#EAB308',
      visitedColor: '#292524',
      frontierColor: '#38BDF8',
      trailColor: '#FB923C'
    },
    terracotta: {
      id: 'terracotta',
      label: 'Terracota y Cal',
      darkUI: false,
      wallColor: '#4A2C2A',
      floorColor: '#FDF6F0',
      playerColor: '#1D4ED8',
      startColor: '#15803D',
      goalColor: '#EA580C',
      pathColor: '#B45309',
      visitedColor: '#F3E3D7',
      frontierColor: '#0369A1',
      trailColor: '#F97316'
    }
  };

  const DEFAULT_CONFIG = {
    // Laberinto
    cols: 21,
    rows: 21,
    lockSquare: false,
    generator: 'backtracker',
    braidPercent: 0,
    seed: 'LAB-2026',
    startGoalMode: 'corners_tl_br',
    customStart: null,
    customGoal: null,
    animateGeneration: false,
    generationSpeed: 25,

    // Juego
    gameMode: 'play',
    fogOfWar: false,
    visionRadius: 4,
    fogMemory: true,
    timeLimitEnabled: false,
    timeLimitSeconds: 90,
    moveRepeatMs: 100,
    autoSlideCorridors: true,
    showTrail: true,
    eraseBacktrack: true,
    maxHints: 3,
    hintLength: 6,
    showDpad: 'auto',
    soundEnabled: true,
    soundVolume: 40,

    // IA / Resolución
    solver: 'astar_manhattan',
    solverSpeed: 60,
    showVisitedNodes: true,
    showFrontierNodes: true,
    animateSolutionPath: true,

    // Estilo
    theme: 'parchment',
    wallColor: THEMES.parchment.wallColor,
    floorColor: THEMES.parchment.floorColor,
    playerColor: THEMES.parchment.playerColor,
    startColor: THEMES.parchment.startColor,
    goalColor: THEMES.parchment.goalColor,
    pathColor: THEMES.parchment.pathColor,
    visitedColor: THEMES.parchment.visitedColor,
    frontierColor: THEMES.parchment.frontierColor,
    trailColor: THEMES.parchment.trailColor,
    wallThickness: 0.18,
    wallRadius: 35,
    wallStyle: 'lines',
    zoomMode: 'fit',
    cellSize: 28
  };

  const PRESETS = {
    classic: {
      id: 'classic',
      label: 'Clásico (21×21)',
      patch: {
        cols: 21,
        rows: 21,
        generator: 'backtracker',
        braidPercent: 0,
        startGoalMode: 'corners_tl_br',
        fogOfWar: false,
        timeLimitEnabled: false,
        gameMode: 'play',
        theme: 'parchment',
        wallStyle: 'lines'
      }
    },
    beginner: {
      id: 'beginner',
      label: 'Principiante (11×11)',
      patch: {
        cols: 11,
        rows: 11,
        generator: 'backtracker',
        braidPercent: 10,
        startGoalMode: 'corners_tl_br',
        fogOfWar: false,
        timeLimitEnabled: false,
        gameMode: 'play',
        maxHints: 5,
        wallThickness: 0.2,
        wallStyle: 'lines'
      }
    },
    giant: {
      id: 'giant',
      label: 'Laberinto Gigante (51×51)',
      patch: {
        cols: 51,
        rows: 51,
        generator: 'kruskal',
        braidPercent: 5,
        startGoalMode: 'diameter',
        fogOfWar: false,
        gameMode: 'play',
        solver: 'astar_manhattan',
        solverSpeed: 180
      }
    },
    fog: {
      id: 'fog',
      label: 'Niebla Nocturna (25×25)',
      patch: {
        cols: 25,
        rows: 25,
        generator: 'prim',
        braidPercent: 0,
        startGoalMode: 'center_to_edge',
        fogOfWar: true,
        visionRadius: 4,
        fogMemory: true,
        gameMode: 'play',
        theme: 'obsidian'
      }
    },
    braided: {
      id: 'braided',
      label: 'Múltiples Rutas (25×25, 25% bucles)',
      patch: {
        cols: 25,
        rows: 25,
        generator: 'wilson',
        braidPercent: 25,
        startGoalMode: 'corners_tl_br',
        fogOfWar: false,
        gameMode: 'solve',
        solver: 'bfs',
        solverSpeed: 75,
        theme: 'blueprint'
      }
    },
    race: {
      id: 'race',
      label: 'Carrera vs A* (23×23)',
      patch: {
        cols: 23,
        rows: 23,
        generator: 'division',
        braidPercent: 10,
        startGoalMode: 'corners_tl_br',
        fogOfWar: false,
        gameMode: 'race',
        solver: 'astar_manhattan',
        solverSpeed: 28,
        theme: 'terracotta'
      }
    }
  };

  const VALID_GENERATORS = ['backtracker', 'prim', 'kruskal', 'wilson', 'division', 'binary', 'sidewinder'];
  const VALID_SOLVERS = ['astar_manhattan', 'astar_euclidean', 'bfs', 'dijkstra', 'dfs', 'greedy', 'wall_follower'];
  const VALID_START_MODES = ['corners_tl_br', 'corners_bl_tr', 'center_to_edge', 'random', 'diameter', 'custom'];
  const VALID_GAME_MODES = ['play', 'solve', 'race'];
  const VALID_WALL_STYLES = ['lines', 'blocks', 'relief'];
  const VALID_ZOOM_MODES = ['fit', 'manual'];
  const VALID_DPAD_MODES = ['auto', 'on', 'off'];
  const COLOR_KEYS = [
    'wallColor',
    'floorColor',
    'playerColor',
    'startColor',
    'goalColor',
    'pathColor',
    'visitedColor',
    'frontierColor',
    'trailColor'
  ];

  function clampInt(val, min, max, fallback) {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, Math.round(n)));
  }

  function clampFloat(val, min, max, fallback) {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  }

  function sanitizeColor(val, fallback) {
    if (typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val.trim())) {
      return val.trim().toUpperCase();
    }
    return fallback;
  }

  function sanitizePoint(pt, cols, rows) {
    if (!pt || typeof pt !== 'object') return null;
    const col = Number(pt.col);
    const row = Number(pt.row);
    if (!Number.isFinite(col) || !Number.isFinite(row)) return null;
    return {
      col: Math.min(cols - 1, Math.max(0, Math.round(col))),
      row: Math.min(rows - 1, Math.max(0, Math.round(row)))
    };
  }

  function applyThemeColors(cfg, themeId) {
    const theme = THEMES[themeId];
    if (!theme) return cfg;
    const next = Object.assign({}, cfg, { theme: themeId });
    for (let i = 0; i < COLOR_KEYS.length; i++) {
      const k = COLOR_KEYS[i];
      next[k] = theme[k];
    }
    return next;
  }

  function sanitizeConfig(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const out = Object.assign({}, DEFAULT_CONFIG);

    out.cols = clampInt(src.cols, 5, 80, DEFAULT_CONFIG.cols);
    out.rows = clampInt(src.rows, 5, 80, DEFAULT_CONFIG.rows);
    out.lockSquare = Boolean(src.lockSquare);
    if (out.lockSquare) {
      out.rows = out.cols;
    }

    out.generator = VALID_GENERATORS.indexOf(src.generator) !== -1 ? src.generator : DEFAULT_CONFIG.generator;
    out.braidPercent = clampInt(src.braidPercent, 0, 50, DEFAULT_CONFIG.braidPercent);
    out.seed = typeof src.seed === 'string' && src.seed.trim().length > 0 ? src.seed.trim().slice(0, 48) : DEFAULT_CONFIG.seed;
    out.startGoalMode = VALID_START_MODES.indexOf(src.startGoalMode) !== -1 ? src.startGoalMode : DEFAULT_CONFIG.startGoalMode;
    out.customStart = sanitizePoint(src.customStart, out.cols, out.rows);
    out.customGoal = sanitizePoint(src.customGoal, out.cols, out.rows);
    out.animateGeneration = Boolean(src.animateGeneration);
    out.generationSpeed = clampInt(src.generationSpeed, 1, 100, DEFAULT_CONFIG.generationSpeed);

    out.gameMode = VALID_GAME_MODES.indexOf(src.gameMode) !== -1 ? src.gameMode : DEFAULT_CONFIG.gameMode;
    out.fogOfWar = Boolean(src.fogOfWar);
    out.visionRadius = clampInt(src.visionRadius, 1, 12, DEFAULT_CONFIG.visionRadius);
    out.fogMemory = src.fogMemory !== undefined ? Boolean(src.fogMemory) : DEFAULT_CONFIG.fogMemory;
    out.timeLimitEnabled = Boolean(src.timeLimitEnabled);
    out.timeLimitSeconds = clampInt(src.timeLimitSeconds, 10, 600, DEFAULT_CONFIG.timeLimitSeconds);
    out.moveRepeatMs = clampInt(src.moveRepeatMs, 40, 250, DEFAULT_CONFIG.moveRepeatMs);
    out.autoSlideCorridors = src.autoSlideCorridors !== undefined ? Boolean(src.autoSlideCorridors) : DEFAULT_CONFIG.autoSlideCorridors;
    out.showTrail = src.showTrail !== undefined ? Boolean(src.showTrail) : DEFAULT_CONFIG.showTrail;
    out.eraseBacktrack = src.eraseBacktrack !== undefined ? Boolean(src.eraseBacktrack) : DEFAULT_CONFIG.eraseBacktrack;
    out.maxHints = clampInt(src.maxHints, -1, 20, DEFAULT_CONFIG.maxHints);
    out.hintLength = clampInt(src.hintLength, 0, 30, DEFAULT_CONFIG.hintLength);
    out.showDpad = VALID_DPAD_MODES.indexOf(src.showDpad) !== -1 ? src.showDpad : DEFAULT_CONFIG.showDpad;
    out.soundEnabled = src.soundEnabled !== undefined ? Boolean(src.soundEnabled) : DEFAULT_CONFIG.soundEnabled;
    out.soundVolume = clampInt(src.soundVolume, 0, 100, DEFAULT_CONFIG.soundVolume);

    out.solver = VALID_SOLVERS.indexOf(src.solver) !== -1 ? src.solver : DEFAULT_CONFIG.solver;
    out.solverSpeed = clampInt(src.solverSpeed, 1, 300, DEFAULT_CONFIG.solverSpeed);
    out.showVisitedNodes = src.showVisitedNodes !== undefined ? Boolean(src.showVisitedNodes) : DEFAULT_CONFIG.showVisitedNodes;
    out.showFrontierNodes = src.showFrontierNodes !== undefined ? Boolean(src.showFrontierNodes) : DEFAULT_CONFIG.showFrontierNodes;
    out.animateSolutionPath = src.animateSolutionPath !== undefined ? Boolean(src.animateSolutionPath) : DEFAULT_CONFIG.animateSolutionPath;

    const themeId = typeof src.theme === 'string' && (THEMES[src.theme] || src.theme === 'custom')
      ? src.theme
      : DEFAULT_CONFIG.theme;
    out.theme = themeId;

    const baseTheme = THEMES[themeId] || THEMES.parchment;
    for (let i = 0; i < COLOR_KEYS.length; i++) {
      const k = COLOR_KEYS[i];
      if (src[k] !== undefined) {
        out[k] = sanitizeColor(src[k], baseTheme[k]);
      } else {
        out[k] = baseTheme[k];
      }
    }

    out.wallThickness = Math.round(clampFloat(src.wallThickness, 0.10, 0.42, DEFAULT_CONFIG.wallThickness) * 100) / 100;
    out.wallRadius = clampInt(src.wallRadius, 0, 100, DEFAULT_CONFIG.wallRadius);
    out.wallStyle = VALID_WALL_STYLES.indexOf(src.wallStyle) !== -1 ? src.wallStyle : DEFAULT_CONFIG.wallStyle;
    out.zoomMode = VALID_ZOOM_MODES.indexOf(src.zoomMode) !== -1 ? src.zoomMode : DEFAULT_CONFIG.zoomMode;
    out.cellSize = clampInt(src.cellSize, 12, 60, DEFAULT_CONFIG.cellSize);

    return out;
  }

  function toBase64Url(str) {
    let bin = '';
    if (typeof TextEncoder !== 'undefined') {
      const bytes = new TextEncoder().encode(str);
      for (let i = 0; i < bytes.length; i++) {
        bin += String.fromCharCode(bytes[i]);
      }
    } else {
      bin = unescape(encodeURIComponent(str));
    }
    const b64 = typeof btoa === 'function'
      ? b64EncodePolyfill(bin)
      : Buffer.from(bin, 'binary').toString('base64');
    return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  }

  function b64EncodePolyfill(bin) {
    return btoa(bin);
  }

  function fromBase64Url(b64url) {
    let b64 = String(b64url).replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4 !== 0) b64 += '=';
    let bin = '';
    if (typeof atob === 'function') {
      bin = atob(b64);
    } else {
      bin = Buffer.from(b64, 'base64').toString('binary');
    }
    if (typeof TextDecoder !== 'undefined') {
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) {
        bytes[i] = bin.charCodeAt(i);
      }
      return new TextDecoder().decode(bytes);
    }
    return decodeURIComponent(escape(bin));
  }

  function encodeConfigToParam(cfg) {
    const clean = sanitizeConfig(cfg);
    const diff = {};
    const keys = Object.keys(DEFAULT_CONFIG);
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      const a = clean[k];
      const b = DEFAULT_CONFIG[k];
      if (JSON.stringify(a) !== JSON.stringify(b)) {
        diff[k] = a;
      }
    }
    return toBase64Url(JSON.stringify(diff));
  }

  function parseBooleanQuery(val) {
    const v = String(val).toLowerCase();
    return v === '1' || v === 'true' || v === 'si' || v === 'yes';
  }

  function decodeQueryParams(searchStr, baseConfig) {
    const result = {
      config: sanitizeConfig(baseConfig || DEFAULT_CONFIG),
      embed: false,
      hasUrlParams: false
    };
    if (!searchStr || typeof searchStr !== 'string') return result;
    const rawQuery = searchStr.charAt(0) === '?' ? searchStr.slice(1) : searchStr;
    if (!rawQuery) return result;

    const params = new URLSearchParams(rawQuery);
    const cfgParam = params.get('cfg');
    let merged = Object.assign({}, result.config);

    if (cfgParam) {
      try {
        const parsed = JSON.parse(fromBase64Url(cfgParam));
        if (parsed && typeof parsed === 'object') {
          merged = Object.assign(merged, parsed);
          result.hasUrlParams = true;
        }
      } catch (e) {
        // Ignorar parámetro cfg inválido
      }
    }

    if (params.has('embed')) {
      result.embed = parseBooleanQuery(params.get('embed'));
    }

    // Sobrescrituras directas legibles (ej. ?cols=25&rows=25&theme=blueprint)
    if (params.has('theme') && THEMES[params.get('theme')]) {
      merged = applyThemeColors(merged, params.get('theme'));
      result.hasUrlParams = true;
    }
    if (params.has('cols')) { merged.cols = params.get('cols'); result.hasUrlParams = true; }
    if (params.has('rows')) { merged.rows = params.get('rows'); result.hasUrlParams = true; }
    if (params.has('generator')) { merged.generator = params.get('generator'); result.hasUrlParams = true; }
    if (params.has('braid')) { merged.braidPercent = params.get('braid'); result.hasUrlParams = true; }
    if (params.has('seed')) { merged.seed = params.get('seed'); result.hasUrlParams = true; }
    if (params.has('mode')) { merged.gameMode = params.get('mode'); result.hasUrlParams = true; }
    if (params.has('solver')) { merged.solver = params.get('solver'); result.hasUrlParams = true; }
    if (params.has('fog')) { merged.fogOfWar = parseBooleanQuery(params.get('fog')); result.hasUrlParams = true; }
    if (params.has('style')) { merged.wallStyle = params.get('style'); result.hasUrlParams = true; }

    result.config = sanitizeConfig(merged);
    return result;
  }

  const STORAGE_KEY = 'laberinto_studio_config_v1';
  const BEST_SCORES_KEY = 'laberinto_studio_best_v1';

  function loadStoredConfig() {
    try {
      if (typeof localStorage === 'undefined') return null;
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      return sanitizeConfig(JSON.parse(raw));
    } catch (e) {
      return null;
    }
  }

  function saveStoredConfig(cfg) {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(sanitizeConfig(cfg)));
    } catch (e) {
      // Ignorar errores de almacenamiento (modo privado)
    }
  }

  function loadBestScore(key) {
    try {
      if (typeof localStorage === 'undefined') return null;
      const all = JSON.parse(localStorage.getItem(BEST_SCORES_KEY) || '{}');
      return all[key] || null;
    } catch (e) {
      return null;
    }
  }

  function saveBestScore(key, stats) {
    try {
      if (typeof localStorage === 'undefined') return null;
      const all = JSON.parse(localStorage.getItem(BEST_SCORES_KEY) || '{}');
      const prev = all[key];
      const better = !prev || stats.timeMs < prev.timeMs || (stats.timeMs === prev.timeMs && stats.steps < prev.steps);
      if (better) {
        all[key] = stats;
        localStorage.setItem(BEST_SCORES_KEY, JSON.stringify(all));
      }
      return all[key];
    } catch (e) {
      return null;
    }
  }

  const api = {
    THEMES: THEMES,
    PRESETS: PRESETS,
    DEFAULT_CONFIG: DEFAULT_CONFIG,
    COLOR_KEYS: COLOR_KEYS,
    VALID_GENERATORS: VALID_GENERATORS,
    VALID_SOLVERS: VALID_SOLVERS,
    VALID_START_MODES: VALID_START_MODES,
    VALID_GAME_MODES: VALID_GAME_MODES,
    VALID_WALL_STYLES: VALID_WALL_STYLES,
    sanitizeConfig: sanitizeConfig,
    applyThemeColors: applyThemeColors,
    encodeConfigToParam: encodeConfigToParam,
    decodeQueryParams: decodeQueryParams,
    loadStoredConfig: loadStoredConfig,
    saveStoredConfig: saveStoredConfig,
    loadBestScore: loadBestScore,
    saveBestScore: saveBestScore
  };

  root.Laberinto = root.Laberinto || {};
  root.Laberinto.config = api;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
