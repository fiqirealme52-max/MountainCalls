// quest.js — one quest per seed, and the true clue that points at it.
// One job: decide the quest (relic / curse / beast), its target region,
// and the clue text that always tells the truth.

var QUEST_TYPES = ['relic', 'curse', 'beast'];

var REGION_NAMES = [
  'Low Meadow',      // 1
  'Pine Steps',      // 2 — dark
  'Windy Ledge',     // 3 — chasm
  'Blizzard Shelf',  // 4 — blizzard
  'Ice Wall',        // 5 — ice wall
  'Cursed Hollow',   // 6 — cursed ground
  'Goat Trail',      // 7
  'High Scree',      // 8
  'Summit Shrine',   // 9
];

var REGION_DANGERS = [
  'none',      // 1 Low Meadow
  'dark',      // 2 Pine Steps
  'chasm',     // 3 Windy Ledge
  'blizzard',  // 4 Blizzard Shelf
  'icewall',   // 5 Ice Wall
  'cursed',    // 6 Cursed Hollow
  'none',      // 7 Goat Trail
  'none',      // 8 High Scree
  'none',      // 9 Summit Shrine
];

// Gear that opens each danger, and the region it is found in (always
// BEFORE the danger it opens, so the player can reach it first).
var GEAR_FOR_DANGER = {
  dark:     { id: 'torch',  name: 'Torch',          foundIn: 1 },
  chasm:    { id: 'rope',   name: 'Climbing Rope',  foundIn: 2 },
  blizzard: { id: 'cloak',  name: 'Warm Cloak',     foundIn: 3 },
  icewall:  { id: 'picks',  name: 'Climbing Picks', foundIn: 4 },
  cursed:   { id: 'ward',   name: 'Ward Charm',     foundIn: 5 },
};

var DANGER_TEXT = {
  dark: 'Pitch dark — wolves hunt unseen here. A TORCH lights the way and scares them.',
  chasm: 'A cracked chasm splits the ledge. A ROPE lets you cross.',
  blizzard: 'A blizzard howls — you freeze without a WARM CLOAK.',
  icewall: 'A wall of blue ice blocks the far gate. CLIMBING PICKS break it.',
  cursed: 'Cursed ground saps your strength. A WARD CHARM shields you.',
};

function makeQuest(seed) {
  var rng = makeRng(seed);
  var type = QUEST_TYPES[rng.int(0, 2)];
  var target = 4 + rng.int(0, 5); // regions 4..9
  var targetName = REGION_NAMES[target - 1];
  var clue;
  var goal;
  var relicName = rng.pick(['the Sunstone', 'the Moon Bell', 'the Ember Idol', 'the Frost Crown']);
  if (type === 'relic') {
    clue = 'Inscription: "' + relicName + ' sleeps in ' + targetName + ' (Region ' + target + '). Bring it home to the shrine in Low Meadow."';
    goal = 'Recover ' + relicName + ' from Region ' + target + ', then return to the shrine in Region 1.';
  } else if (type === 'curse') {
    clue = 'Shrine words: "The curse on ' + targetName + ' (Region ' + target + ') breaks only at its shrine — carry a Ward Charm and stand on the shrine."';
    goal = 'Break the curse at the shrine in Region ' + target + ' (carry the Ward Charm).';
  } else {
    var beast = rng.pick(['the Grey Maw', 'Old Stonefang', 'the White Horror']);
    clue = 'A hunter\'s note: "' + beast + ' nests in ' + targetName + ' (Region ' + target + '). Drive it out — kill it."';
    goal = 'Drive out ' + beast + ' in Region ' + target + '.';
    relicName = beast;
  }
  return {
    type: type,
    target: target,
    targetName: targetName,
    clue: clue,
    goal: goal,
    relicName: relicName,
    done: false,
    progress: false, // becomes true once the quest's key step is done (relic taken / beast slain / curse broken)
  };
}
