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
  richi: 100
};

// Fresh Socks = 1 / 1000 (0.1%), Snoop Dogg = 3 / 1000 (0.3%)
const REWARDS = [
  { id: 'star_1', name: '1 Star', emoji: '⭐', stars: 1, weight: 536 },
  { id: 'teddy_bear', name: 'Teddy Bear', emoji: '🧸', stars: 15, weight: 370 },
  { id: 'rose', name: 'Rose', emoji: '🌹', stars: 25, weight: 70 },
  { id: 'rocket', name: 'Rocket', emoji: '🚀', stars: 50, weight: 20 },
  { id: 'snoop_dogg', name: 'Snoop Dogg', emoji: '🐶', stars: 750, weight: 3 },
  { id: 'fresh_socks', name: 'Fresh Socks', emoji: '🧦', stars: 930, weight: 1 }
];

function getUser(userId) {
  const id = String(userId || 'guest');
  if (!users.has(id)) {
    users.set(id, {
      balance: 500,
      history: [],
      spins: 0
    });
  }
  return users.get(id);
}

function rollReward() {
  const totalWeight = REWARDS.reduce((sum, item) => sum + item.weight, 0);
  let r = crypto.randomInt(0, totalWeight);
  for (const item of REWARDS) {
    if (r < item.weight) return item;
    r -= item.weight;
  }
  return REWARDS[0];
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
  const caseId = String(req.body?.caseId || 'bomzh');
  const caseName = String(req.body?.caseName || 'БОМЖ');
  const bet = CASE_COSTS[caseId] ?? (Number(req.body?.bet) || 10);
  const user = getUser(userId);

  if (!Number.isFinite(bet) || bet < 1) {
    return res.status(400).json({ error: 'Некорректная стоимость прокрута' });
  }
  if (user.balance < bet) {
    return res.status(400).json({ error: 'Недостаточно звёзд на балансе' });
  }

  user.balance -= bet;
  user.spins += 1;

  const reward = rollReward();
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
    prize: {
      id: reward.id,
      name: reward.name,
      emoji: reward.emoji,
      stars: payout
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
