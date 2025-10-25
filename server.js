const express = require('express');
const path = require('path');
const helmet = require('helmet');
const cors = require('cors');
const cron = require('node-cron');
const db = require('db');
const { generateReadableKey } = require('keygen');

const app = express();
app.use(helmet());
app.use(express.json());
app.use(cors());
app.use(express.static(path.join(__dirname, 'public')));

const ADMIN_KEY = process.env.ADMIN_KEY || 'change-me-to-a-strong-secret';
const KEY_TTL_MS = 3 * 24 * 60 * 60 * 1000; // 3 days

function saveKeyToDb(keyText, type = 'global', ttlMs = KEY_TTL_MS, meta = null) {
  const created = Date.now();
  const expires = created + ttlMs;
  return new Promise((resolve, reject) => {
    db.run(
      'INSERT INTO keys (key_text, type, created_at, expires_at, meta) VALUES (?, ?, ?, ?, ?)',
      [keyText, type, created, expires, meta],
      function (err) {
        if (err) return reject(err);
        resolve({ id: this.lastID, key_text: keyText, type, created_at: created, expires_at: expires });
      }
    );
  });
}

function getCurrentGlobalKey() {
  return new Promise((resolve, reject) => {
    const now = Date.now();
    db.get(
      'SELECT * FROM keys WHERE type = ? AND expires_at > ? ORDER BY created_at DESC LIMIT 1',
      ['global', now],
      (err, row) => {
        if (err) return reject(err);
        resolve(row || null);
      }
    );
  });
}

async function ensureGlobalKeyExists() {
  const current = await getCurrentGlobalKey();
  if (!current) {
    const key = generateReadableKey();
    await saveKeyToDb(key, 'global');
    return key;
  }
  return current.key_text;
}

app.get('/api/global-key', async (req, res) => {
  try {
    const current = await getCurrentGlobalKey();
    if (!current) {
      const newKey = await ensureGlobalKeyExists();
      return res.json({ key: newKey, expires_at: Date.now() + KEY_TTL_MS });
    }
    res.json({ key: current.key_text, expires_at: current.expires_at });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'server_error' });
  }
});

// User can click to generate their own key, valid for 3 days
const rateLimitMap = new Map(); // in-memory simple rate limiting: ip->timestamp
const RATE_LIMIT_MS = 5 * 1000; // one generation per 5 seconds per IP

app.post('/api/generate-user', async (req, res) => {
  try {
    const ip = req.ip || req.connection.remoteAddress;
    const last = rateLimitMap.get(ip) || 0;
    if (Date.now() - last < RATE_LIMIT_MS) {
      return res.status(429).json({ error: 'rate_limited' });
    }
    rateLimitMap.set(ip, Date.now());
    const key = generateReadableKey();
    const row = await saveKeyToDb(key, 'user');
    res.json({ key: key, expires_at: row.expires_at });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'server_error' });
  }
});

// Admin endpoint to force-generate a new global key (protected by ADMIN_KEY header)
app.post('/api/generate-admin', async (req, res) => {
  try {
    const secret = req.headers['x-admin-key'] || '';
    if (!secret || secret !== ADMIN_KEY) return res.status(401).json({ error: 'unauthorized' });
    const key = generateReadableKey();
    const saved = await saveKeyToDb(key, 'global');
    res.json({ key: saved.key_text, expires_at: saved.expires_at });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'server_error' });
  }
});

// Optional: list keys (for debugging) - you can remove in production
app.get('/api/keys', (req, res) => {
  db.all('SELECT id, key_text, type, created_at, expires_at FROM keys ORDER BY created_at DESC LIMIT 200', [], (err, rows) => {
    if (err) return res.status(500).json({ error: 'server_error' });
    res.json({ keys: rows });
  });
});

// Ensure there's a valid global key on start
ensureGlobalKeyExists()
  .then((k) => {
    console.log('Global key ensured:', k);
  })
  .catch((e) => {
    console.error('Error ensuring global key', e);
  });

// Scheduler: generate a new global key every 3 days at 00:00:00 server time
// cron expression format: second minute hour day month dayOfWeek
// "0 0 0 */3 * *" => at 00:00:00 every 3rd day-of-month (1,4,7,10,...).
cron.schedule('0 0 0 */3 * *', async () => {
  try {
    const key = generateReadableKey();
    await saveKeyToDb(key, 'global');
    console.log('Scheduled new global key generated at', new Date().toISOString());
  } catch (err) {
    console.error('Scheduled key generation failed', err);
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log('Server running on port', PORT);
});