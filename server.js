const express = require('express');
const crypto = require('crypto');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(__dirname));

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

const users = new Map();

const CASE_COSTS = {
  bomzh: 10,
  richi: 33,
  mazhor: 199
};

const CASE_REWARDS = {
  bomzh: [
    { id: 'star_1', name: '1 Star', emoji: '⭐', stars: 1, weight: 520 },
    { id: 'teddy_bear', name: 'Teddy Bear', emoji: '🧸', stars: 15, weight: 350 },
    { id: 'rose', name: 'Rose', emoji: '🌹', stars: 25, weight: 90 },
    { id: 'rocket', name: 'Rocket', emoji: '🚀', stars: 50, weight: 30 },
    { id: 'snoop_dogg', name: 'Snoop Dogg', emoji: '🐶', stars: 750, weight: 3 },
    { id: 'fresh_socks', name: 'Fresh Socks', emoji: '🧦', stars: 930, weight: 1.5 }
  ],
  richi: [
    { id: 'star_1', name: '1 Star', emoji: '⭐', stars: 1, weight: 420 },
    { id: 'star_3', name: '3 Stars', emoji: '⭐', stars: 3, weight: 260 },
    { id: 'teddy_bear', name: 'Teddy Bear', emoji: '🧸', stars: 15, weight: 190 },
    { id: 'rose', name: 'Rose', emoji: '🌹', stars: 25, weight: 85 },
    { id: 'rocket', name: 'Rocket', emoji: '🚀', stars: 50, weight: 35 },
    { id: 'instant_ramen', name: 'Instant Ramen', emoji: '🍜', stars: 393, weight: 6 },
    { id: 'ice_cream', name: 'Ice Cream', emoji: '🍨', stars: 393, weight: 6 },
    { id: 'snoop_cigar', name: 'Snoop Cigar', emoji: '🚬', stars: 1121, weight: 1.2 },
    { id: 'pepe', name: 'Pepe', emoji: '🐸', stars: 480000, weight: 0.01 }
  ],
  mazhor: [
    { id: 'star_10', name: '10 Stars', emoji: '⭐', stars: 10, weight: 430 },
    { id: 'rose', name: 'Rose', emoji: '🌹', stars: 25, weight: 270 },
    { id: 'rocket', name: 'Rocket', emoji: '🚀', stars: 50, weight: 180 },
    { id: 'champagne', name: 'Champagne', emoji: '🍾', stars: 450, weight: 75 },
    { id: 'snoop_cigar', name: 'Snoop Cigar', emoji: '🚬', stars: 1121, weight: 32 },
    { id: 'ton_diamond', name: 'TON Diamond', emoji: '💎', stars: 3200, weight: 9 },
    { id: 'rolex_nft', name: 'Rolex NFT', emoji: '⌚', stars: 8500, weight: 2.5 },
    { id: 'cyber_lambo', name: 'Cyber Lambo', emoji: '🏎️', stars: 25000, weight: 0.6 },
    { id: 'gold_crown', name: 'Gold Crown', emoji: '👑', stars: 150000, weight: 0.08 }
  ]
};

function getUser(id) {
  const key = String(id || 'guest');
  if (!users.has(key)) {
    users.set(key, {
      balance: 500,
      history: [],
      spins: 0
    });
  }
  return users.get(key);
}

function rollReward(pool) {
  const totalWeight = pool.reduce((sum, item) => sum + item.weight, 0);
  let r = (crypto.randomInt(0, 1000000) / 1000000) * totalWeight;
  for (const item of pool) {
    if (r < item.weight) return item;
    r -= item.weight;
  }
  return pool[0];
}

app.post('/api/state', (req, res) => {
  const userId = req.body?.userId || 'guest';
  const user = getUser(userId);
  res.json({
    balance: user.balance,
    history: user.history,
    spins: user.spins
  });
});

app.post('/api/spin', (req, res) => {
  const userId = req.body?.userId || 'guest';
  const caseId = String(req.body?.caseId || 'bomzh').toLowerCase();
  const mult = Math.min(5, Math.max(1, Number(req.body?.multiplier) || 1));
  const baseCost = CASE_COSTS[caseId] ?? 10;
  const bet = Number.isFinite(Number(req.body?.bet)) && Number(req.body?.bet) >= baseCost
    ? Number(req.body.bet)
    : baseCost * mult;

  const user = getUser(userId);

  if (!Number.isFinite(bet) || bet < 1) {
    return res.status(400).json({ error: 'Некорректная стоимость прокрута' });
  }
  if (user.balance < bet) {
    return res.status(400).json({ error: 'Недостаточно звёзд на балансе' });
  }

  user.balance -= bet;
  user.spins += 1;

  const pool = CASE_REWARDS[caseId] || CASE_REWARDS.bomzh;
  const reward = rollReward(pool);
  const payout = Number(reward.stars || 0) * mult;
  user.balance += payout;

  const item = {
    id: `${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    title: `${reward.emoji} ${reward.name}`,
    name: reward.name,
    emoji: reward.emoji,
    caseName: req.body?.caseName || caseId,
    payout,
    time: new Date().toTimeString().slice(0, 5)
  };

  user.history.unshift(item);
  user.history = user.history.slice(0, 25);

  res.json({
    prize: {
      id: reward.id,
      name: reward.name,
      emoji: reward.emoji,
      stars: Number(reward.stars || 0)
    },
    payout,
    balance: user.balance,
    history: user.history,
    spins: user.spins
  });
});

app.post('/api/bonus', (req, res) => {
  const userId = req.body?.userId || 'guest';
  const user = getUser(userId);
  const bonusAmount = 250;
  user.balance += bonusAmount;

  res.json({
    bonus: bonusAmount,
    balance: user.balance,
    history: user.history,
    spins: user.spins
  });
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
