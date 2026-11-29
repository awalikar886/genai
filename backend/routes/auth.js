const router = require('express').Router(); const bcrypt = require('bcryptjs');
const { User } = require('../models'); const { wrap, fail, auth, sign } = require('../middleware');
const pub = u => ({ id: u._id, name: u.name, email: u.email, role: u.role });
router.post('/register', wrap(async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) throw fail(400, 'Name, email and password are required');
  if (password.length < 6) throw fail(400, 'Password must be at least 6 characters');
  if (await User.findOne({ email: email.toLowerCase() })) throw fail(400, 'Email already registered');
  const u = await User.create({ name, email, password: await bcrypt.hash(password, 10) });
  res.status(201).json({ token: sign(u), user: pub(u) });
}));
router.post('/login', wrap(async (req, res) => {
  const u = await User.findOne({ email: (req.body.email || '').toLowerCase() });
  if (!u || !(await bcrypt.compare(req.body.password || '', u.password))) throw fail(401, 'Invalid email or password');
  res.json({ token: sign(u), user: pub(u) });
}));
router.get('/me', auth, (req, res) => res.json(pub(req.user)));
module.exports = router;
