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

// Шанси: найбільший на 1 зірку, потім Мішка, Роза, Ракета, і мінімальний на NFT (Снуп Дог, Фреш сокс)
const REWARDS = [
  { id: 'star_1', name: '1 зірка', emoji: '⭐', kind: 'star', mult: 1, weight: 420 },
  { id: 'bear', name: 'Мішка', emoji: '🧸', kind: 'tg_gift', mult: 0.8, weight: 250 },
  { id: 'rose', name: 'Роза', emoji: '🌹', kind: 'tg_gift', mult: 0.6, weight: 165 },
  { id: 'rocket', name: 'Ракета', emoji: '🚀', kind: 'tg_gift', mult: 1.4, weight: 105 },
  { id: 'snoop_dogg', name: 'Снуп Дог', emoji: '🐶', kind: 'nft', mult: 4, weight: 32 },
  { id: 'fresh_socks', name: 'Фреш сокс', emoji: '🧦', kind: 'nft', mult: 6, weight: 28 }
];

function getUser(userId) {
  const id = String(userId || 'guest');
  if (!users.has(id)) {
    users.set(id, {
      balance: 1000,
      history: [],
      spins: 0,
      inventory: []
    });
  }
  return users.get(id);
}

function rollReward(lastRewardId) {
  const pool = REWARDS.map(r => ({
    ...r,
    effectiveWeight: r.id === lastRewardId ? Math.max(5, Math.floor(r.weight * 0.55)) : r.weight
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
    spins: user.spins,
    inventory: user.inventory
  });
});

app.post('/api/spin', (req, res) => {
  const userId = req.body?.userId || 'guest';
  const bet = Number(req.body?.bet);
  const caseName = String(req.body?.caseName || 'Кейс');
  const user = getUser(userId);

  if (!Number.isFinite(bet) || bet < 10) {
    return res.status(400).json({ error: 'Мінімальна ставка — 10 ⭐' });
  }
  if (bet > user.balance) {
    return res.status(400).json({ error: 'Недостатньо зірок на балансі' });
  }

  user.balance -= bet;
  user.spins += 1;

  const reward = rollReward(user.lastRewardId);
  user.lastRewardId = reward.id;

  const starsValue = Math.max(1, Math.round(bet * reward.mult));
  // Якщо випала 1 зірка — додаємо 1 ⭐ (або вартість за множником для звичайних/NFT), зберігаємо в історію та інвентар
  const payout = reward.kind === 'star' ? 1 : starsValue;
  user.balance += payout;

  const item = {
    id: `${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    title: `${reward.emoji} ${reward.name}`,
    name: reward.name,
    emoji: reward.emoji,
    kind: reward.kind,
    caseName,
    payout,
    time: new Date().toTimeString().slice(0, 5)
  };

  user.history.unshift(item);
  user.history = user.history.slice(0, 25);

  if (reward.kind !== 'star') {
    user.inventory.unshift(item);
    user.inventory = user.inventory.slice(0, 40);
  }

  res.json({
    prize: reward,
    payout,
    balance: user.balance,
    history: user.history,
    spins: user.spins,
    inventory: user.inventory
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
    spins: user.spins,
    inventory: user.inventory
  });
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
