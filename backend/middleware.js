const jwt = require('jsonwebtoken'); const { User } = require('./models');
const SECRET = () => process.env.JWT_SECRET || 'dev_secret';
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const fail = (status, message) => Object.assign(new Error(message), { status });
const load = async req => {
  const h = req.headers.authorization || '';
  if (!h.startsWith('Bearer ')) return null;
  try { const { id } = jwt.verify(h.slice(7), SECRET()); return await User.findById(id).select('-password'); } catch { return null; }
};
const auth = wrap(async (req, res, next) => { req.user = await load(req); if (!req.user) throw fail(401, 'Please log in'); next(); });
const optionalAuth = wrap(async (req, res, next) => { req.user = await load(req); next(); });
const admin = (req, res, next) => req.user?.role === 'admin' ? next() : next(fail(403, 'Admin only'));
const sign = u => jwt.sign({ id: u._id }, SECRET(), { expiresIn: '7d' });
module.exports = { wrap, fail, auth, optionalAuth, admin, sign };
