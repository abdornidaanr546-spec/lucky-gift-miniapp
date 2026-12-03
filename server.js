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

const prizes = [
  { id: 'coins_0', name: 'Пусто (x0)', mult: 0, weight: 45 },
  { id: 'coins_1', name: 'Монети (x1)', mult: 1, weight: 30 },
  { id: 'gift_2', name: 'Срібний Подарунок (x2)', mult: 2, weight: 15 },
  { id: 'gift_5', name: 'Золотий Подарунок (x5)', mult: 5, weight: 7 },
  { id: 'jackpot_15', name: 'Джекпот (x15)', mult: 15, weight: 3 }
];

function getUser(userId) {
  const id = String(userId || 'guest');
  if (!users.has(id)) {
    users.set(id, { balance: 1000, history: [], spins: 0 });
  }
  return users.get(id);
}

function rollPrize() {
  const totalWeight = prizes.reduce((sum, p) => sum + p.weight, 0);
  let r = crypto.randomInt(0, totalWeight);
  for (const p of prizes) {
    if (r < p.weight) return p;
    r -= p.weight;
  }
  return prizes[0];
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
  const bet = Number(req.body?.bet);
  const user = getUser(userId);

  if (!Number.isFinite(bet) || bet < 10) {
    return res.status(400).json({ error: 'Мінімальна ставка — 10' });
  }
  if (bet > user.balance) {
    return res.status(400).json({ error: 'Недостатньо монет' });
  }

  user.balance -= bet;
  user.spins += 1;

  const prize = rollPrize();
  const payout = bet * prize.mult;
  user.balance += payout;

  const item = {
    title: prize.name,
    payout,
    time: new Date().toTimeString().slice(0, 5)
  };
  user.history.unshift(item);
  user.history = user.history.slice(0, 20);

  res.json({
    prize,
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
