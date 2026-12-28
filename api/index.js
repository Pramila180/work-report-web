const express = require('express');
const bcrypt  = require('bcryptjs');
const cors    = require('cors');

const { run, get, all, initializeDatabase } = require('./db');
const { signToken, authenticate, requireAdmin } = require('./middleware/auth');
const { exportToPDF, exportToWord, exportToExcel } = require('./utils/exportHelpers');

const app = express();

app.use(cors({ origin: '*', credentials: true }));
app.use(express.json());

// Initialise DB once per cold start
let dbReady = false;
app.use(async (_req, _res, next) => {
  if (!dbReady) {
    try { await initializeDatabase(); dbReady = true; }
    catch (e) { console.error('DB init error:', e); }
  }
  next();
});

const DAILY_REPORT_LIMIT = 2;

function deriveStatus(mode) { return mode === 'WFH' ? 'WFH' : 'Present'; }

function calcMins(login, logout) {
  if (!login || !logout) return 0;
  const lm = login.split(':').map(Number).reduce((h, m) => h * 60 + m);
  const om = logout.split(':').map(Number).reduce((h, m) => h * 60 + m);
  return Math.max(0, om - lm);
}

// ── now() helper (PostgreSQL) ─────────────────────────────────────────────────
const NOW_FN = "to_char(NOW(),'YYYY-MM-DD\"T\"HH24:MI:SS')";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// AUTH
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password)
    return res.status(400).json({ error: 'Email and password required' });
  try {
    const user = await get(
      'SELECT * FROM users WHERE email = ? AND is_active = 1',
      [email.toLowerCase().trim()]
    );
    if (!user) return res.status(401).json({ error: 'Invalid credentials' });
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) return res.status(401).json({ error: 'Invalid credentials' });
    const token = signToken({
      id: user.id, name: user.name, email: user.email,
      role: user.role, department: user.department,
    });
    res.json({
      token,
      user: { id: user.id, name: user.name, email: user.email,
              role: user.role, department: user.department },
    });
  } catch (err) {
    console.error('login error', err);
    res.status(500).json({ error: 'Server error' });
  }
});

app.get('/api/auth/me', authenticate, async (req, res) => {
  const user = await get(
    'SELECT id,name,email,role,department,is_active FROM users WHERE id = ?',
    [req.user.id]
  );
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json({ user });
});

app.post('/api/auth/change-password', authenticate, async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword)
    return res.status(400).json({ error: 'Both passwords required' });
  if (newPassword.length < 6)
    return res.status(400).json({ error: 'Min 6 characters' });
  const user = await get('SELECT * FROM users WHERE id = ?', [req.user.id]);
  if (!await bcrypt.compare(currentPassword, user.password_hash))
    return res.status(401).json({ error: 'Current password incorrect' });
  const hash = await bcrypt.hash(newPassword, 10);
  await run(`UPDATE users SET password_hash=?, updated_at=${NOW_FN} WHERE id=?`,
    [hash, req.user.id]);
  res.json({ message: 'Password updated' });
});

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// REPORTS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

app.get('/api/reports/today', authenticate, async (req, res) => {
  const today = new Date().toISOString().split('T')[0];
  const reports = await all(
    'SELECT * FROM reports WHERE user_id=? AND report_date=? ORDER BY created_at ASC',
    [req.user.id, today]
  );
  res.json({
    reports: reports.map(r => ({ ...r, work_bullets: JSON.parse(r.work_bullets || '[]') })),
    today, limit: DAILY_REPORT_LIMIT,
  });
});

app.get('/api/reports/all-team', authenticate, async (req, res) => {
  const { from, to } = req.query;
  let q = `SELECT r.*, u.name AS user_name, u.department
           FROM reports r JOIN users u ON r.user_id=u.id
           WHERE u.role='user' AND u.is_active=1`;
  const p = [];
  if (from) { q += ' AND r.report_date>=?'; p.push(from); }
  if (to)   { q += ' AND r.report_date<=?'; p.push(to); }
  q += ' ORDER BY r.report_date DESC, r.created_at ASC';
  const reports = await all(q, p);
  res.json({ reports: reports.map(r => ({ ...r, work_bullets: JSON.parse(r.work_bullets || '[]') })) });
});

app.get('/api/reports/my', authenticate, async (req, res) => {
  const { from, to, search } = req.query;
  let q = 'SELECT * FROM reports WHERE user_id=?';
  const p = [req.user.id];
  if (from) { q += ' AND report_date>=?'; p.push(from); }
  if (to)   { q += ' AND report_date<=?'; p.push(to); }
  if (search) { q += ' AND (work_bullets ILIKE ? OR status ILIKE ?)'; p.push(`%${search}%`, `%${search}%`); }
  q += ' ORDER BY report_date ASC, created_at ASC';
  const reports = await all(q, p);
  res.json({ reports: reports.map(r => ({ ...r, work_bullets: JSON.parse(r.work_bullets || '[]') })) });
});

app.get('/api/reports/my/export', authenticate, async (req, res) => {
  const { format, from, to } = req.query;
  let q = `SELECT r.*, u.name AS user_name FROM reports r
           JOIN users u ON r.user_id=u.id WHERE r.user_id=?`;
  const p = [req.user.id];
  if (from) { q += ' AND r.report_date>=?'; p.push(from); }
  if (to)   { q += ' AND r.report_date<=?'; p.push(to); }
  q += ' ORDER BY r.report_date ASC, r.created_at ASC';
  const reports = await all(q, p);
  const title = `My_Reports_${from||'all'}_to_${to||'today'}`;
  try {
    if (format === 'pdf')   return await exportToPDF(reports, title, res);
    if (format === 'word')  return await exportToWord(reports, title, res);
    if (format === 'excel') return await exportToExcel(reports, title, res);
    res.status(400).json({ error: 'Invalid format' });
  } catch (err) { res.status(500).json({ error: 'Export failed: ' + err.message }); }
});

app.post('/api/reports', authenticate, async (req, res) => {
  const { report_date, login_time, logout_time, work_bullets, work_mode } = req.body;
  const today = new Date().toISOString().split('T')[0];
  if (report_date > today)
    return res.status(400).json({ error: 'Cannot submit a report for a future date' });

  const countRow = await get(
    'SELECT COUNT(*) AS cnt FROM reports WHERE user_id=? AND report_date=?',
    [req.user.id, report_date]
  );
  if (countRow && Number(countRow.cnt) >= DAILY_REPORT_LIMIT)
    return res.status(400).json({ error: `Daily limit of ${DAILY_REPORT_LIMIT} reports reached.` });

  const mode    = work_mode || 'Office';
  const status  = deriveStatus(mode);
  const mins    = calcMins(login_time, logout_time);
  const bullets = JSON.stringify(Array.isArray(work_bullets) ? work_bullets : []);

  try {
    const result = await run(
      `INSERT INTO reports
       (user_id,report_date,login_time,logout_time,work_bullets,work_mode,status,
        minutes_late,extra_minutes,total_minutes,permission_requested,permission_reason,permission_status)
       VALUES (?,?,?,?,?,?,?,0,0,?,0,'','Pending')`,
      [req.user.id, report_date, login_time||null, logout_time||null,
       bullets, mode, status, mins]
    );
    const saved = await get('SELECT * FROM reports WHERE id=?', [result.lastID]);
    if (saved) saved.work_bullets = JSON.parse(saved.work_bullets || '[]');
    res.json({ report: saved });
  } catch (err) {
    console.error('report save error', err);
    res.status(500).json({ error: 'Failed to save report' });
  }
});

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// ADMIN
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

app.get('/api/admin/users', authenticate, requireAdmin, async (_req, res) => {
  const users = await all(
    'SELECT id,name,email,role,department,is_active,warning_count,created_at FROM users ORDER BY role,name'
  );
  res.json({ users });
});

app.post('/api/admin/users', authenticate, requireAdmin, async (req, res) => {
  const { name, email, password, role, department } = req.body;
  if (!name || !email || !password)
    return res.status(400).json({ error: 'Name, email and password required' });
  const existing = await get('SELECT id FROM users WHERE email=?', [email.toLowerCase().trim()]);
  if (existing) return res.status(409).json({ error: 'Email already in use' });
  const hash = await bcrypt.hash(password, 10);
  const result = await run(
    'INSERT INTO users (name,email,password_hash,role,department) VALUES (?,?,?,?,?)',
    [name.trim(), email.toLowerCase().trim(), hash, role||'user', department||'']
  );
  res.status(201).json({ user: { id: result.lastID, name, email, role: role||'user', department } });
});

app.put('/api/admin/users/:id', authenticate, requireAdmin, async (req, res) => {
  const { name, email, role, department, is_active, password } = req.body;
  const user = await get('SELECT * FROM users WHERE id=?', [req.params.id]);
  if (!user) return res.status(404).json({ error: 'User not found' });
  if (password && password.length >= 6) {
    const hash = await bcrypt.hash(password, 10);
    await run('UPDATE users SET password_hash=? WHERE id=?', [hash, req.params.id]);
  }
  await run(
    `UPDATE users SET name=?,email=?,role=?,department=?,is_active=?,updated_at=${NOW_FN} WHERE id=?`,
    [name||user.name, email||user.email, role||user.role, department??user.department,
     is_active !== undefined ? (is_active ? 1 : 0) : user.is_active, req.params.id]
  );
  res.json({ message: 'User updated' });
});

app.delete('/api/admin/users/:id', authenticate, requireAdmin, async (req, res) => {
  if (Number(req.params.id) === req.user.id)
    return res.status(400).json({ error: 'Cannot delete your own account' });
  await run('DELETE FROM users WHERE id=?', [req.params.id]);
  res.json({ message: 'User deleted' });
});

app.get('/api/admin/reports', authenticate, requireAdmin, async (req, res) => {
  const { user_id, from, to, status, search } = req.query;
  let q = `SELECT r.*, u.name AS user_name, u.department
           FROM reports r JOIN users u ON r.user_id=u.id WHERE 1=1`;
  const p = [];
  if (user_id) { q += ' AND r.user_id=?';    p.push(user_id); }
  if (from)    { q += ' AND r.report_date>=?'; p.push(from); }
  if (to)      { q += ' AND r.report_date<=?'; p.push(to); }
  if (status)  { q += ' AND r.status=?';       p.push(status); }
  if (search)  { q += ' AND (u.name ILIKE ? OR r.work_bullets ILIKE ?)'; p.push(`%${search}%`, `%${search}%`); }
  q += ' ORDER BY r.report_date DESC, r.created_at DESC';
  const reports = await all(q, p);
  res.json({ reports: reports.map(r => ({ ...r, work_bullets: JSON.parse(r.work_bullets || '[]') })) });
});

app.get('/api/admin/dashboard', authenticate, requireAdmin, async (_req, res) => {
  const today = new Date().toISOString().split('T')[0];
  const totalUsersRow = await get("SELECT COUNT(*) AS cnt FROM users WHERE role='user' AND is_active=1");
  const totalUsers = Number(totalUsersRow?.cnt || 0);

  const todayReports = await all(
    `SELECT r.*, u.name AS user_name, u.department
     FROM reports r JOIN users u ON r.user_id=u.id WHERE r.report_date=? ORDER BY r.created_at DESC`,
    [today]
  );
  const presentCount = todayReports.filter(r => r.status === 'Present').length;
  const wfhCount     = todayReports.filter(r => r.status === 'WFH').length;
  const absentCount  = Math.max(0, totalUsers - new Set(todayReports.map(r => r.user_id)).size);

  const allUsers = await all(
    "SELECT id,name,department FROM users WHERE role='user' AND is_active=1 ORDER BY name"
  );
  const userStatuses = allUsers.map(u => {
    const report = todayReports.find(r => r.user_id === u.id);
    return { id: u.id, name: u.name, department: u.department,
             status: report ? report.status : 'Absent',
             login_time: report?.login_time || null,
             logout_time: report?.logout_time || null };
  });

  const trend = await all(
    `SELECT report_date, status, COUNT(*) AS count FROM reports
     WHERE report_date >= (NOW() - INTERVAL '6 days')::date::text
     GROUP BY report_date, status ORDER BY report_date`
  );

  const recentReports = await all(
    `SELECT r.*, u.name AS user_name FROM reports r
     JOIN users u ON r.user_id=u.id ORDER BY r.created_at DESC LIMIT 10`
  );

  res.json({
    counts: { Present: presentCount, WFH: wfhCount, Absent: absentCount },
    totalUsers, userStatuses, trend,
    recentReports: recentReports.map(r => ({ ...r, work_bullets: JSON.parse(r.work_bullets || '[]') })),
  });
});

app.get('/api/admin/export', authenticate, requireAdmin, async (req, res) => {
  const { format, user_id, from, to, status } = req.query;
  let q = `SELECT r.*, u.name AS user_name, u.department
           FROM reports r JOIN users u ON r.user_id=u.id WHERE 1=1`;
  const p = [];
  if (user_id) { q += ' AND r.user_id=?'; p.push(user_id); }
  if (from)    { q += ' AND r.report_date>=?'; p.push(from); }
  if (to)      { q += ' AND r.report_date<=?'; p.push(to); }
  if (status)  { q += ' AND r.status=?'; p.push(status); }
  q += ' ORDER BY r.report_date DESC, u.name';
  const reports = await all(q, p);
  const title = `Team_Reports_${from||'all'}_to_${to||'today'}`;
  try {
    if (format === 'pdf')   return await exportToPDF(reports, title, res);
    if (format === 'word')  return await exportToWord(reports, title, res);
    if (format === 'excel') return await exportToExcel(reports, title, res);
    res.status(400).json({ error: 'Invalid format' });
  } catch (err) { res.status(500).json({ error: 'Export failed' }); }
});

app.get('/api/holidays', authenticate, async (_req, res) => {
  const holidays   = await all('SELECT * FROM holidays ORDER BY date');
  const weeklyOffs = await all('SELECT * FROM weekly_offs ORDER BY day_of_week');
  const settings   = await get('SELECT office_start,office_end,grace_minutes FROM work_settings LIMIT 1');
  res.json({ holidays, weeklyOffs, settings });
});

app.get('/api/health', (_req, res) => res.json({ status: 'ok', ts: new Date().toISOString() }));

app.use((_req, res) => res.status(404).json({ error: 'Route not found' }));

module.exports = app;
