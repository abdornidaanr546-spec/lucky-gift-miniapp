const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const BOT_TOKEN = String(process.env.BOT_TOKEN || '').trim();
const MIN_STARS_DEPOSIT = 50;
const REF_GOAL = 3;
const REF_REWARD_STARS = 50;
const FREE_CASE_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;

app.use(express.json());
app.use(express.static(__dirname));

const users = new Map();

function getOrCreateUser(userId) {
  const id = String(userId || 'guest');
  if (!users.has(id)) {
    users.set(id, {
      userId: id,
      balance: 500,
      spins: 0,
      inventory: [],
      invitedUsers: new Set(),
      referredBy: null,
      referralRewardClaimed: false,
      nextFreeSpinAt: 0,
      pendingInvoices: new Map(),
      paidInvoices: new Map()
    });
  }
  const u = users.get(id);
  if (!u.pendingInvoices) u.pendingInvoices = new Map();
  if (!u.paidInvoices) u.paidInvoices = new Map();
  return u;
}

function getUserPayload(user) {
  return {
    userId: user.userId,
    balance: user.balance,
    spins: user.spins,
    inventory: user.inventory,
    invitedCount: user.invitedUsers.size,
    referralRewardClaimed: user.referralRewardClaimed,
    nextFreeSpinAt: user.nextFreeSpinAt
  };
}

const CASE_POOLS = {
  free_nft: [
    { id: 'fresh_socks', name: 'Fresh Socks', emoji: '🧦', stars: 390, weight: 34 },
    { id: 'instant_ramen', name: 'Instant Ramen', emoji: '🍜', stars: 390, weight: 33 },
    { id: 'ice_cream', name: 'Ice Cream', emoji: '🍨', stars: 390, weight: 24 },
    { id: 'snoop_dogg', name: 'Snoop Dogg', emoji: '🐶', stars: 435, weight: 6 },
    { id: 'perfume_bottle', name: 'Perfume Bottle', emoji: '🧴', stars: 1032, weight: 2 },
    { id: 'snoop_cigar', name: 'Snoop Cigar', emoji: '🚬', stars: 1115, weight: 1 }
  ],
  bomzh: [
    { id: 'star_1', name: '1 Star', emoji: '⭐', stars: 1, weight: 45 },
    { id: 'teddy_bear', name: 'Teddy Bear', emoji: '🧸', stars: 15, weight: 40 },
    { id: 'rose', name: 'Rose', emoji: '🌹', stars: 25, weight: 10 },
    { id: 'rocket', name: 'Rocket', emoji: '🚀', stars: 50, weight: 5 }
  ],
  richi: [
    { id: 'star_1', name: '1 Star', emoji: '⭐', stars: 1, weight: 45 },
    { id: 'star_3', name: '3 Stars', emoji: '⭐', stars: 3, weight: 25 },
    { id: 'teddy_bear', name: 'Teddy Bear', emoji: '🧸', stars: 15, weight: 14 },
    { id: 'rose', name: 'Rose', emoji: '🌹', stars: 25, weight: 9 },
    { id: 'rocket', name: 'Rocket', emoji: '🚀', stars: 50, weight: 5 },
    { id: 'ice_cream', name: 'Ice Cream', emoji: '🍨', stars: 390, weight: 2 }
  ],
  mazhor: [
    { id: 'star_10', name: '10 Stars', emoji: '⭐', stars: 10, weight: 42 },
    { id: 'rose', name: 'Rose', emoji: '🌹', stars: 25, weight: 22 },
    { id: 'rocket', name: 'Rocket', emoji: '🚀', stars: 50, weight: 14 },
    { id: 'champagne', name: 'Champagne', emoji: '🍾', stars: 50, weight: 12 },
    { id: 'signet_ring', name: 'Signet Ring', emoji: '💍', stars: 100, weight: 8 },
    { id: 'snoop_cigar', name: 'Snoop Cigar', emoji: '🚬', stars: 1115, weight: 2 }
  ],
  imperator: [
    { id: 'signet_ring', name: 'Signet Ring', emoji: '💍', stars: 100, weight: 58 },
    { id: 'perfume_bottle', name: 'Perfume Bottle', emoji: '🧴', stars: 1032, weight: 27 },
    { id: 'swiss_watch', name: 'Swiss Watch', emoji: '⌚', stars: 4185, weight: 8 },
    { id: 'astral_shard', name: 'Astral Shard', emoji: '💎', stars: 5524, weight: 4 },
    { id: 'loot_bag', name: 'Loot Bag', emoji: '🎒', stars: 14500, weight: 2 },
    { id: 'precious_peach', name: 'Precious Peach', emoji: '🍑', stars: 28458, weight: 1 }
  ]
};

const ALL_GIFTS_SORTED = [
  { id: 'star_1', name: '1 Star', emoji: '⭐', stars: 1 },
  { id: 'star_3', name: '3 Stars', emoji: '⭐', stars: 3 },
  { id: 'star_10', name: '10 Stars', emoji: '⭐', stars: 10 },
  { id: 'teddy_bear', name: 'Teddy Bear', emoji: '🧸', stars: 15 },
  { id: 'rose', name: 'Rose', emoji: '🌹', stars: 25 },
  { id: 'rocket', name: 'Rocket', emoji: '🚀', stars: 50 },
  { id: 'champagne', name: 'Champagne', emoji: '🍾', stars: 50 },
  { id: 'signet_ring', name: 'Signet Ring', emoji: '💍', stars: 100 },
  { id: 'fresh_socks', name: 'Fresh Socks', emoji: '🧦', stars: 390 },
  { id: 'instant_ramen', name: 'Instant Ramen', emoji: '🍜', stars: 390 },
  { id: 'ice_cream', name: 'Ice Cream', emoji: '🍨', stars: 390 },
  { id: 'snoop_dogg', name: 'Snoop Dogg', emoji: '🐶', stars: 435 },
  { id: 'perfume_bottle', name: 'Perfume Bottle', emoji: '🧴', stars: 1032 },
  { id: 'snoop_cigar', name: 'Snoop Cigar', emoji: '🚬', stars: 1115 },
  { id: 'swiss_watch', name: 'Swiss Watch', emoji: '⌚', stars: 4185 },
  { id: 'astral_shard', name: 'Astral Shard', emoji: '💎', stars: 5524 },
  { id: 'loot_bag', name: 'Loot Bag', emoji: '🎒', stars: 14500 },
  { id: 'precious_peach', name: 'Precious Peach', emoji: '🍑', stars: 28458 },
  { id: 'durovs_cap', name: "Durov's Cap", emoji: '🧢', stars: 78120 },
  { id: 'heart_locket', name: 'Heart Locket', emoji: '💖', stars: 106020 },
  { id: 'pepe', name: 'Plush Pepe', emoji: '🐸', stars: 475000 }
];

function pickWeighted(pool) {
  const total = pool.reduce((sum, item) => sum + Number(item.weight || 1), 0);
  let r = Math.random() * total;
  for (const item of pool) {
    r -= Number(item.weight || 1);
    if (r <= 0) return item;
  }
  return pool[0];
}

function getNextUpgradeTier(currentStars) {
  const s = Number(currentStars || 0);
  const next = ALL_GIFTS_SORTED.find(g => g.stars > s);
  if (next) return next;
  return { id: 'pepe', name: 'Plush Pepe', emoji: '🐸', stars: Math.max(s + 1, s * 2) };
}

async function answerPreCheckoutQuery(preCheckoutQueryId, ok = true, errorMessage = '') {
  if (!BOT_TOKEN || !preCheckoutQueryId) return;
  try {
    const body = ok
      ? { pre_checkout_query_id: preCheckoutQueryId, ok: true }
      : { pre_checkout_query_id: preCheckoutQueryId, ok: false, error_message: errorMessage || 'Помилка оплати' };
    await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/answerPreCheckoutQuery`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
  } catch (err) {
    console.error('answerPreCheckoutQuery error:', err?.message || err);
  }
}

async function handleTelegramUpdate(update) {
  if (!update || typeof update !== 'object') return;

  if (update.pre_checkout_query) {
    const pq = update.pre_checkout_query;
    let payloadData = {};
    try {
      payloadData = JSON.parse(pq.invoice_payload || '{}');
    } catch (_) {}

    const amount = Number(pq.total_amount || payloadData.amount || 0);
    if (pq.currency !== 'XTR' || !Number.isFinite(amount) || amount < MIN_STARS_DEPOSIT) {
      await answerPreCheckoutQuery(pq.id, false, 'Некоректна сума платежу');
      return;
    }

    await answerPreCheckoutQuery(pq.id, true);
    return;
  }

  const sp = update.message?.successful_payment;
  if (sp) {
    let payloadData = {};
    try {
      payloadData = JSON.parse(sp.invoice_payload || '{}');
    } catch (_) {}

    const userId = String(payloadData.userId || update.message?.from?.id || 'guest');
    const invoiceId = String(payloadData.invoiceId || sp.telegram_payment_charge_id || `paid_${Date.now()}`);
    const amount = Math.floor(Number(sp.total_amount || payloadData.amount || 0));

    if (amount >= MIN_STARS_DEPOSIT) {
      const user = getOrCreateUser(userId);
      user.pendingInvoices.delete(invoiceId);
      user.paidInvoices.set(invoiceId, {
        amount,
        chargeId: sp.telegram_payment_charge_id || '',
        claimed: false,
        paidAt: Date.now()
      });
    }
  }
}

app.post(['/telegram/webhook', '/api/telegram/webhook'], async (req, res) => {
  try {
    await handleTelegramUpdate(req.body);
  } catch (err) {
    console.error('Webhook handling error:', err?.message || err);
  }
  return res.status(200).json({ ok: true });
});

app.post('/api/state', (req, res) => {
  const userId = String(req.body?.userId || 'guest');
  const startParam = String(req.body?.startParam || '');
  const user = getOrCreateUser(userId);

  if (startParam.startsWith('ref_') && userId !== 'guest') {
    const inviterId = decodeURIComponent(startParam.slice(4));
    if (inviterId && inviterId !== userId && !user.referredBy) {
      user.referredBy = inviterId;
      const inviter = getOrCreateUser(inviterId);
      inviter.invitedUsers.add(userId);
    }
  }

  return res.json(getUserPayload(user));
});

app.post('/api/spin', (req, res) => {
  const userId = String(req.body?.userId || 'guest');
  const caseId = String(req.body?.caseId || 'bomzh');
  const cost = Math.max(0, Number(req.body?.cost ?? req.body?.bet ?? 0));
  const user = getOrCreateUser(userId);

  if (caseId === 'free_nft') {
    const now = Date.now();
    if (user.nextFreeSpinAt && now < user.nextFreeSpinAt) {
      return res.status(400).json({
        error: 'Бесплатный прокрут доступен раз в 7 дней',
        nextFreeSpinAt: user.nextFreeSpinAt
      });
    }
    user.nextFreeSpinAt = now + FREE_CASE_COOLDOWN_MS;
  } else {
    if (user.balance < cost) {
      return res.status(400).json({ error: 'Недостаточно звёзд на балансе' });
    }
    user.balance -= cost;
  }

  const pool = CASE_POOLS[caseId] || CASE_POOLS.bomzh;
  const picked = pickWeighted(pool);
  const prize = {
    uid: `nft_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    id: picked.id,
    name: picked.name,
    emoji: picked.emoji,
    stars: picked.stars,
    sourceCaseId: caseId,
    upgradeStreak: 0
  };

  user.spins += 1;
  user.inventory.unshift(prize);

  return res.json({
    prize,
    ...getUserPayload(user)
  });
});

app.post('/api/gift/sell', (req, res) => {
  const userId = String(req.body?.userId || 'guest');
  const uid = String(req.body?.uid || '');
  const reqStars = Math.max(0, Number(req.body?.stars || 0));
  const user = getOrCreateUser(userId);

  const idx = user.inventory.findIndex(x => x.uid === uid);
  let addStars = reqStars;
  if (idx !== -1) {
    addStars = Number(user.inventory[idx].stars || reqStars);
    user.inventory.splice(idx, 1);
  }

  user.balance += addStars;
  return res.json({
    soldStars: addStars,
    ...getUserPayload(user)
  });
});

app.post('/api/gift/upgrade', (req, res) => {
  const userId = String(req.body?.userId || 'guest');
  const uid = String(req.body?.uid || '');
  const chance = Math.min(95, Math.max(0.5, Number(req.body?.chance || 40)));
  const streak = Math.max(0, Number(req.body?.streak || 0));
  const user = getOrCreateUser(userId);

  const idx = user.inventory.findIndex(x => x.uid === uid);
  const currentItem = idx !== -1 ? user.inventory[idx] : req.body?.item;
  if (!currentItem) {
    return res.status(404).json({ error: 'Подарок не найден в инвентаре' });
  }

  const success = Math.random() * 100 < chance;
  if (success) {
    const nextTier = getNextUpgradeTier(currentItem.stars);
    const upgraded = {
      uid: currentItem.uid || uid,
      id: nextTier.id,
      name: nextTier.name,
      emoji: nextTier.emoji,
      stars: nextTier.stars,
      sourceCaseId: currentItem.sourceCaseId || 'bomzh',
      upgradeStreak: streak + 1
    };
    if (idx !== -1) {
      user.inventory[idx] = upgraded;
    } else {
      user.inventory.unshift(upgraded);
    }
    return res.json({
      success: true,
      prize: upgraded,
      ...getUserPayload(user)
    });
  }

  if (idx !== -1) {
    user.inventory.splice(idx, 1);
  }
  return res.json({
    success: false,
    ...getUserPayload(user)
  });
});

app.post('/api/gift/claim', (req, res) => {
  const userId = String(req.body?.userId || 'guest');
  const user = getOrCreateUser(userId);
  if (user.invitedUsers.size < REF_GOAL) {
    return res.status(400).json({ error: `Нужно пригласить ${REF_GOAL} друзей` });
  }
  return res.json({
    ok: true,
    ...getUserPayload(user)
  });
});

app.post('/api/referral/claim', (req, res) => {
  const userId = String(req.body?.userId || 'guest');
  const user = getOrCreateUser(userId);

  if (user.referralRewardClaimed) {
    return res.status(400).json({
      error: 'Награда уже получена',
      invitedCount: user.invitedUsers.size,
      claimed: true
    });
  }
  if (user.invitedUsers.size < REF_GOAL) {
    return res.status(400).json({
      error: `Приглашено ${user.invitedUsers.size} из ${REF_GOAL} друзей`,
      invitedCount: user.invitedUsers.size,
      claimed: false
    });
  }

  user.referralRewardClaimed = true;
  user.balance += REF_REWARD_STARS;
  return res.json({
    reward: REF_REWARD_STARS,
    invitedCount: user.invitedUsers.size,
    claimed: true,
    ...getUserPayload(user)
  });
});

app.post('/api/deposit/stars/invoice', async (req, res) => {
  try {
    const amount = Math.floor(Number(req.body?.amount || 0));
    const userId = String(req.body?.userId || 'guest');
    if (!Number.isFinite(amount) || amount < MIN_STARS_DEPOSIT) {
      return res.status(400).json({ error: `Мінімум ${MIN_STARS_DEPOSIT} ⭐` });
    }

    const user = getOrCreateUser(userId);
    const invoiceId = `stars_${userId}_${Date.now()}`;
    user.pendingInvoices.set(invoiceId, amount);

    if (!BOT_TOKEN) {
      console.error('BOT_TOKEN is missing in environment');
      return res.status(500).json({ error: 'Не налаштовано BOT_TOKEN на сервері' });
    }

    const tgRes = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/createInvoiceLink`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Поповнення балансу',
        description: `Поповнення балансу у Lucky Gift на ${amount} ⭐`,
        payload: JSON.stringify({ userId, amount, invoiceId }),
        currency: 'XTR',
        prices: [{ label: `${amount} ⭐`, amount }]
      })
    });
    const tgData = await tgRes.json();

    if (!tgData.ok || !tgData.result) {
      console.error('Telegram createInvoiceLink error:', JSON.stringify(tgData));
      return res.status(500).json({
        error: tgData.description || 'Telegram не повернув посилання на рахунок'
      });
    }

    return res.json({ invoiceUrl: tgData.result, invoiceId });
  } catch (err) {
    console.error('Invoice route exception:', err?.message || err);
    return res.status(500).json({ error: 'Помилка сервера при створенні рахунку' });
  }
});

app.post('/api/deposit/stars/confirm', (req, res) => {
  const userId = String(req.body?.userId || 'guest');
  const invoiceId = String(req.body?.invoiceId || '');
  const user = getOrCreateUser(userId);

  let paidEntry = invoiceId ? user.paidInvoices.get(invoiceId) : null;
  if (!paidEntry) {
    for (const [key, val] of user.paidInvoices.entries()) {
      if (!val.claimed) {
        invoiceId || key;
        paidEntry = { ...val, _key: key };
        break;
      }
    }
  }

  if (!paidEntry || paidEntry.claimed) {
    return res.json({ pending: true, ...getUserPayload(user) });
  }

  const keyToMark = paidEntry._key || invoiceId;
  const original = user.paidInvoices.get(keyToMark);
  if (original) {
    original.claimed = true;
  }

  const baseAmount = Math.floor(Number(original?.amount || paidEntry.amount || 0));
  if (!baseAmount || baseAmount < MIN_STARS_DEPOSIT) {
    return res.status(400).json({ error: 'Некоректна сума оплати' });
  }

  const bonus = Math.floor(baseAmount * 0.05);
  const totalAdd = baseAmount + bonus;
  user.balance = Math.max(0, Number(user.balance || 0) + totalAdd);

  return res.json({
    added: totalAdd,
    baseAmount,
    bonus,
    ...getUserPayload(user)
  });
});

app.post('/api/deposit/nft', (req, res) => {
  const userId = String(req.body?.userId || 'guest');
  const uid = String(req.body?.uid || '');
  const user = getOrCreateUser(userId);

  user.inventory = user.inventory.filter(x => x.uid !== uid);
  return res.json({
    ok: true,
    ...getUserPayload(user)
  });
});

app.get('*', (_req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Lucky Gift server running on port ${PORT}`);
});
