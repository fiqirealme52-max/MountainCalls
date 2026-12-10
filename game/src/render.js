// render.js — everything the player sees, drawn as ASCII on a canvas.
// One job: turn game state into a legible screen (map + HUD + messages,
// title and end screens). Pure ASCII, system monospace stack, no images.

var TILE = 20;
var MAP_X = 8;
var MAP_Y = 44;
var HUD_X = 936;
var HUD_W = 336;
var LOG_Y = 532;

var COLORS = {
  bg: '#0b0e13', panel: '#11151d', border: '#2a3342',
  text: '#d7dde8', dim: '#8a93a3', gold: '#ffd479',
  wall: '#7d8698', floor: '#454f61', player: '#ffd479',
  wolf: '#e06c6c', thrower: '#e0a35a', brute: '#d95f7e', beast: '#ff4d6d',
  gear: '#7ee0a3', relic: '#ffd479', potion: '#7ec8e0', food: '#b5e07e',
  gate: '#7ec8e0', shrine: '#ffd479', ice: '#7ec8e0',
  chasm: '#5a7a9a', cursed: '#b08ad9', snow: '#c8d4e8',
  danger: '#ff8a7a', good: '#7ee0a3',
};

var MOUNTAIN_ART = [
  '            /\\',
  '           /  \\      /\\',
  '          /    \\    /  \\       /\\',
  '         /      \\  /    \\     /  \\',
  '        /   /\\   \\/  /\\  \\   /    \\',
  '       /   /  \\      /  \\  \\ /  /\\  \\',
  '      /___/    \\____/    \\__\\/  \\__\\',
];

function setupCanvas(canvas) {
  canvas.width = 1280;
  canvas.height = 720;
}

function drawGame(canvas, game) {
  var ctx = canvas.getContext('2d');
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, 1280, 720);
  ctx.textBaseline = 'top';
  if (game.state === 'title') drawTitle(ctx, game);
  else if (game.state === 'dead' || game.state === 'won') drawEnd(ctx, game);
  else drawPlay(ctx, game);
  if (game.showInventory && game.state === 'play') drawInventory(ctx, game);
}

function drawTopBar(ctx, game) {
  ctx.fillStyle = COLORS.panel;
  ctx.fillRect(0, 0, 1280, 36);
  ctx.strokeStyle = COLORS.border;
  ctx.beginPath(); ctx.moveTo(0, 36.5); ctx.lineTo(1280, 36.5); ctx.stroke();
  ctx.font = 'bold 17px monospace';
  ctx.fillStyle = COLORS.gold;
  ctx.fillText('WHEN THE MOUNTAIN CALLS', 12, 9);
  ctx.font = '15px monospace';
  ctx.fillStyle = COLORS.text;
  var right = 'Seed ' + game.world.seed + '   Turn ' + game.player.turns + '   HP ' + game.player.hp + '/' + game.player.maxHp;
  ctx.fillText(right, 1280 - 12 - ctx.measureText(right).width, 10);
}

function drawPlay(ctx, game) {
  drawTopBar(ctx, game);
  drawMap(ctx, game);
  drawHud(ctx, game);
  drawLog(ctx, game);
}

function drawMap(ctx, game) {
  var region = regionById(game.world, game.player.region);
  var player = game.player;
  var dark = region.danger === 'dark' && !hasGear(player, 'torch');
  ctx.font = 'bold 20px monospace';
  for (var y = 0; y < MAP_H; y++) {
    for (var x = 0; x < MAP_W; x++) {
      var t = region.grid[y][x];
      var px = MAP_X + x * TILE;
      var py = MAP_Y + y * TILE;
      // Darkness: without a torch, the dark region hides everything past 3 tiles.
      if (dark && dist(x, y, player.x, player.y) > 3.5) {
        ctx.fillStyle = '#05070a';
        ctx.fillRect(px, py, TILE, TILE);
        continue;
      }
      var dimmed = dark && dist(x, y, player.x, player.y) > 2.5;
      ctx.fillStyle = t === '#' ? '#161b24' : '#0e1219';
      ctx.fillRect(px, py, TILE, TILE);
      var ch = t, color = COLORS.floor;
      if (t === '#') { ch = '#'; color = COLORS.wall; }
      else if (t === '>') { ch = '>'; color = COLORS.gate; }
      else if (t === 'T') { ch = 'T'; color = COLORS.shrine; }
      else if (t === 'I') { ch = 'I'; color = COLORS.ice; }
      else if (t === '~') { ch = '~'; color = COLORS.chasm; }
      else if (t === ',') { ch = ','; color = COLORS.cursed; }
      else if (t === '*') { ch = '*'; color = COLORS.snow; }
      else { ch = '.'; color = COLORS.floor; }
      if (dimmed) color = '#2a2f3a';
      ctx.fillStyle = color;
      ctx.fillText(ch, px + 4, py + 1);
    }
  }
  // Items on the floor.
  for (var i = 0; i < region.items.length; i++) {
    var item = region.items[i];
    if (dark && dist(item.x, item.y, player.x, player.y) > 3.5) continue;
    ctx.fillStyle = item.kind === 'relic' ? COLORS.relic : item.kind === 'gear' ? COLORS.gear : item.kind === 'potion' ? COLORS.potion : COLORS.food;
    ctx.fillText(itemChar(item), MAP_X + item.x * TILE + 4, MAP_Y + item.y * TILE + 1);
  }
  // Enemies (with a tiny HP pip line under the beast).
  for (var j = 0; j < region.enemies.length; j++) {
    var e = region.enemies[j];
    if (dark && dist(e.x, e.y, player.x, player.y) > 3.5) continue;
    ctx.fillStyle = e.type === 'wolf' ? COLORS.wolf : e.type === 'thrower' ? COLORS.thrower : e.type === 'brute' ? COLORS.brute : COLORS.beast;
    ctx.fillText(e.ch, MAP_X + e.x * TILE + 4, MAP_Y + e.y * TILE + 1);
  }
  // The player, drawn last and brightest.
  ctx.fillStyle = COLORS.player;
  ctx.fillText('@', MAP_X + player.x * TILE + 4, MAP_Y + player.y * TILE + 1);
}

function drawHud(ctx, game) {
  var player = game.player;
  var region = regionById(game.world, player.region);
  var quest = game.quest;
  var x = HUD_X, w = HUD_W;
  ctx.fillStyle = COLORS.panel;
  ctx.fillRect(x, MAP_Y, w, 656);
  ctx.strokeStyle = COLORS.border;
  ctx.strokeRect(x + 0.5, MAP_Y + 0.5, w, 656);
  var y = MAP_Y + 12;
  ctx.font = 'bold 16px monospace';
  ctx.fillStyle = COLORS.gold;
  ctx.fillText('THE PASS', x + 14, y);
  y += 30;
  ctx.font = '15px monospace';
  var lines = [
    ['Seed', String(game.world.seed)],
    ['Region', region.id + ' / 9 — ' + region.name],
    ['Weather', region.weather + (region.mutated ? ' (changed)' : '')],
    ['Danger', region.danger === 'none' ? '—' : region.danger.toUpperCase()],
  ];
  for (var i = 0; i < lines.length; i++) {
    ctx.fillStyle = COLORS.dim;
    ctx.fillText(lines[i][0] + ':', x + 14, y);
    ctx.fillStyle = COLORS.text;
    ctx.fillText(lines[i][1], x + 96, y);
    y += 20;
  }
  y += 8;
  sectionTitle(ctx, x, y, 'QUEST');
  y += 26;
  ctx.fillStyle = quest.done ? COLORS.good : COLORS.text;
  y = wrapText(ctx, questLabel(quest), x + 14, y, w - 28, 20);
  y += 6;
  ctx.fillStyle = COLORS.dim;
  ctx.font = 'italic 14px monospace';
  y = wrapText(ctx, 'Clue: ' + quest.clue, x + 14, y, w - 28, 19);
  ctx.font = '15px monospace';
  y += 10;
  sectionTitle(ctx, x, y, 'GEAR & PACK');
  y += 26;
  var gearNames = ['torch', 'rope', 'cloak', 'picks', 'ward'];
  for (var g = 0; g < gearNames.length; g++) {
    var id = gearNames[g];
    var got = hasGear(player, id);
    ctx.fillStyle = got ? COLORS.good : COLORS.dim;
    ctx.fillText((got ? '[x] ' : '[ ] ') + ITEM_DEFS[id].name, x + 14, y);
    y += 18;
  }
  if (player.items.length > 0) {
    for (var p = 0; p < player.items.length; p++) {
      ctx.fillStyle = COLORS.text;
      ctx.fillText('  ' + (p + 1) + '. ' + player.items[p].name, x + 14, y);
      y += 18;
    }
  } else {
    ctx.fillStyle = COLORS.dim;
    ctx.fillText('  (no consumables — press g to pick up)', x + 14, y);
    y += 18;
  }
  if (player.hasRelic) {
    ctx.fillStyle = COLORS.relic;
    ctx.fillText('  * Carrying ' + quest.relicName + ' *', x + 14, y);
    y += 18;
  }
  y += 8;
  sectionTitle(ctx, x, y, 'STATUS');
  y += 26;
  ctx.fillStyle = player.hp <= 8 ? COLORS.danger : COLORS.text;
  ctx.fillText('HP  ' + hpBar(player.hp, player.maxHp) + ' ' + player.hp + '/' + player.maxHp, x + 14, y);
  y += 19;
  ctx.fillStyle = COLORS.text;
  ctx.fillText('Kills ' + player.kills + '    Turns ' + player.turns, x + 14, y);
  y += 19;
  ctx.fillText('Regions seen ' + game.visitedCount + ' / 9', x + 14, y);
  y += 12;
  sectionTitle(ctx, x, y, 'CONTROLS');
  y += 26;
  ctx.fillStyle = COLORS.dim;
  var controls = ['Arrows/WASD/hjkl — move', 'Bump attack · . wait · g get', 'i pack · u use · r restart'];
  for (var c = 0; c < controls.length; c++) {
    ctx.fillText(controls[c], x + 14, y);
    y += 19;
  }
}

function sectionTitle(ctx, x, y, text) {
  ctx.font = 'bold 14px monospace';
  ctx.fillStyle = COLORS.gold;
  ctx.fillText(text, x + 14, y);
  ctx.strokeStyle = COLORS.border;
  ctx.beginPath();
  ctx.moveTo(x + 14, y + 19.5);
  ctx.lineTo(x + HUD_W - 14, y + 19.5);
  ctx.stroke();
  ctx.font = '15px monospace';
}

function questLabel(quest) {
  if (quest.done) return 'QUEST DONE: ' + quest.goal;
  return 'QUEST: ' + quest.goal;
}

function hpBar(hp, max) {
  var n = 10;
  var filled = Math.round((hp / max) * n);
  var s = '[';
  for (var i = 0; i < n; i++) s += i < filled ? '#' : '-';
  return s + ']';
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  var words = text.split(' ');
  var line = '';
  for (var i = 0; i < words.length; i++) {
    var test = line === '' ? words[i] : line + ' ' + words[i];
    if (ctx.measureText(test).width > maxWidth && line !== '') {
      ctx.fillText(line, x, y);
      y += lineHeight;
      line = words[i];
    } else {
      line = test;
    }
  }
  if (line !== '') { ctx.fillText(line, x, y); y += lineHeight; }
  return y;
}

function wrapLines(ctx, text, maxWidth) {
  var words = text.split(' ');
  var lines = [];
  var line = '';
  for (var i = 0; i < words.length; i++) {
    var test = line === '' ? words[i] : line + ' ' + words[i];
    if (ctx.measureText(test).width > maxWidth && line !== '') {
      lines.push(line);
      line = words[i];
    } else {
      line = test;
    }
  }
  if (line !== '') lines.push(line);
  return lines;
}

function drawLog(ctx, game) {
  var x = MAP_X, y = LOG_Y + 26;
  ctx.fillStyle = COLORS.panel;
  ctx.fillRect(x, LOG_Y, 920, 162);
  ctx.strokeStyle = COLORS.border;
  ctx.strokeRect(x + 0.5, LOG_Y + 0.5, 920, 162);
  ctx.font = 'bold 14px monospace';
  ctx.fillStyle = COLORS.gold;
  ctx.fillText('THE PASS SPEAKS', x + 12, LOG_Y + 10);
  ctx.font = '15px monospace';
  var msgs = game.messages.slice(-3);
  var drawn = 0;
  for (var i = 0; i < msgs.length; i++) {
    var lines = wrapLines(ctx, msgs[i], 896);
    for (var j = 0; j < lines.length && drawn < 5; j++) {
      ctx.fillStyle = (i === msgs.length - 1 && j === lines.length - 1) ? COLORS.text : COLORS.dim;
      ctx.fillText(lines[j], x + 12, y);
      y += 20;
      drawn++;
    }
  }
  // Tactical hint line: what the player should be thinking about right now.
  var hint = tacticalHint(game);
  if (hint) {
    ctx.fillStyle = COLORS.gold;
    ctx.fillText('> ' + hint, x + 12, LOG_Y + 140);
  }
}

function tacticalHint(game) {
  var region = regionById(game.world, game.player.region);
  var player = game.player;
  var near = [];
  for (var i = 0; i < region.enemies.length; i++) {
    if (manhattan(region.enemies[i].x, region.enemies[i].y, player.x, player.y) <= 5) near.push(region.enemies[i]);
  }
  if (near.length === 0) {
    if (region.danger !== 'none') return 'Danger here: ' + (DANGER_TEXT[region.danger] || '');
    return 'The way on is through a gate (>). Watch for items (! + %).';
  }
  var wolves = 0, throwers = 0, brutes = 0;
  for (var j = 0; j < near.length; j++) {
    if (near[j].type === 'wolf') wolves++;
    else if (near[j].type === 'thrower') throwers++;
    else if (near[j].type === 'brute') brutes++;
  }
  if (wolves >= 2 && hasGear(player, 'torch')) return 'Wolves circle you — your TORCH keeps them at bay. Fight them one at a time.';
  if (wolves >= 2) return 'Wolves surround you! Fall back to a choke point (a narrow gap) so only one can reach you.';
  if (throwers > 0 && wolves === 0) return 'A Rock-thrower pelts you from range — close the distance fast, or break line of sight behind rock.';
  if (brutes > 0) return 'A Brute hits hard but moves slowly — kite it: hit, step back, wait for it to lumber after you.';
  if (wolves === 1) return 'A lone Wolf — it is fast but weak. Bump to attack; your torch scares it off.';
  return 'Enemies near. Choose your ground: choke points beat open ground.';
}

function drawTitle(ctx, game) {
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, 1280, 720);
  // Mountain art, centred.
  ctx.font = 'bold 20px monospace';
  ctx.fillStyle = COLORS.snow;
  for (var i = 0; i < MOUNTAIN_ART.length; i++) {
    var line = MOUNTAIN_ART[i];
    ctx.fillText(line, 640 - ctx.measureText(line).width / 2, 60 + i * 24);
  }
  ctx.font = 'bold 44px monospace';
  ctx.fillStyle = COLORS.gold;
  var title = 'WHEN THE MOUNTAIN CALLS';
  ctx.fillText(title, 640 - ctx.measureText(title).width / 2, 250);
  ctx.font = '20px monospace';
  ctx.fillStyle = COLORS.text;
  var sub = 'An ASCII roguelike — nine regions, one adventurer, one quest.';
  ctx.fillText(sub, 640 - ctx.measureText(sub).width / 2, 300);
  // Seed + quest preview panel.
  var boxX = 340, boxW = 600, boxY = 340, boxH = 190;
  ctx.fillStyle = COLORS.panel;
  ctx.fillRect(boxX, boxY, boxW, boxH);
  ctx.strokeStyle = COLORS.border;
  ctx.strokeRect(boxX + 0.5, boxY + 0.5, boxW, boxH);
  ctx.font = '16px monospace';
  var y = boxY + 18;
  ctx.fillStyle = COLORS.dim;
  ctx.fillText('Seed:', boxX + 18, y);
  ctx.fillStyle = COLORS.text;
  ctx.fillText(String(game.world.seed), boxX + 90, y);
  y += 28;
  ctx.fillStyle = COLORS.gold;
  ctx.fillText('QUEST', boxX + 18, y);
  y += 24;
  ctx.fillStyle = COLORS.text;
  y = wrapText(ctx, game.quest.goal, boxX + 18, y, boxW - 36, 22);
  y += 4;
  ctx.fillStyle = COLORS.dim;
  ctx.font = 'italic 15px monospace';
  y = wrapText(ctx, game.quest.clue, boxX + 18, y, boxW - 36, 20);
  ctx.font = 'bold 20px monospace';
  ctx.fillStyle = COLORS.good;
  var start = 'Press ENTER to start  —  Arrows/WASD move, bump to attack, g get, u use, . wait';
  ctx.fillText(start, 640 - ctx.measureText(start).width / 2, 580);
  ctx.font = '15px monospace';
  ctx.fillStyle = COLORS.dim;
  var credit = 'Original ASCII art — no external assets.  A new pass is born from every seed.';
  ctx.fillText(credit, 640 - ctx.measureText(credit).width / 2, 640);
}

function drawEnd(ctx, game) {
  var won = game.state === 'won';
  ctx.fillStyle = won ? '#0d1a10' : '#1a0d0d';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.font = 'bold 52px monospace';
  ctx.fillStyle = won ? COLORS.good : COLORS.danger;
  var banner = won ? 'THE MOUNTAIN IS QUIET' : 'YOU DIED';
  ctx.fillText(banner, 640 - ctx.measureText(banner).width / 2, 130);
  ctx.font = '20px monospace';
  ctx.fillStyle = COLORS.text;
  var reason = game.endReason || (won ? 'The quest is complete.' : 'The pass keeps its dead.');
  ctx.fillText(reason, 640 - ctx.measureText(reason).width / 2, 200);
  // Outcome box.
  var boxX = 260, boxW = 760, boxY = 235;
  var rows = [
    ['Outcome', won ? 'QUEST COMPLETE' : 'DEAD'],
    ['Quest', game.quest.goal],
    ['Seed', String(game.world.seed)],
    ['Regions seen', game.visitedCount + ' / 9'],
    ['Turns', String(game.player.turns)],
    ['Kills', String(game.player.kills)],
    ['Gear carried', game.player.gear.length > 0 ? game.player.gear.map(function (g) { return ITEM_DEFS[g].name; }).join(', ') : 'none'],
  ];
  ctx.font = '17px monospace';
  var boxH = 22;
  for (var i = 0; i < rows.length; i++) {
    boxH += Math.max(28, wrapLines(ctx, rows[i][1], boxW - 200).length * 24 + 4);
  }
  ctx.fillStyle = COLORS.panel;
  ctx.fillRect(boxX, boxY, boxW, boxH);
  ctx.strokeStyle = COLORS.border;
  ctx.strokeRect(boxX + 0.5, boxY + 0.5, boxW, boxH);
  var y = boxY + 22;
  for (var j = 0; j < rows.length; j++) {
    ctx.fillStyle = COLORS.dim;
    ctx.fillText(rows[j][0] + ':', boxX + 18, y);
    ctx.fillStyle = COLORS.text;
    var vlines = wrapLines(ctx, rows[j][1], boxW - 200);
    for (var k = 0; k < vlines.length; k++) {
      ctx.fillText(vlines[k], boxX + 180, y + k * 24);
    }
    y += Math.max(28, vlines.length * 24 + 4);
  }
  ctx.font = 'bold 20px monospace';
  ctx.fillStyle = COLORS.gold;
  var again = won ? 'Press r to climb again (new seed)' : 'Press r to try again';
  ctx.fillText(again, 640 - ctx.measureText(again).width / 2, 530);
  ctx.font = '15px monospace';
  ctx.fillStyle = COLORS.dim;
  var credit = 'Original ASCII art — no external assets.';
  ctx.fillText(credit, 640 - ctx.measureText(credit).width / 2, 580);
}

function drawInventory(ctx, game) {
  var boxX = 400, boxW = 480, boxY = 180, boxH = 320;
  ctx.fillStyle = 'rgba(5,7,10,0.92)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = COLORS.panel;
  ctx.fillRect(boxX, boxY, boxW, boxH);
  ctx.strokeStyle = COLORS.gold;
  ctx.strokeRect(boxX + 0.5, boxY + 0.5, boxW, boxH);
  ctx.font = 'bold 18px monospace';
  ctx.fillStyle = COLORS.gold;
  ctx.fillText('YOUR PACK — press a number to use, any other key to close', boxX + 16, boxY + 16);
  ctx.font = '16px monospace';
  var y = boxY + 56;
  for (var g = 0; g < game.player.gear.length; g++) {
    var id = game.player.gear[g];
    ctx.fillStyle = COLORS.good;
    ctx.fillText('[gear] ' + ITEM_DEFS[id].name + ' — ' + ITEM_DEFS[id].desc, boxX + 16, y);
    y += 26;
  }
  for (var i = 0; i < game.player.items.length; i++) {
    var item = game.player.items[i];
    ctx.fillStyle = COLORS.text;
    ctx.fillText((i + 1) + '. ' + item.name + ' — ' + ITEM_DEFS[item.id].desc, boxX + 16, y);
    y += 26;
  }
  if (game.player.gear.length === 0 && game.player.items.length === 0) {
    ctx.fillStyle = COLORS.dim;
    ctx.fillText('Empty. Find gear (!) and supplies (+ %) in the pass.', boxX + 16, y);
  }
}
