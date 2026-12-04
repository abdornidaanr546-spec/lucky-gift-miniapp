const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

const REF_GOAL = 3;
const REF_REWARD_STARS = 50;

app.use(express.json());
app.use(express.static(path.join(__dirname)));

const users = new Map();

const CASE_COSTS = {
  bomzh: 10,
  richi: 33,
  mazhor: 122,
  imperator: 177
};

// Правило для richi, mazhor, imperator:
// - 3 найдорожчі призи мають weight: 0 (0% шансу, ніколи не падають)
// - найдешевший приз має найбільшу вагу (найбільший шанс випадіння)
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
    { id: 'pepe', name: 'Pepe', emoji: '🐸', stars: 475000, weight: 0 },
    { id: 'snoop_cigar', name: 'Snoop Cigar', emoji: '🚬', stars: 1115, weight: 0 },
    { id: 'instant_ramen', name: 'Instant Ramen', emoji: '🍜', stars: 390, weight: 0 },
    { id: 'ice_cream', name: 'Ice Cream', emoji: '🍨', stars: 390, weight: 2 },
    { id: 'rocket', name: 'Rocket', emoji: '🚀', stars: 50, weight: 5 },
    { id: 'rose', name: 'Rose', emoji: '🌹', stars: 25, weight: 9 },
    { id: 'teddy_bear', name: 'Teddy Bear', emoji: '🧸', stars: 15, weight: 14 },
    { id: 'star_3', name: '3 Stars', emoji: '⭐', stars: 3, weight: 25 },
    { id: 'star_1', name: '1 Star', emoji: '⭐', stars: 1, weight: 45 }
  ],
  mazhor: [
    { id: 'durovs_cap', name: "Durov's Cap", emoji: '🧢', stars: 78120, weight: 0 },
    { id: 'astral_shard', name: 'Astral Shard', emoji: '💎', stars: 5524, weight: 0 },
    { id: 'swiss_watch', name: 'Swiss Watch', emoji: '⌚', stars: 4185, weight: 0 },
    { id: 'snoop_cigar', name: 'Snoop Cigar', emoji: '🚬', stars: 1115, weight: 2 },
    { id: 'signet_ring', name: 'Signet Ring', emoji: '💍', stars: 100, weight: 8 },
    { id: 'champagne', name: 'Champagne', emoji: '🍾', stars: 50, weight: 12 },
    { id: 'rocket', name: 'Rocket', emoji: '🚀', stars: 50, weight: 14 },
    { id: 'rose', name: 'Rose', emoji: '🌹', stars: 25, weight: 22 },
    { id: 'star_10', name: '10 Stars', emoji: '⭐', stars: 10, weight: 42 }
  ],
  imperator: [
    { id: 'pepe', name: 'Plush Pepe', emoji: '🐸', stars: 475000, weight: 0 },
    { id: 'heart_locket', name: 'Heart Locket', emoji: '💖', stars: 106020, weight: 0 },
    { id: 'durovs_cap', name: "Durov's Cap", emoji: '🧢', stars: 78120, weight: 0 },
    { id: 'precious_peach', name: 'Precious Peach', emoji: '🍑', stars: 28458, weight: 1 },
    { id: 'loot_bag', name: 'Loot Bag', emoji: '🎒', stars: 14500, weight: 2 },
    { id: 'astral_shard', name: 'Astral Shard', emoji: '💎', stars: 5524, weight: 4 },
    { id: 'swiss_watch', name: 'Swiss Watch', emoji: '⌚', stars: 4185, weight: 8 },
    { id: 'perfume_bottle', name: 'Perfume Bottle', emoji: '🧴', stars: 1032, weight: 27 },
    { id: 'signet_ring', name: 'Signet Ring', emoji: '💍', stars: 100, weight: 58 }
  ]
};

function getOrCreateUser(userId, clientBalance) {
  const key = String(userId || 'guest');
  if (!users.has(key)) {
    const startBal = typeof clientBalance === 'number' && clientBalance >= 0 ? clientBalance : 500;
    users.set(key, {
      balance: startBal,
      spins: 0,
      invitedBy: null,
      referrals: new Set(),
      referralRewardClaimed: false
    });
  }
  return users.get(key);
}

function trackReferral(invitedUserId, startParam) {
  if (!invitedUserId || invitedUserId === 'guest' || !startParam) return;
  const match = String(startParam).trim().match(/^ref_(.+)$/);
  if (!match) return;

  const inviterId = String(match[1]).trim();
  if (!inviterId || inviterId === invitedUserId || inviterId === 'guest') return;

  const invitedUser = getOrCreateUser(invitedUserId);
  if (invitedUser.invitedBy) return;

  const inviterUser = getOrCreateUser(inviterId);
  invitedUser.invitedBy = inviterId;
  inviterUser.referrals.add(invitedUserId);
}

function getUserPayload(user) {
  return {
    balance: user.balance,
    spins: user.spins,
    invitedCount: user.referrals.size,
    referralGoal: REF_GOAL,
    referralReward: REF_REWARD_STARS,
    referralRewardClaimed: user.referralRewardClaimed
  };
}

function pickWeighted(pool) {
  const eligible = pool.filter(item => Number(item.weight || 0) > 0);
  const activePool = eligible.length > 0 ? eligible : pool;
  const total = activePool.reduce((acc, item) => acc + Number(item.weight || 0), 0);

  if (total <= 0) {
    return activePool[activePool.length - 1];
  }

  let r = Math.random() * total;
  for (const item of activePool) {
    r -= Number(item.weight || 0);
    if (r <= 0) return item;
  }
  return activePool[activePool.length - 1];
}

app.post('/api/state', (req, res) => {
  const userId = String(req.body?.userId || 'guest');
  trackReferral(userId, req.body?.startParam);
  const user = getOrCreateUser(userId);
  res.json(getUserPayload(user));
});

app.post('/api/spin', (req, res) => {
  const caseId = String(req.body?.caseId || 'bomzh').toLowerCase();
  const cost = CASE_COSTS[caseId] ?? Number(req.body?.bet ?? req.body?.cost ?? 10);
  const user = getOrCreateUser(req.body?.userId, req.body?.balance);

  if (user.balance < cost) {
    if (typeof req.body?.balance === 'number' && req.body.balance >= cost) {
      user.balance = req.body.balance;
    } else {
      return res.status(400).json({ error: 'Недостаточно звёзд на балансе', ...getUserPayload(user) });
    }
  }

  const pool = PRIZE_POOLS[caseId] || PRIZE_POOLS.bomzh;
  const prize = pickWeighted(pool);

  user.balance = Math.max(0, user.balance - cost) + Number(prize.stars || 0);
  user.spins += 1;

  res.json({
    prize,
    ...getUserPayload(user)
  });
});

app.post('/api/referral/claim', (req, res) => {
  const userId = String(req.body?.userId || 'guest');
  const user = getOrCreateUser(userId);

  if (user.referralRewardClaimed) {
    return res.status(400).json({
      error: 'Награда за 3 приглашённых уже получена',
      claimed: true,
      ...getUserPayload(user)
    });
  }

  if (user.referrals.size < REF_GOAL) {
    return res.status(400).json({
      error: `Приглашено ${user.referrals.size} из ${REF_GOAL}. Приз выдаётся при 3/3`,
      claimed: false,
      ...getUserPayload(user)
    });
  }

  user.balance += REF_REWARD_STARS;
  user.referralRewardClaimed = true;

  res.json({
    reward: REF_REWARD_STARS,
    claimed: true,
    ...getUserPayload(user)
  });
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
