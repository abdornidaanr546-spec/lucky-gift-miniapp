const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname)));

const users = new Map();

const CASE_COSTS = {
  bomzh: 10,
  richi: 33,
  mazhor: 122,
  imperator: 177
};

const PRIZE_POOLS = {
  bomzh: [
    { id: 'snoop_dogg', name: 'Snoop Dogg', emoji: '🐶', stars: 435, weight: 4 },
    { id: 'fresh_socks', name: 'Fresh Socks', emoji: '🧦', stars: 390, weight: 5 },
    { id: 'rocket', name: 'Rocket', emoji: '🚀', stars: 50, weight: 18 },
    { id: 'rose', name: 'Rose', emoji: '🌹', stars: 25, weight: 22 },
    { id: 'teddy_bear', name: 'Teddy Bear', emoji: '🧸', stars: 15, weight: 25 },
    { id: 'star_1', name: '1 Star', emoji: '⭐', stars: 1, weight: 26 }
  ],
  richi: [
    { id: 'pepe', name: 'Pepe', emoji: '🐸', stars: 475000, weight: 1 },
    { id: 'snoop_cigar', name: 'Snoop Cigar', emoji: '🚬', stars: 1115, weight: 6 },
    { id: 'instant_ramen', name: 'Instant Ramen', emoji: '🍜', stars: 390, weight: 10 },
    { id: 'ice_cream', name: 'Ice Cream', emoji: '🍨', stars: 390, weight: 10 },
    { id: 'rocket', name: 'Rocket', emoji: '🚀', stars: 50, weight: 18 },
    { id: 'rose', name: 'Rose', emoji: '🌹', stars: 25, weight: 18 },
    { id: 'teddy_bear', name: 'Teddy Bear', emoji: '🧸', stars: 15, weight: 17 },
    { id: 'star_3', name: '3 Stars', emoji: '⭐', stars: 3, weight: 10 },
    { id: 'star_1', name: '1 Star', emoji: '⭐', stars: 1, weight: 10 }
  ],
  mazhor: [
    { id: 'durovs_cap', name: "Durov's Cap", emoji: '🧢', stars: 78120, weight: 2 },
    { id: 'astral_shard', name: 'Astral Shard', emoji: '💎', stars: 5524, weight: 5 },
    { id: 'swiss_watch', name: 'Swiss Watch', emoji: '⌚', stars: 4185, weight: 7 },
    { id: 'snoop_cigar', name: 'Snoop Cigar', emoji: '🚬', stars: 1115, weight: 14 },
    { id: 'signet_ring', name: 'Signet Ring', emoji: '💍', stars: 100, weight: 18 },
    { id: 'champagne', name: 'Champagne', emoji: '🍾', stars: 50, weight: 18 },
    { id: 'rocket', name: 'Rocket', emoji: '🚀', stars: 50, weight: 14 },
    { id: 'rose', name: 'Rose', emoji: '🌹', stars: 25, weight: 12 },
    { id: 'star_10', name: '10 Stars', emoji: '⭐', stars: 10, weight: 10 }
  ],
  imperator: [
    { id: 'astral_dragon', name: 'Astral Dragon', emoji: '🐉', stars: 106020, weight: 2 },
    { id: 'phantom_throne', name: 'Phantom Throne', emoji: '🪑', stars: 78120, weight: 3 },
    { id: 'durovs_cap', name: "Durov's Cap", emoji: '🧢', stars: 78120, weight: 3 },
    { id: 'hyperion_jet', name: 'Hyperion Jet', emoji: '🛸', stars: 28458, weight: 6 },
    { id: 'galaxy_orb', name: 'Galaxy Orb', emoji: '🔮', stars: 1032, weight: 14 },
    { id: 'royal_scepter', name: 'Royal Scepter', emoji: '🪄', stars: 591, weight: 16 },
    { id: 'swiss_watch', name: 'Swiss Watch', emoji: '⌚', stars: 484, weight: 18 },
    { id: 'signet_ring', name: 'Signet Ring', emoji: '💍', stars: 100, weight: 18 },
    { id: 'star_25', name: '25 Stars', emoji: '⭐', stars: 25, weight: 20 }
  ]
};

function getOrCreateUser(userId, clientBalance) {
  const key = String(userId || 'guest');
  if (!users.has(key)) {
    const startBal = typeof clientBalance === 'number' && clientBalance >= 0 ? clientBalance : 500;
    users.set(key, { balance: startBal, spins: 0 });
  }
  return users.get(key);
}

function pickWeighted(pool) {
  const total = pool.reduce((acc, item) => acc + (item.weight || 1), 0);
  let r = Math.random() * total;
  for (const item of pool) {
    r -= (item.weight || 1);
    if (r <= 0) return item;
  }
  return pool[pool.length - 1];
}

app.post('/api/state', (req, res) => {
  const user = getOrCreateUser(req.body?.userId);
  res.json({ balance: user.balance, spins: user.spins });
});

app.post('/api/spin', (req, res) => {
  const caseId = String(req.body?.caseId || 'bomzh').toLowerCase();
  const cost = CASE_COSTS[caseId] ?? Number(req.body?.bet ?? req.body?.cost ?? 10);
  const user = getOrCreateUser(req.body?.userId, req.body?.balance);

  if (user.balance < cost) {
    if (typeof req.body?.balance === 'number' && req.body.balance >= cost) {
      user.balance = req.body.balance;
    } else {
      return res.status(400).json({ error: 'Недостаточно звёзд на балансе', balance: user.balance, spins: user.spins });
    }
  }

  const pool = PRIZE_POOLS[caseId] || PRIZE_POOLS.bomzh;
  const prize = pickWeighted(pool);

  user.balance = Math.max(0, user.balance - cost) + Number(prize.stars || 0);
  user.spins += 1;

  res.json({
    prize,
    balance: user.balance,
    spins: user.spins
  });
});

app.post('/api/bonus', (req, res) => {
  const bonus = 250;
  const user = getOrCreateUser(req.body?.userId);
  user.balance += bonus;
  res.json({ bonus, balance: user.balance, spins: user.spins });
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
