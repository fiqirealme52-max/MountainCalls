// random.js — seeded RNG and small helpers for When the Mountain Calls.
// One job: deterministic randomness from a seed, so a seed always builds
// the same pass, the same quest and the same encounters.

function hashSeed(seed) {
  // Turn any seed (number or string) into a 32-bit unsigned integer.
  var s = String(seed);
  var h = 2166136261 >>> 0;
  for (var i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(a) {
  // Small fast seeded PRNG. Returns a function yielding [0, 1).
  var state = a >>> 0;
  return function () {
    state = (state + 0x6d2b79f5) >>> 0;
    var t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeRng(seed) {
  var next = mulberry32(hashSeed(seed));
  return {
    next: next,
    int: function (min, max) {
      // Inclusive integer in [min, max].
      return min + Math.floor(next() * (max - min + 1));
    },
    pick: function (arr) {
      return arr[Math.floor(next() * arr.length)];
    },
    chance: function (p) {
      return next() < p;
    },
    shuffle: function (arr) {
      var a = arr.slice();
      for (var i = a.length - 1; i > 0; i--) {
        var j = Math.floor(next() * (i + 1));
        var tmp = a[i];
        a[i] = a[j];
        a[j] = tmp;
      }
      return a;
    },
  };
}

// Dice helpers used by combat (kept here so damage variance is seeded too).
function rollDie(rng, sides) {
  return 1 + Math.floor(rng.next() * sides);
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function dist(ax, ay, bx, by) {
  var dx = ax - bx;
  var dy = ay - by;
  return Math.sqrt(dx * dx + dy * dy);
}

function manhattan(ax, ay, bx, by) {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}
