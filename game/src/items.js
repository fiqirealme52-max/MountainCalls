// items.js — gear and consumables: pickup, use, and the danger gates.
// One job: what the player carries, and what that gear opens or blocks.

var ITEM_DEFS = {
  torch:  { name: 'Torch',          desc: 'Lights dark regions; scares wolves.' },
  rope:   { name: 'Climbing Rope',  desc: 'Lets you cross the cracked chasm.' },
  cloak:  { name: 'Warm Cloak',     desc: 'Keeps the blizzard from freezing you.' },
  picks:  { name: 'Climbing Picks', desc: 'Breaks the wall of blue ice.' },
  ward:   { name: 'Ward Charm',     desc: 'Shields you from cursed ground.' },
  potion: { name: 'Healing Potion', desc: 'Restores 8 HP when used.' },
  food:   { name: 'Trail Rations',  desc: 'Restores 4 HP when used.' },
  relic:  { name: 'Relic',          desc: 'The quest relic. Carry it home.' },
};

// Can the player step onto this tile in this region?
// Returns {ok: true} or {ok: false, why: '...'}.
function canStep(game, region, x, y) {
  if (x < 0 || x >= MAP_W || y < 0 || y >= MAP_H) return { ok: false };
  var t = region.grid[y][x];
  if (t === '#') return { ok: false };
  if (t === 'I') {
    if (hasGear(game.player, 'picks')) return { ok: true, breakIce: true };
    return { ok: false, why: 'A wall of blue ice blocks the way. You need CLIMBING PICKS.' };
  }
  if (t === '~') {
    if (hasGear(game.player, 'rope')) return { ok: true };
    return { ok: false, why: 'The chasm is too wide to jump. You need a CLIMBING ROPE.' };
  }
  if (t === ',') {
    if (hasGear(game.player, 'ward')) return { ok: true };
    return { ok: true, cursed: true };
  }
  if (t === '>') return { ok: true, gate: true };
  return { ok: true };
}

function itemAt(region, x, y) {
  for (var i = 0; i < region.items.length; i++) {
    if (region.items[i].x === x && region.items[i].y === y) return region.items[i];
  }
  return null;
}

function itemChar(item) {
  if (item.kind === 'gear') return '!';
  if (item.kind === 'relic') return '$';
  if (item.kind === 'potion') return '+';
  return '%';
}

function pickUp(game) {
  var region = regionById(game.world, game.player.region);
  var item = itemAt(region, game.player.x, game.player.y);
  if (!item) { game.log('Nothing here to pick up.'); return; }
  region.items.splice(region.items.indexOf(item), 1);
  if (item.kind === 'gear') {
    game.player.gear.push(item.id);
    game.log('You take the ' + item.name + '. ' + ITEM_DEFS[item.id].desc);
    if (item.id === 'torch') game.log('The torch flares — the wolves will keep their distance now.');
  } else if (item.kind === 'relic') {
    game.player.hasRelic = true;
    game.quest.progress = true;
    game.log('You take ' + item.name + '! The pass will not let you leave quietly — return to the shrine in Low Meadow (Region 1).');
  } else {
    game.player.items.push({ id: item.id, name: item.name });
    game.log('You take the ' + item.name + '.');
  }
}

function useItem(game, index) {
  var inv = game.player.items;
  if (index < 0 || index >= inv.length) { game.log('No such item.'); return; }
  var item = inv[index];
  if (item.id === 'potion') {
    game.player.hp = clamp(game.player.hp + 8, 0, game.player.maxHp);
    game.log('You drink the Healing Potion. +8 HP.');
  } else if (item.id === 'food') {
    game.player.hp = clamp(game.player.hp + 4, 0, game.player.maxHp);
    game.log('You eat the Trail Rations. +4 HP.');
  } else {
    game.log('You cannot use that now.');
    return;
  }
  inv.splice(index, 1);
}

function useBestConsumable(game) {
  // 'u' uses the best healing item you carry (potion first).
  var inv = game.player.items;
  for (var i = 0; i < inv.length; i++) {
    if (inv[i].id === 'potion') { useItem(game, i); return; }
  }
  for (var j = 0; j < inv.length; j++) {
    if (inv[j].id === 'food') { useItem(game, j); return; }
  }
  game.log('You carry nothing usable. (p)otions and (f)ood heal — pick them up with g.');
}

// Per-turn danger effects while standing in a region.
function regionHazards(game) {
  var player = game.player;
  var region = regionById(game.world, player.region);
  if (region.danger === 'blizzard' && !hasGear(player, 'cloak')) {
    if (player.turns % 3 === 0) {
      player.hp -= 1;
      game.log('The blizzard bites you. -1 HP (a Warm Cloak would stop this).');
      if (player.hp <= 0) { player.hp = 0; game.state = 'dead'; game.endReason = 'Frozen by the blizzard in ' + region.name + '.'; }
    }
  }
  if (region.danger === 'cursed' && !hasGear(player, 'ward')) {
    var t = region.grid[player.y][player.x];
    if (t === ',') {
      player.hp -= 1;
      game.log('The cursed ground saps you. -1 HP (a Ward Charm would stop this).');
      if (player.hp <= 0) { player.hp = 0; game.state = 'dead'; game.endReason = 'Drained by the cursed ground in ' + region.name + '.'; }
    }
  }
}
