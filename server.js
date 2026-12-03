const express = require('express');
const crypto = require('crypto');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Простий старт у пам'яті сервера (для продакшну краще підключити базу даних)
const users = new Map();

const prizes = [
  { id: 'coins_0', name: 'Пусто (x0)', mult: 0, weight: 45 },
  { id: 'coins_1', name: 'Монети (x1)', mult: 1, weight: 30 },
  { id: 'gift_2', name: 'Срібний Подарунок (x2)', mult: 2, weight: 15 },
  { id: 'gift_5', name: 'Золотий Подарунок (x5)', mult: 5, weight: 8 },
  { id: 'jackpot_15', name: 'Джекпот (x15)', mult: 15, weight: 2 }
];

function getUser(userId) {
  const id = String(userId || 'guest');
  if (!users.has(id)) {
    users.set(id, { balance: 1000, history: [] });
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
  res.json({ balance: user.balance, history: user.history.slice(0, 10), prizes });
});

app.post('/api/spin', (req, res) => {
  const userId = req.body?.userId || 'guest';
  const bet = Math.floor(Number(req.body?.bet || 50));
  const user = getUser(userId);

  if (!Number.isFinite(bet) || bet < 10) {
    return res.status(400).json({ error: 'Мінімальна ставка — 10 монет' });
  }
  if (bet > user.balance) {
    return res.status(400).json({ error: 'Недостатньо балансу' });
  }

  user.balance -= bet;
  const prize = rollPrize();
  const payout = bet * prize.mult;
  user.balance += payout;

  const entry = {
    prizeName: prize.name,
    bet,
    payout,
    time: new Date().toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' })
  };
  user.history.unshift(entry);

  res.json({
    prize,
    payout,
    balance: user.balance,
    history: user.history.slice(0, 10)
  });
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
