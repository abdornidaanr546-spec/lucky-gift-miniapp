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

// Порядок и шансы: чаще всего 1 Star и Teddy Bear, затем маленький шанс на Rose, очень маленький на Rocket,
// минимальный на Snoop Dogg и Fresh Socks (Fresh Socks почти никогда), плюс 1 слот ПУСТО
const REWARDS = [
  { id: 'star_1', name: '1 Star', emoji: '⭐', stars: 1, weight: 420 },
  { id: 'teddy_bear', name: 'Teddy Bear', emoji: '🧸', stars: 15, weight: 340 },
  { id: 'rose', name: 'Rose', emoji: '🌹', stars: 25, weight: 95 },
  { id: 'rocket', name: 'Rocket', emoji: '🚀', stars: 50, weight: 32 },
  { id: 'empty', name: 'ПУСТО', emoji: '∅', stars: 0, weight: 110 },
  { id: 'snoop_dogg', name: 'Snoop Dogg', emoji: '🐶', stars: 750, weight: 2 },
  { id: 'fresh_socks', name: 'Fresh Socks', emoji: '🧦', stars: 930, weight: 1 }
];

function getUser(userId) {
  const id = String(userId || 'guest');
  if (!users.has(id)) {
    users.set(id, {
      balance: 500,
      history: [],
      spins: 0,
      lastRewardId: null
    });
  }
  return users.get(id);
}

function rollReward(lastRewardId) {
  const pool = REWARDS.map(r => ({
    ...r,
    effectiveWeight: r.id === lastRewardId ? Math.max(1, Math.floor(r.weight * 0.7)) : r.weight
  }));
  const totalWeight = pool.reduce((sum, item) => sum + item.effectiveWeight, 0);
  let r = crypto.randomInt(0, totalWeight);
  for (const item of pool) {
    if (r < item.effectiveWeight) return item;
    r -= item.effectiveWeight;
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
  const bet = Number(req.body?.bet) || 10;
  const caseName = String(req.body?.caseName || 'БОМЖ');
  const user = getUser(userId);

  if (!Number.isFinite(bet) || bet < 1) {
    return res.status(400).json({ error: 'Некорректная стоимость прокрута' });
  }
  if (user.balance < bet) {
    return res.status(400).json({ error: 'Недостаточно звёзд на балансе' });
  }

  user.balance -= bet;
  user.spins += 1;

  const reward = rollReward(user.lastRewardId);
  user.lastRewardId = reward.id;

  const payout = Number(reward.stars || 0);
  user.balance += payout;

  const item = {
    id: `${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    title: `${reward.emoji} ${reward.name}`,
    name: reward.name,
    emoji: reward.emoji,
    caseName,
    payout,
    time: new Date().toTimeString().slice(0, 5)
  };

  user.history.unshift(item);
  user.history = user.history.slice(0, 25);

  res.json({
    prize: reward,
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
