const jwt = require('jsonwebtoken');
const { get } = require('../db');

const JWT_SECRET = process.env.JWT_SECRET || 'work-report-portal-secret-2026';

function signToken(payload) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '8h' });
}

async function authenticate(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer '))
    return res.status(401).json({ error: 'No token provided' });
  try {
    const decoded = jwt.verify(header.slice(7), JWT_SECRET);
    const dbUser  = await get(
      'SELECT id,name,email,role,department,is_active FROM users WHERE id=?',
      [decoded.id]
    );
    if (!dbUser)         return res.status(401).json({ error: 'Account not found' });
    if (!dbUser.is_active)
      return res.status(403).json({
        error: 'Your account has been deactivated. Please contact your administrator.',
      });
    req.user = { ...decoded, ...dbUser };
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin')
    return res.status(403).json({ error: 'Admin access required' });
  next();
}

module.exports = { signToken, authenticate, requireAdmin };
