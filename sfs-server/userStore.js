const fs = require('fs');
const path = require('path');
const initSqlJs = require('sql.js');

function sanitizeUserRecord(record) {
  return {
    id: Number(record.id) || 0,
    odId: record.odId || '',
    username: record.username || '',
    password: record.password || '',
    email: record.email || null,
    avatarId: Number(record.avatarId) || 1,
    level: Number(record.level) || 1,
    experience: Number(record.experience) || 0,
    coins: Number(record.coins) || 0,
    items: Array.isArray(record.items) ? record.items : [],
    achievements: Array.isArray(record.achievements) ? record.achievements : [],
    friends: Array.isArray(record.friends) ? record.friends : [],
    userVars: record.userVars && typeof record.userVars === 'object' ? record.userVars : {},
    createdAt: record.createdAt || new Date().toISOString(),
    lastLogin: record.lastLogin || null
  };
}

async function createUserStore(dbPath) {
  const resolvedDbPath = path.resolve(dbPath);
  fs.mkdirSync(path.dirname(resolvedDbPath), { recursive: true });

  const sqlWasmDir = path.dirname(require.resolve('sql.js/dist/sql-wasm.js'));
  const SQL = await initSqlJs({
    locateFile: (file) => path.join(sqlWasmDir, file)
  });

  let db;
  if (fs.existsSync(resolvedDbPath)) {
    db = new SQL.Database(fs.readFileSync(resolvedDbPath));
  } else {
    db = new SQL.Database();
  }

  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      email TEXT,
      profile_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  function persist() {
    fs.writeFileSync(resolvedDbPath, Buffer.from(db.export()));
  }

  function getAllUsers() {
    const stmt = db.prepare('SELECT id, username, password_hash, email, profile_json FROM users ORDER BY id ASC');
    const users = [];

    while (stmt.step()) {
      const row = stmt.getAsObject();
      const profile = JSON.parse(row.profile_json);
      users.push(sanitizeUserRecord({
        ...profile,
        id: row.id,
        username: row.username,
        password: row.password_hash,
        email: row.email
      }));
    }

    stmt.free();
    return users;
  }

  function getUserByUsername(username) {
    const stmt = db.prepare('SELECT id, username, password_hash, email, profile_json FROM users WHERE username = ?');
    stmt.bind([username]);

    let user = null;
    if (stmt.step()) {
      const row = stmt.getAsObject();
      const profile = JSON.parse(row.profile_json);
      user = sanitizeUserRecord({
        ...profile,
        id: row.id,
        username: row.username,
        password: row.password_hash,
        email: row.email
      });
    }

    stmt.free();
    return user;
  }

  function upsertUser(user) {
    const normalized = sanitizeUserRecord(user);
    const now = new Date().toISOString();
    const profileJson = JSON.stringify({
      ...normalized,
      password: undefined
    });

    if (normalized.id) {
      db.run(
        `
          INSERT INTO users (id, username, password_hash, email, profile_json, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, COALESCE((SELECT created_at FROM users WHERE id = ?), ?), ?)
          ON CONFLICT(id) DO UPDATE SET
            username = excluded.username,
            password_hash = excluded.password_hash,
            email = excluded.email,
            profile_json = excluded.profile_json,
            updated_at = excluded.updated_at
        `,
        [
          normalized.id,
          normalized.username,
          normalized.password,
          normalized.email,
          profileJson,
          normalized.id,
          normalized.createdAt,
          now
        ]
      );
    } else {
      db.run(
        `
          INSERT INTO users (username, password_hash, email, profile_json, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?)
        `,
        [
          normalized.username,
          normalized.password,
          normalized.email,
          profileJson,
          normalized.createdAt,
          now
        ]
      );
      normalized.id = Number(db.exec('SELECT last_insert_rowid() AS id')[0].values[0][0]);
    }

    persist();
    return sanitizeUserRecord(normalized);
  }

  persist();

  return {
    dbPath: resolvedDbPath,
    getAllUsers,
    getUserByUsername,
    upsertUser,
    persist
  };
}

module.exports = {
  createUserStore
};
