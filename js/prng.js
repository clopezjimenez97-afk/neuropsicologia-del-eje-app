(function (root) {
  'use strict';

  /**
   * Hash FNV-1a de 32 bits para convertir cualquier semilla textual en entero sin signo.
   * @param {string|number} str
   * @returns {number}
   */
  function hashSeed(str) {
    const s = String(str == null ? '' : str);
    let h = 2166136261 >>> 0;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }

  /**
   * Generador determinista Mulberry32 en [0, 1).
   * @param {number|string} seed
   * @returns {function(): number}
   */
  function mulberry32(seed) {
    let a = (typeof seed === 'number' ? seed : hashSeed(seed)) >>> 0;
    return function next() {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /**
   * Genera un código de semilla legible para el usuario.
   * @returns {string}
   */
  function randomSeedCode() {
    const num = Math.floor(1000 + Math.random() * 9000);
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    const c1 = chars[Math.floor(Math.random() * chars.length)];
    const c2 = chars[Math.floor(Math.random() * chars.length)];
    return 'LAB-' + num + c1 + c2;
  }

  /**
   * Baraja Fisher-Yates in-place usando el PRNG proporcionado.
   * @template T
   * @param {T[]} arr
   * @param {function(): number} rng
   * @returns {T[]}
   */
  function shuffle(arr, rng) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  const api = {
    hashSeed: hashSeed,
    mulberry32: mulberry32,
    randomSeedCode: randomSeedCode,
    shuffle: shuffle
  };

  root.Laberinto = root.Laberinto || {};
  root.Laberinto.prng = api;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
