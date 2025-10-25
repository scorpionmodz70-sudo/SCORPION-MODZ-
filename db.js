const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, 'data.sqlite3');
const db = new sqlite3.Database(dbPath);

db.serialize(() => {
  db.run(`
    CREATE TABLE IF NOT EXISTS keys (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      key_text TEXT NOT NULL,
      type TEXT NOT NULL,        -- 'global' or 'user'
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL,
      meta TEXT
    )
  `);
});

module.exports = db;