#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');

const SAVE_FILE = path.join(__dirname, '../.game-state.json');

const ROOMS = {
  entrance: {
    name: 'Dungeon Entrance',
    desc: 'A cold stone archway. The stench of gas fees fills the air.',
    exits: { north: 'corridor' },
    items: ['sword', 'backpack'],
  },
  corridor: {
    name: 'Dark Corridor',
    desc: 'Torches flicker on the walls. NFT jpegs are hung as "art".',
    exits: { south: 'entrance', north: 'guardroom', east: 'treasury' },
    items: ['potion'],
  },
  guardroom: {
    name: 'Guard Room',
    desc: 'A burly NFT Chad blocks the way north. He smells of Discord.',
    exits: { south: 'corridor', north: 'vault' },
    items: ['key'],
    enemy: 'NFT Chad',
    trait: null,
  },
  treasury: {
    name: 'Side Treasury',
    desc: 'Shelves of forgotten altcoins. A shimmer catches your eye.',
    exits: { west: 'corridor' },
    items: [],
    trait: 'Golden Halo',
  },
  vault: {
    name: 'Trait Vault',
    desc: 'Rare traits float in glowing jars. One jar is cracked open — empty.',
    exits: { south: 'guardroom', north: 'boss' },
    items: [],
    trait: 'Laser Eyes',
    locked: true,
  },
  boss: {
    name: "BASED_LARRY's Lair",
    desc: 'The rug-puller himself lounges on a throne of exit liquidity.',
    exits: { south: 'vault' },
    items: ['mega_potion'],
    enemy: 'BASED_LARRY',
    trait: 'Diamond Hands',
  },
};

const ENEMIES = {
  'NFT Chad': { hp: 6, attack: 2, loot: 'key' },
  'BASED_LARRY': { hp: 12, attack: 3, loot: null },
};

const ITEMS = {
  sword:       { name: 'rusty Sword',     damage: 3 },
  backpack:    { name: 'worn Backpack',   effect: 'capacity' },
  potion:      { name: 'Health Potion',   heal: 4 },
  mega_potion: { name: 'Mega Potion',     heal: 8 },
  key:         { name: 'Vault Key',       effect: 'key' },
};

function freshState() {
  return {
    room: 'entrance',
    hp: 10,
    maxHp: 10,
    inventory: [],
    traitsFound: [],
    roomItems: Object.fromEntries(
      Object.entries(ROOMS).map(([k, v]) => [k, [...(v.items || [])]])
    ),
    roomEnemies: Object.fromEntries(
      Object.entries(ROOMS).map(([k, v]) => [k, v.enemy || null])
    ),
    lockedRooms: Object.fromEntries(
      Object.entries(ROOMS).map(([k, v]) => [k, v.locked || false])
    ),
  };
}

function loadState() {
  if (fs.existsSync(SAVE_FILE)) {
    return JSON.parse(fs.readFileSync(SAVE_FILE, 'utf8'));
  }
  return freshState();
}

function saveState(state) {
  fs.writeFileSync(SAVE_FILE, JSON.stringify(state, null, 2));
}

function hpBar(hp, max) {
  const filled = Math.round((hp / max) * 10);
  return '█'.repeat(filled) + '░'.repeat(10 - filled);
}

function header(state) {
  const traits = state.traitsFound.length;
  console.log(`\nHEALTH: [${hpBar(state.hp, state.maxHp)}] ${state.hp}/${state.maxHp}`);
  console.log(`TRAITS RECOVERED: ${traits}/3  ${traits > 0 ? state.traitsFound.join(', ') : ''}`);
}

function describeRoom(state) {
  const room = ROOMS[state.room];
  const items = state.roomItems[state.room];
  const enemy = state.roomEnemies[state.room];

  console.log(`\n[ ${room.name} ]`);
  console.log(room.desc);
  if (enemy) console.log(`\n⚠  ${enemy} is here!`);
  if (items.length) console.log(`\nItems: ${items.map(i => ITEMS[i]?.name || i).join(', ')}`);
  const exits = Object.keys(room.exits).join(', ').toUpperCase();
  console.log(`Exits: ${exits}`);
}

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function processCommand(state, input) {
  const parts = input.trim().toLowerCase().split(/\s+/);
  const cmd = parts[0];
  const arg = parts.slice(1).join(' ');
  const room = ROOMS[state.room];

  // LOOK
  if (cmd === 'look' || cmd === 'l') {
    describeRoom(state);
    return state;
  }

  // INVENTORY
  if (cmd === 'inventory' || cmd === 'inv' || cmd === 'i') {
    if (!state.inventory.length) {
      console.log('\nYour pockets are empty.');
    } else {
      console.log('\nInventory: ' + state.inventory.map(i => ITEMS[i]?.name || i).join(', '));
    }
    return state;
  }

  // GO
  if (cmd === 'go' || cmd === 'move' || ['north','south','east','west','n','s','e','w'].includes(cmd)) {
    const dir = (['north','south','east','west'].includes(cmd) ? cmd :
                 cmd === 'n' ? 'north' : cmd === 's' ? 'south' :
                 cmd === 'e' ? 'east' : cmd === 'w' ? 'west' : arg);
    const dest = room.exits[dir];
    if (!dest) {
      console.log(`\nYou can't go ${dir} from here.`);
      return state;
    }
    if (state.roomEnemies[state.room]) {
      console.log(`\nThe ${state.roomEnemies[state.room]} blocks your path! Deal with them first.`);
      return state;
    }
    if (state.lockedRooms[dest]) {
      if (state.inventory.includes('key')) {
        state.lockedRooms[dest] = false;
        console.log('\nYou use the Vault Key. The door grinds open!');
      } else {
        console.log('\nThe door is locked. You need a key.');
        return state;
      }
    }
    state.room = dest;
    const newRoom = ROOMS[state.room];
    console.log(`\nYou head ${dir}...`);
    describeRoom(state);

    // auto-collect trait
    if (newRoom.trait && !state.traitsFound.includes(newRoom.trait) && !state.roomEnemies[state.room]) {
      state.traitsFound.push(newRoom.trait);
      console.log(`\n✨ You recovered the rare trait: "${newRoom.trait}"!`);
    }
    return state;
  }

  // TAKE
  if (cmd === 'take' || cmd === 'get' || cmd === 'pick') {
    const roomItems = state.roomItems[state.room];
    const match = roomItems.find(i => (ITEMS[i]?.name || i).toLowerCase().includes(arg));
    if (!match) {
      console.log(`\nThere's no "${arg}" here to take.`);
      return state;
    }
    state.roomItems[state.room] = roomItems.filter(i => i !== match);
    state.inventory.push(match);
    console.log(`\nYou take the ${ITEMS[match]?.name || match}.`);
    return state;
  }

  // USE
  if (cmd === 'use' || cmd === 'drink') {
    const match = state.inventory.find(i => (ITEMS[i]?.name || i).toLowerCase().includes(arg));
    if (!match) {
      console.log(`\nYou don't have "${arg}".`);
      return state;
    }
    const item = ITEMS[match];
    if (item.heal) {
      state.inventory = state.inventory.filter(i => i !== match);
      const healed = Math.min(item.heal, state.maxHp - state.hp);
      state.hp += healed;
      console.log(`\nYou drink the ${item.name} and recover ${healed} HP.`);
    } else {
      console.log(`\nYou're not sure how to use the ${item.name} right now.`);
    }
    return state;
  }

  // ATTACK
  if (cmd === 'attack' || cmd === 'fight' || cmd === 'kill' || cmd === 'hit') {
    const enemy = state.roomEnemies[state.room];
    if (!enemy) {
      console.log('\nThere\'s nothing to attack here.');
      return state;
    }
    if (!state.inventory.includes('sword')) {
      console.log('\nYou need a weapon! (You have no sword.)');
      return state;
    }
    if (!state._enemyHp) state._enemyHp = {};
    if (!state._enemyHp[state.room]) state._enemyHp[state.room] = ENEMIES[enemy].hp;

    const playerDmg = randomInt(1, ITEMS.sword.damage);
    const enemyDmg = randomInt(1, ENEMIES[enemy].attack);

    state._enemyHp[state.room] -= playerDmg;
    state.hp -= enemyDmg;

    console.log(`\nYou slash the ${enemy} for ${playerDmg} damage!`);
    console.log(`The ${enemy} hits back for ${enemyDmg} damage!`);

    if (state.hp <= 0) {
      console.log('\n💀 You have been defeated. BASED_LARRY rugs you into the void.\n');
      fs.unlinkSync(SAVE_FILE);
      process.exit(0);
    }

    if (state._enemyHp[state.room] <= 0) {
      console.log(`\n⚔  The ${enemy} is defeated!`);
      state.roomEnemies[state.room] = null;
      const loot = ENEMIES[enemy].loot;
      if (loot) {
        state.roomItems[state.room].push(loot);
        console.log(`They dropped: ${ITEMS[loot]?.name || loot}`);
      }
      // collect trait if room has one
      const trait = ROOMS[state.room].trait;
      if (trait && !state.traitsFound.includes(trait)) {
        state.traitsFound.push(trait);
        console.log(`\n✨ You recovered the rare trait: "${trait}"!`);
      }
    } else {
      console.log(`${enemy} HP: ${state._enemyHp[state.room]}/${ENEMIES[enemy].hp}`);
    }
    return state;
  }

  // HELP
  if (cmd === 'help' || cmd === '?') {
    console.log(`
Commands:
  look / l              — describe current room
  go [direction]        — move (north/south/east/west)
  take [item]           — pick up an item
  use [item]            — use an item
  attack                — fight the enemy in the room
  inventory / i         — show your items
  help                  — show this help
`);
    return state;
  }

  console.log(`\nUnknown command: "${input}". Type HELP for commands.`);
  return state;
}

// ── MAIN ──────────────────────────────────────────────────────────────────────

const args = process.argv.slice(2);
const input = args.join(' ').trim();

let state = loadState();

if (!input || input === 'start' || input === 'new') {
  if (input === 'new') {
    state = freshState();
    console.log('\n[ New game started ]\n');
  }
  console.log(`
╔══════════════════════════════════════════════╗
║         NFT DUNGEON: THE TRAIT HUNT          ║
╚══════════════════════════════════════════════╝

You are a digital artist. Your generative NFT collection
is almost ready — but 3 rare traits have been stolen by
the notorious rug-puller BASED_LARRY and hidden deep
in his dungeon of smart contracts.

Recover all 3 traits to win. Type HELP for commands.
`);
  header(state);
  describeRoom(state);
} else {
  state = processCommand(state, input);
  if (state.traitsFound.length === 3 && !state.roomEnemies[state.room]) {
    header(state);
    console.log(`
🏆 YOU WIN! All 3 rare traits recovered!
   Your NFT collection is complete. BASED_LARRY is rugged.

   Collection: ${state.traitsFound.join(' | ')}
`);
    if (fs.existsSync(SAVE_FILE)) fs.unlinkSync(SAVE_FILE);
    process.exit(0);
  }
  header(state);
}

saveState(state);
console.log('\n> _');
