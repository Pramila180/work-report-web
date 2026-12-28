const { Pool } = require('pg');

// Supabase / any PostgreSQL — set DATABASE_URL in Vercel env vars
// Format: postgresql://postgres:[PASSWORD]@db.[PROJECT].supabase.co:5432/postgres
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
  max: 5,
  idleTimeoutMillis: 30000,
});

// ── Helpers matching the SQLite API used throughout the app ───────────────────

// Convert SQLite-style ? placeholders to PostgreSQL $1, $2, …
function pgSql(sql) {
  let i = 0;
  return sql.replace(/\?/g, () => `$${++i}`);
}

// Run INSERT / UPDATE / DELETE — returns { lastID, changes }
async function run(sql, params = []) {
  // If sql has RETURNING id, capture the id
  const hasReturning = /RETURNING\s+id/i.test(sql);
  const q = hasReturning ? pgSql(sql) : pgSql(sql) + ' RETURNING id';
  const result = await pool.query(q, params);
  const lastID = result.rows[0]?.id ?? null;
  return { lastID, changes: result.rowCount };
}

// Return first row or undefined
async function get(sql, params = []) {
  const result = await pool.query(pgSql(sql), params);
  return result.rows[0] ?? undefined;
}

// Return all rows
async function all(sql, params = []) {
  const result = await pool.query(pgSql(sql), params);
  return result.rows;
}

// ── Schema initialisation ─────────────────────────────────────────────────────

async function initializeDatabase() {
  const client = await pool.connect();
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS users (
        id          SERIAL PRIMARY KEY,
        name        TEXT    NOT NULL,
        email       TEXT    UNIQUE NOT NULL,
        password_hash TEXT  NOT NULL,
        role        TEXT    NOT NULL DEFAULT 'user' CHECK(role IN ('user','admin')),
        department  TEXT    DEFAULT '',
        is_active   INTEGER NOT NULL DEFAULT 1,
        warning_count INTEGER NOT NULL DEFAULT 0,
        created_at  TEXT    NOT NULL DEFAULT to_char(NOW(),'YYYY-MM-DD"T"HH24:MI:SS'),
        updated_at  TEXT    NOT NULL DEFAULT to_char(NOW(),'YYYY-MM-DD"T"HH24:MI:SS')
      )
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS work_settings (
        id            SERIAL PRIMARY KEY,
        office_start  TEXT NOT NULL DEFAULT '09:30',
        office_end    TEXT NOT NULL DEFAULT '18:30',
        grace_minutes INTEGER NOT NULL DEFAULT 10,
        updated_at    TEXT NOT NULL DEFAULT to_char(NOW(),'YYYY-MM-DD"T"HH24:MI:SS')
      )
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS holidays (
        id         SERIAL PRIMARY KEY,
        date       TEXT   NOT NULL UNIQUE,
        name       TEXT   NOT NULL,
        created_at TEXT   NOT NULL DEFAULT to_char(NOW(),'YYYY-MM-DD"T"HH24:MI:SS')
      )
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS weekly_offs (
        id           SERIAL PRIMARY KEY,
        day_of_week  INTEGER NOT NULL UNIQUE CHECK(day_of_week BETWEEN 0 AND 6)
      )
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS reports (
        id                   SERIAL PRIMARY KEY,
        user_id              INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        report_date          TEXT    NOT NULL,
        login_time           TEXT,
        logout_time          TEXT,
        work_bullets         TEXT    NOT NULL DEFAULT '[]',
        work_mode            TEXT    NOT NULL DEFAULT 'Office' CHECK(work_mode IN ('Office','WFH')),
        status               TEXT    NOT NULL DEFAULT 'Present',
        minutes_late         INTEGER DEFAULT 0,
        extra_minutes        INTEGER DEFAULT 0,
        total_minutes        INTEGER DEFAULT 0,
        permission_requested INTEGER NOT NULL DEFAULT 0,
        permission_reason    TEXT    DEFAULT '',
        permission_status    TEXT    DEFAULT 'Pending',
        created_at           TEXT    NOT NULL DEFAULT to_char(NOW(),'YYYY-MM-DD"T"HH24:MI:SS'),
        updated_at           TEXT    NOT NULL DEFAULT to_char(NOW(),'YYYY-MM-DD"T"HH24:MI:SS')
      )
    `);

    // Default work settings row
    const s = await client.query('SELECT id FROM work_settings LIMIT 1');
    if (s.rows.length === 0) {
      await client.query(
        "INSERT INTO work_settings (office_start,office_end,grace_minutes) VALUES ('09:30','18:30',10)"
      );
    }

    // Default weekly offs (Sun=0, Sat=6)
    const o = await client.query('SELECT COUNT(*) AS cnt FROM weekly_offs');
    if (Number(o.rows[0].cnt) === 0) {
      await client.query('INSERT INTO weekly_offs (day_of_week) VALUES (0) ON CONFLICT DO NOTHING');
      await client.query('INSERT INTO weekly_offs (day_of_week) VALUES (6) ON CONFLICT DO NOTHING');
    }

    console.log('Database ready');
  } finally {
    client.release();
  }
}

module.exports = { run, get, all, initializeDatabase, pool };
