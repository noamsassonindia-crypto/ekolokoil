/**
 * SQLite Database Wrapper for Ekoloko
 * Uses sql.js (pure JS SQLite) with a pg.Client-compatible API.
 * Falls back seamlessly when PostgreSQL is unavailable.
 */

const fs = require("fs");
const path = require("path");
const initSqlJs = require("sql.js");

const DB_PATH = path.join(__dirname, "ekoloko.sqlite");

// Minimal schema for auto-initialization
const AUTO_SCHEMA = `
CREATE TABLE IF NOT EXISTS accounts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE,
  password TEXT NOT NULL,
  password_hash TEXT,
  email TEXT DEFAULT '',
  is_activated INTEGER DEFAULT 1,
  is_banned INTEGER DEFAULT 0,
  ispaying INTEGER DEFAULT 0,
  ranger_level INTEGER DEFAULT 0,
  last_login TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS players (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL UNIQUE REFERENCES accounts(id) ON DELETE CASCADE,
  name TEXT,
  level INTEGER DEFAULT 1,
  gold INTEGER DEFAULT 100,
  activity_points INTEGER DEFAULT 0,
  leadership_points INTEGER DEFAULT 0,
  skintone INTEGER DEFAULT 1,
  eyes INTEGER DEFAULT 1,
  mouth INTEGER DEFAULT 1,
  hair INTEGER DEFAULT 1,
  makeup INTEGER DEFAULT 0,
  gender INTEGER DEFAULT 1,
  is_mod INTEGER DEFAULT 0,
  mod INTEGER DEFAULT 0,
  equiped TEXT DEFAULT '{"19":0,"20":0,"21":0,"22":0}',
  inventory TEXT DEFAULT '{}',
  recycle_inventory TEXT DEFAULT '{}',
  online INTEGER DEFAULT 0,
  ranger_level INTEGER DEFAULT 0,
  seniority_level INTEGER DEFAULT 1,
  advisor_level INTEGER DEFAULT 0,
  is_premium INTEGER DEFAULT 0,
  premium_days_left INTEGER DEFAULT 0,
  animal_level INTEGER DEFAULT 0,
  has_house INTEGER DEFAULT 0,
  house_locked INTEGER DEFAULT 0,
  tutorial_step INTEGER DEFAULT 0,
  card_albums TEXT DEFAULT '{}',
  card_inventory TEXT DEFAULT '{}',
  potions TEXT DEFAULT '{}',
  animals_adopted TEXT DEFAULT '{}',
  gardener_level INTEGER DEFAULT 0,
  gardener_points INTEGER DEFAULT 0,
  credits_store_credits INTEGER DEFAULT 0,
  last_login TEXT,
  updated_at TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS rooms (
  id INTEGER PRIMARY KEY,
  name TEXT,
  sound TEXT,
  swf TEXT,
  max_trash_items INTEGER DEFAULT 0,
  zone_id INTEGER DEFAULT 0,
  level INTEGER DEFAULT 1,
  leadership INTEGER DEFAULT 0,
  item INTEGER DEFAULT 0,
  must_equip INTEGER DEFAULT 0,
  premium INTEGER DEFAULT 0,
  pioneer_points INTEGER DEFAULT 0,
  seniority INTEGER DEFAULT 0,
  life_level_type INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS portals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  room_a INTEGER DEFAULT 0,
  room_b INTEGER DEFAULT 0,
  state INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS items (
  id INTEGER PRIMARY KEY,
  name TEXT,
  type INTEGER DEFAULT 0,
  level INTEGER DEFAULT 1,
  leadership INTEGER DEFAULT 0,
  gender INTEGER DEFAULT 2,
  ordinal INTEGER DEFAULT 0,
  inventory_type INTEGER DEFAULT 0,
  price INTEGER DEFAULT 0,
  sell_price INTEGER DEFAULT 0,
  tradeble INTEGER DEFAULT 1,
  premium INTEGER DEFAULT 0,
  valid_for_days INTEGER DEFAULT 0,
  pioneer_points INTEGER DEFAULT 0,
  seniority INTEGER DEFAULT 0,
  recycled_creation_price INTEGER DEFAULT 0,
  recycled_items TEXT DEFAULT '[]',
  store_available INTEGER DEFAULT 1
);

CREATE TABLE IF NOT EXISTS item_types (
  id INTEGER PRIMARY KEY,
  name TEXT
);

CREATE TABLE IF NOT EXISTS stores (
  id INTEGER PRIMARY KEY,
  name TEXT
);

CREATE TABLE IF NOT EXISTS store_items (
  store_id INTEGER,
  item_id INTEGER,
  PRIMARY KEY (store_id, item_id)
);

CREATE TABLE IF NOT EXISTS games (
  id INTEGER PRIMARY KEY,
  name TEXT,
  url TEXT,
  npc_id INTEGER DEFAULT 0,
  xml TEXT,
  icon_url TEXT,
  type INTEGER DEFAULT 0,
  premium INTEGER DEFAULT 0,
  display_order INTEGER DEFAULT 0,
  one_on_one_visible INTEGER DEFAULT 1
);

CREATE TABLE IF NOT EXISTS game_types (
  id INTEGER PRIMARY KEY,
  name TEXT
);

CREATE TABLE IF NOT EXISTS npcs (
  id INTEGER PRIMARY KEY,
  name TEXT,
  history TEXT,
  blubble TEXT,
  url TEXT,
  px INTEGER DEFAULT 0,
  py INTEGER DEFAULT 0,
  msgs TEXT,
  room_id INTEGER DEFAULT 0,
  premium_only INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS animals (
  id INTEGER PRIMARY KEY,
  type_level INTEGER DEFAULT 0,
  max_age INTEGER DEFAULT 0,
  price INTEGER DEFAULT 0,
  quiz_id INTEGER DEFAULT 0,
  food_group INTEGER DEFAULT 0,
  clean_price INTEGER DEFAULT 0,
  item INTEGER DEFAULT 0,
  player_level INTEGER DEFAULT 1,
  pioneer_points INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS animal_stores (
  id INTEGER PRIMARY KEY,
  name TEXT
);

CREATE TABLE IF NOT EXISTS animal_food (
  id INTEGER PRIMARY KEY,
  name TEXT,
  price INTEGER DEFAULT 0,
  food_group INTEGER DEFAULT 0,
  animal_id INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS animal_food_groups (
  id INTEGER PRIMARY KEY,
  name TEXT
);

CREATE TABLE IF NOT EXISTS quests (
  id INTEGER PRIMARY KEY,
  level INTEGER DEFAULT 1,
  name TEXT,
  premium INTEGER DEFAULT 0,
  priority INTEGER DEFAULT 0,
  group_id INTEGER DEFAULT 0,
  sub_group INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS quest_groups (
  id INTEGER PRIMARY KEY,
  name TEXT
);

CREATE TABLE IF NOT EXISTS player_quest_tasks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  quest_id INTEGER,
  task_id INTEGER,
  completed INTEGER DEFAULT 0,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS potions (
  id INTEGER PRIMARY KEY,
  name TEXT,
  price INTEGER DEFAULT 0,
  affects_avatar INTEGER DEFAULT 0,
  type INTEGER DEFAULT 0,
  allow_non_pioneers INTEGER DEFAULT 1,
  hide_board INTEGER DEFAULT 0,
  hide_hair INTEGER DEFAULT 0,
  hide_hat INTEGER DEFAULT 0,
  hide_hover INTEGER DEFAULT 0,
  intro_id INTEGER DEFAULT 0,
  should_walk INTEGER DEFAULT 1
);

CREATE TABLE IF NOT EXISTS potion_stores (
  id INTEGER PRIMARY KEY,
  name TEXT
);

CREATE TABLE IF NOT EXISTS house_items (
  id INTEGER PRIMARY KEY,
  type INTEGER DEFAULT 0,
  ordinal INTEGER DEFAULT 0,
  color INTEGER DEFAULT 0,
  price INTEGER DEFAULT 0,
  sell_price INTEGER DEFAULT 0,
  premium INTEGER DEFAULT 0,
  valid_for_days INTEGER DEFAULT 0,
  pioneer_points INTEGER DEFAULT 0,
  seniority INTEGER DEFAULT 0,
  store_available INTEGER DEFAULT 1,
  house_types TEXT DEFAULT '[]',
  electric_units INTEGER DEFAULT 0,
  recycled_items TEXT DEFAULT '[]',
  recycled_creation_price INTEGER DEFAULT 0,
  pattern TEXT,
  pattern_opposite TEXT,
  location TEXT,
  age INTEGER DEFAULT 0,
  event_id INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS house_item_types (
  id INTEGER PRIMARY KEY,
  name TEXT
);

CREATE TABLE IF NOT EXISTS house_types (
  id INTEGER PRIMARY KEY,
  seniority INTEGER DEFAULT 0,
  premium INTEGER DEFAULT 0,
  price INTEGER DEFAULT 0,
  size_change_price INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS recycle_bins (
  id INTEGER PRIMARY KEY,
  name TEXT,
  room_id INTEGER DEFAULT 0,
  type INTEGER DEFAULT 0,
  capacity INTEGER DEFAULT 10
);

CREATE TABLE IF NOT EXISTS credits_store_products (
  id INTEGER PRIMARY KEY,
  name TEXT,
  price INTEGER DEFAULT 0,
  credits INTEGER DEFAULT 0,
  discount INTEGER DEFAULT 0,
  premium INTEGER DEFAULT 0,
  available INTEGER DEFAULT 1,
  quantity_left INTEGER DEFAULT 999
);
`;

const DEFAULT_ROOMS = [
  [101, "101", null, "room_101.swf", 0, 1, 1, 0, 0, 0, 0, 0, 0, 0],
  [102, "102", null, "room_102.swf", 0, 1, 1, 0, 0, 0, 0, 0, 0, 0],
  [103, "103", null, "room_103.swf", 0, 1, 1, 0, 0, 0, 0, 0, 0, 0],
  [104, "104", null, "room_104.swf", 0, 1, 1, 0, 0, 0, 0, 0, 0, 0],
  [105, "105", null, "room_105.swf", 0, 1, 1, 0, 0, 0, 0, 0, 0, 0],
  [106, "106", null, "room_106.swf", 0, 1, 1, 0, 0, 0, 0, 0, 0, 0],
  [107, "107", null, "room_107.swf", 0, 1, 1, 0, 0, 0, 0, 0, 0, 0],
  [108, "108", null, "room_108.swf", 0, 1, 1, 0, 0, 0, 0, 0, 0, 0],
  [109, "109", null, "room_109.swf", 0, 1, 1, 0, 0, 0, 0, 0, 0, 0],
  [110, "110", null, "room_110.swf", 0, 1, 1, 0, 0, 0, 0, 0, 0, 0],
  [111, "111", null, "room_111.swf", 0, 1, 1, 0, 0, 0, 0, 0, 0, 0],
  [112, "112", null, "room_112.swf", 0, 1, 1, 0, 0, 0, 0, 0, 0, 0],
  [113, "113", null, "room_113.swf", 0, 1, 1, 0, 0, 0, 0, 0, 0, 0],
  [114, "114", null, "room_114.swf", 0, 1, 1, 0, 0, 0, 0, 0, 0, 0],
  [115, "115", null, "room_115.swf", 0, 1, 1, 0, 0, 0, 0, 0, 0, 0],
  [116, "116", null, "room_116.swf", 0, 1, 1, 0, 0, 0, 0, 0, 0, 0],
  [117, "117", null, "room_117.swf", 0, 1, 1, 0, 0, 0, 0, 0, 0, 0],
  [118, "118", null, "room_118.swf", 0, 1, 1, 0, 0, 0, 0, 0, 0, 0],
  [119, "119", null, "room_119.swf", 0, 1, 1, 0, 0, 0, 0, 0, 0, 0],
  [120, "120", null, "room_120.swf", 0, 1, 1, 0, 0, 0, 0, 0, 0, 0],
  [121, "121", null, "room_121.swf", 0, 1, 1, 0, 0, 0, 0, 0, 0, 0],
  [122, "122", null, "room_122.swf", 0, 1, 1, 0, 0, 0, 0, 0, 0, 0],
  [123, "123", null, "room_123.swf", 0, 1, 1, 0, 0, 0, 0, 0, 0, 0],
  [124, "124", null, "room_124.swf", 0, 1, 1, 0, 0, 0, 0, 0, 0, 0],
  [125, "125", null, "room_125.swf", 0, 1, 1, 0, 0, 0, 0, 0, 0, 0],
  [126, "126", null, "room_126.swf", 0, 1, 1, 0, 0, 0, 0, 0, 0, 0],
  [127, "127", null, "room_127.swf", 0, 1, 1, 0, 0, 0, 0, 0, 0, 0],
  [128, "128", null, "room_128.swf", 0, 1, 1, 0, 0, 0, 0, 0, 0, 0],
  [129, "129", null, "room_129.swf", 0, 1, 1, 0, 0, 0, 0, 0, 0, 0],
  [130, "130", null, "room_130.swf", 0, 1, 1, 0, 0, 0, 0, 0, 0, 0],
  [131, "131", null, "room_131.swf", 0, 1, 1, 0, 0, 0, 0, 0, 0, 0],
  [132, "132", null, "room_132.swf", 0, 1, 1, 0, 0, 0, 0, 0, 0, 0],
  [133, "133", null, "room_133.swf", 0, 1, 1, 0, 0, 0, 0, 0, 0, 0],
  [134, "134", null, "room_134.swf", 0, 1, 1, 0, 0, 0, 0, 0, 0, 0],
  [135, "135", null, "room_135.swf", 0, 1, 1, 0, 0, 0, 0, 0, 0, 0],
  [136, "136", null, "room_136.swf", 0, 1, 1, 0, 0, 0, 0, 0, 0, 0],
  [137, "137", null, "room_137.swf", 0, 1, 1, 0, 0, 0, 0, 0, 0, 0],
  [138, "138", null, "room_138.swf", 0, 1, 1, 0, 0, 0, 0, 0, 0, 0],
  [139, "139", null, "room_139.swf", 0, 1, 1, 0, 0, 0, 0, 0, 0, 0],
  [140, "140", null, "room_140.swf", 0, 1, 1, 0, 0, 0, 0, 0, 0, 0],
  [141, "141", null, "room_141.swf", 0, 1, 1, 0, 0, 0, 0, 0, 0, 0],
  [142, "142", null, "room_142.swf", 0, 1, 1, 0, 0, 0, 0, 0, 0, 0],
  [143, "143", null, "room_143.swf", 0, 1, 1, 0, 0, 0, 0, 0, 0, 0],
  [144, "144", null, "room_144.swf", 0, 1, 1, 0, 0, 0, 0, 0, 0, 0],
  [145, "145", null, "room_145.swf", 0, 1, 1, 0, 0, 0, 0, 0, 0, 0],
  [146, "146", null, "room_146.swf", 0, 1, 1, 0, 0, 0, 0, 0, 0, 0],
  [147, "147", null, "room_147.swf", 0, 1, 1, 0, 0, 0, 0, 0, 0, 0],
  [148, "148", null, "room_148.swf", 0, 1, 1, 0, 0, 0, 0, 0, 0, 0],
  [149, "149", null, "room_149.swf", 0, 1, 1, 0, 0, 0, 0, 0, 0, 0],
  [150, "150", null, "room_150.swf", 0, 1, 1, 0, 0, 0, 0, 0, 0, 0],
  [151, "151", null, "room_151.swf", 0, 1, 1, 0, 0, 0, 0, 0, 0, 0],
];

async function seedDefaults(dbClient) {
  const countResult = await dbClient.query("SELECT COUNT(*) as cnt FROM rooms");
  if (countResult.rows[0].cnt > 0) return; // Already seeded

  for (const r of DEFAULT_ROOMS) {
    await dbClient.query(
      `INSERT OR IGNORE INTO rooms (id, name, sound, swf, max_trash_items, zone_id, level, leadership, item, must_equip, premium, pioneer_points, seniority, life_level_type)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      r
    );
  }

  const itemTypes = [[1, "Clothes"], [2, "Accessory"], [3, "Shoes"], [4, "Hat"]];
  for (const it of itemTypes) {
    await dbClient.query("INSERT OR IGNORE INTO item_types (id, name) VALUES (?, ?)", it);
  }

  await dbClient.query("INSERT OR IGNORE INTO stores (id, name) VALUES (1, 'Main Store')");
  await dbClient.query("INSERT OR IGNORE INTO stores (id, name) VALUES (2, 'Premium Store')");

  const items = [
    [1, "Green Shirt", 1, 1, 0, 2, 1, 0, 50, 25, 1, 0, 0, 0, 0, 0, '[]', 1],
    [2, "Blue Pants", 1, 1, 0, 2, 2, 0, 60, 30, 1, 0, 0, 0, 0, 0, '[]', 1],
    [3, "Red Shoes", 3, 1, 0, 2, 3, 1, 40, 20, 1, 0, 0, 0, 0, 0, '[]', 1],
    [4, "Cool Hat", 4, 2, 0, 2, 4, 1, 80, 40, 1, 0, 0, 0, 0, 0, '[]', 1],
    [5, "Necklace", 2, 1, 0, 1, 5, 1, 100, 50, 1, 0, 0, 0, 0, 0, '[]', 1],
  ];
  for (const it of items) {
    await dbClient.query(
      `INSERT OR IGNORE INTO items (id, name, type, level, leadership, gender, ordinal, inventory_type, price, sell_price, tradeble, premium, valid_for_days, pioneer_points, seniority, recycled_creation_price, recycled_items, store_available)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      it
    );
  }
  for (const it of items) {
    await dbClient.query("INSERT OR IGNORE INTO store_items (store_id, item_id) VALUES (1, ?)", [it[0]]);
  }

  await dbClient.query("INSERT OR IGNORE INTO game_types (id, name) VALUES (1, 'Trivia')");
  await dbClient.query("INSERT OR IGNORE INTO game_types (id, name) VALUES (2, 'Puzzle')");
  await dbClient.query("INSERT OR IGNORE INTO game_types (id, name) VALUES (3, 'Arcade')");

  const npcs = [
    [1, "Eco Guide", "Welcome to Ekoloko!", "Hello!", null, 400, 300, "[]", 101, 0],
    [2, "Shop Keeper", "I sell items.", "Buy something!", null, 200, 200, "[]", 102, 0],
    [3, "Quest Giver", "Help the environment!", "Save the planet!", null, 300, 250, "[]", 103, 0],
  ];
  for (const n of npcs) {
    await dbClient.query(
      "INSERT OR IGNORE INTO npcs (id, name, history, blubble, url, px, py, msgs, room_id, premium_only) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      n
    );
  }

  await dbClient.query("INSERT OR IGNORE INTO quest_groups (id, name) VALUES (1, 'Tutorial')");
  await dbClient.query("INSERT OR IGNORE INTO quests (id, level, name, premium, priority, group_id, sub_group) VALUES (1, 1, 'Welcome Quest', 0, 1, 1, 1)");

  await dbClient.query("INSERT OR IGNORE INTO animal_food_groups (id, name) VALUES (1, 'Herbivore')");
  await dbClient.query("INSERT OR IGNORE INTO animal_food_groups (id, name) VALUES (2, 'Carnivore')");
  await dbClient.query("INSERT OR IGNORE INTO animal_stores (id, name) VALUES (1, 'Animal Store')");
  await dbClient.query("INSERT OR IGNORE INTO potion_stores (id, name) VALUES (1, 'Potion Store')");
  await dbClient.query("INSERT OR IGNORE INTO house_item_types (id, name) VALUES (1, 'Furniture')");
  await dbClient.query("INSERT OR IGNORE INTO house_item_types (id, name) VALUES (2, 'Decoration')");
  await dbClient.query("INSERT OR IGNORE INTO house_types (id, seniority, premium, price, size_change_price) VALUES (1, 0, 0, 500, 100)");
  await dbClient.query("INSERT OR IGNORE INTO recycle_bins (id, name, room_id, type, capacity) VALUES (1, 'Central Bin', 101, 1, 20)");
  await dbClient.query("INSERT OR IGNORE INTO credits_store_products (id, name, price, credits, discount, premium, available, quantity_left) VALUES (1, 'Starter Pack', 10, 100, 0, 0, 1, 999)");
}

class SQLiteClient {
  constructor() {
    this.db = null;
    this.SQL = null;
  }

  async connect() {
    this.SQL = await initSqlJs();
    let buffer = null;
    try {
      buffer = fs.readFileSync(DB_PATH);
    } catch (_) {}

    if (buffer) {
      this.db = new this.SQL.Database(buffer);
    } else {
      this.db = new this.SQL.Database();
    }

    // Auto-initialize schema if needed
    for (const stmt of AUTO_SCHEMA.split(";")) {
      const s = stmt.trim();
      if (!s) continue;
      try {
        this.db.run(s);
      } catch (e) {
        // Ignore "already exists" errors
      }
    }
    this._persist();
  }

  async end() {
    if (this.db) {
      this._persist();
      this.db.close();
      this.db = null;
    }
  }

  async query(sql, params = []) {
    if (!this.db) throw new Error("Database not connected");

    // Normalize PostgreSQL $N placeholders to SQLite ? placeholders
    let normalizedSql = sql;
    let paramIndex = 1;
    while (normalizedSql.includes(`$${paramIndex}`)) {
      normalizedSql = normalizedSql.replace(`$${paramIndex}`, "?");
      paramIndex++;
    }

    // Replace NOW() with CURRENT_TIMESTAMP
    normalizedSql = normalizedSql.replace(/\bNOW\(\)\b/gi, "CURRENT_TIMESTAMP");

    // Replace ILIKE with LIKE (case-insensitive in SQLite by default with PRAGMA)
    normalizedSql = normalizedSql.replace(/\bILIKE\b/gi, "LIKE");

    // Remove RETURNING clause for INSERT/UPDATE (SQLite in sql.js may not support it fully)
    const hasReturning = /\bRETURNING\b/i.test(normalizedSql);
    let cleanSql = normalizedSql;
    let returningCols = null;
    if (hasReturning) {
      const match = normalizedSql.match(/RETURNING\s+(.+)$/i);
      if (match) returningCols = match[1].trim();
      cleanSql = normalizedSql.replace(/\s*RETURNING\s+.+$/i, "");
    }

    const isSelect = /^\s*SELECT\b/i.test(cleanSql);
    const isInsert = /^\s*INSERT\b/i.test(cleanSql);
    const isUpdate = /^\s*UPDATE\b/i.test(cleanSql);
    const isDelete = /^\s*DELETE\b/i.test(cleanSql);
    const isBegin = /^\s*BEGIN\b/i.test(cleanSql);
    const isCommit = /^\s*COMMIT\b/i.test(cleanSql);
    const isRollback = /^\s*ROLLBACK\b/i.test(cleanSql);
    const isCreate = /^\s*CREATE\b/i.test(cleanSql);
    const isPragma = /^\s*PRAGMA\b/i.test(cleanSql);

    let rows = [];
    let columns = [];

    try {
      if (isSelect || isPragma) {
        const stmt = this.db.prepare(cleanSql);
        if (params && params.length > 0) {
          stmt.bind(params);
        }
        while (stmt.step()) {
          rows.push(stmt.getAsObject());
        }
        stmt.free();
        columns = rows.length > 0 ? Object.keys(rows[0]) : [];
      } else if (isBegin || isCommit || isRollback || isCreate) {
        this.db.run(cleanSql);
      } else {
        // INSERT, UPDATE, DELETE
        this.db.run(cleanSql, params);
        if (isInsert) {
          const idStmt = this.db.prepare("SELECT last_insert_rowid() as id");
          idStmt.step();
          const idRow = idStmt.getAsObject();
          rows = [idRow];
          columns = ["id"];
          idStmt.free();
        }
      }
    } catch (err) {
      console.error("[SQLite ERROR]", cleanSql, params, err.message);
      throw err;
    }

    // Auto-persist after writes
    if (isInsert || isUpdate || isDelete || isCommit || isCreate) {
      this._persist();
    }

    return {
      rows,
      rowCount: rows.length,
      columns,
    };
  }

  _persist() {
    if (this.db && this.SQL) {
      try {
        const data = this.db.export();
        fs.writeFileSync(DB_PATH, Buffer.from(data));
      } catch (e) {
        console.error("[SQLite] Failed to persist:", e.message);
      }
    }
  }
}

module.exports = { SQLiteClient, DB_PATH, seedDefaults };
