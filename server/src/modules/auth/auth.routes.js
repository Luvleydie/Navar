const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const User = require('./user.model');
const auth = require('./auth.middleware');
const { OAuth2Client } = require('google-auth-library');

function sign(u){
  const payload = { sub: u._id.toString(), email: u.email, name: u.name, role: u.role };
  const secret = process.env.JWT_SECRET || 'dev-secret';
  return jwt.sign(payload, secret, { expiresIn: '7d' });
}

router.post('/register', async (req, res, next) => {
  try {
    const { name, email, password } = req.body;
    const exists = await User.findOne({ email });
    if (exists) return res.status(409).json({ error: 'Email ya registrado' });
    const passwordHash = await bcrypt.hash(password, 10);
    const u = await User.create({ name, email, passwordHash });
    res.status(201).json({ token: sign(u), user: { id: u._id, name: u.name, email: u.email, role: u.role } });
  } catch (e) { next(e); }
});

router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const u = await User.findOne({ email });
    if (!u) return res.status(401).json({ error: 'Credenciales inválidas' });
    const ok = await bcrypt.compare(password, u.passwordHash);
    if (!ok) return res.status(401).json({ error: 'Credenciales inválidas' });
    res.json({ token: sign(u), user: { id: u._id, name: u.name, email: u.email, role: u.role, avatar: u.avatar } });
  } catch (e) { next(e); }
});

router.get('/me', auth, async (req, res, next) => {
  try {
    const u = await User.findById(req.user.sub);
    res.json({ id: u._id, name: u.name, email: u.email, role: u.role, avatar: u.avatar, updatedAt: u.updatedAt });
  } catch (e) { next(e); }
});

router.put('/me', auth, async (req, res, next) => {
  try {
    const { name, avatar } = req.body;
    const $set = {};
    if (typeof name === 'string' && name.trim() !== '') $set.name = name.trim();
    // Sólo actualizar avatar si la clave llega en el body (permite limpiar avatar enviando string vacío)
    if (Object.prototype.hasOwnProperty.call(req.body, 'avatar')) {
      $set.avatar = avatar; // puede ser '' para limpiar
    }
    if (Object.keys($set).length === 0) {
      const uCurrent = await User.findById(req.user.sub);
      return res.json({ id: uCurrent._id, name: uCurrent.name, email: uCurrent.email, role: uCurrent.role, avatar: uCurrent.avatar, updatedAt: uCurrent.updatedAt });
    }
    const u = await User.findByIdAndUpdate(req.user.sub, { $set }, { new: true });
    res.json({ id: u._id, name: u.name, email: u.email, role: u.role, avatar: u.avatar, updatedAt: u.updatedAt });
  } catch (e) { next(e); }
});

// Request password reset
router.post('/forgot', async (req, res, next) => {
  try {
    const { email } = req.body || {};
    const u = await User.findOne({ email });
    // Always respond ok to avoid user enumeration
    if (!u) return res.json({ ok: true });
    // Generate token
    const token = crypto.randomBytes(32).toString('hex');
    const hash = crypto.createHash('sha256').update(token).digest('hex');
    u.resetTokenHash = hash;
    u.resetExpires = new Date(Date.now() + 60 * 60 * 1000); // 1h
    await u.save();
    const origin = req.headers.origin || process.env.FRONTEND_URL || 'http://localhost:5173';
    const resetUrl = `${origin.replace(/\/$/, '')}/reset?token=${token}`;
    // In real deployment, you'd send an email. For now, return the URL for convenience.
    res.json({ ok: true, resetUrl });
  } catch (e) { next(e); }
});

// Apply password reset
router.post('/reset', async (req, res, next) => {
  try {
    const { token, password } = req.body || {};
    if (!token || !password) return res.status(400).json({ error: 'Missing token or password' });
    const hash = crypto.createHash('sha256').update(token).digest('hex');
    const u = await User.findOne({ resetTokenHash: hash, resetExpires: { $gt: new Date() } });
    if (!u) return res.status(400).json({ error: 'Token inválido o expirado' });
    u.passwordHash = await bcrypt.hash(password, 10);
    u.resetTokenHash = undefined;
    u.resetExpires = undefined;
    await u.save();
    res.json({ ok: true });
  } catch (e) { next(e); }
});

module.exports = router;
// Google Sign-In: exchange ID token for app JWT
router.post('/google', async (req, res, next) => {
  try {
    const { idToken } = req.body;
    if (!idToken) return res.status(400).json({ error: 'Missing idToken' });
    const clientId = process.env.GOOGLE_CLIENT_ID;
    if (!clientId) return res.status(500).json({ error: 'Server missing GOOGLE_CLIENT_ID' });
    const client = new OAuth2Client(clientId);
    const ticket = await client.verifyIdToken({ idToken, audience: clientId });
    const payload = ticket.getPayload();
    const email = payload.email;
    const name = payload.name || email;
    const picture = payload.picture;
    let user = await User.findOne({ email });
    if (!user) {
      user = await User.create({ email, name, passwordHash: await bcrypt.hash(jwt.sign({ email }, 'x'), 10), avatar: picture });
    } else if (picture && user.avatar !== picture) {
      user.avatar = picture; await user.save();
    }
    const token = sign(user);
    res.json({ token, user: { _id: user._id, name: user.name, email: user.email, role: user.role, avatar: user.avatar } });
  } catch (e) { next(e); }
});

