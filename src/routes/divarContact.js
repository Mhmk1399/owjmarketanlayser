const express = require('express');
const router = express.Router();
const {
  requestDivarOtp,
  verifyDivarOtp,
  fetchDivarContact,
} = require('../services/divarService');

// Use your app's authentication middleware (e.g. requireAuth / passport)
const { requireAuth } = require('../middlewares/auth');

// GET /divar/v1/private-contact
router.get('/', requireAuth, async (req, res) => {
  const user = req.user;

  if (!user.divarToken) {
    return res.json({ status: 'disconnected' });
  }

  if (user.divarTokenExpiresAt && new Date(user.divarTokenExpiresAt) < new Date()) {
    return res.json({ status: 'expired' });
  }

  return res.json({
    status: 'connected',
    expiresAt: user.divarTokenExpiresAt,
  });
});

// POST /divar/v1/private-contact/login
router.post('/login', requireAuth, async (req, res) => {
  const { phone } = req.body;
  if (!phone || !/^09\d{9}$/.test(phone)) {
    return res.status(400).json({ error: 'invalid-phone' });
  }

  const result = await requestDivarOtp(phone);
  if (result.error) {
    return res.status(result.status).json({ error: result.error });
  }

  return res.json({ status: 'verification-required' });
});

// POST /divar/v1/private-contact/verify
router.post('/verify', requireAuth, async (req, res) => {
  const { phone, code } = req.body;
  if (!code || !/^\d{4,8}$/.test(code)) {
    return res.status(400).json({ error: 'invalid-verification-code' });
  }

  const result = await verifyDivarOtp(phone, code);
  if (result.error) {
    return res.status(result.status).json({ error: result.error });
  }

  // Save session to user model
  req.user.divarToken = result.token;
  req.user.divarPhone = phone;
  req.user.divarTokenExpiresAt = result.expiresAt;
  await req.user.save();

  return res.json({
    status: 'connected',
    expiresAt: result.expiresAt,
  });
});

// POST /divar/v1/private-contact/contact
router.post('/contact', requireAuth, async (req, res) => {
  const { listingToken } = req.body;
  if (!req.user.divarToken) {
    return res.status(401).json({ error: 'private-contact-not-connected' });
  }

  if (!listingToken) {
    return res.status(404).json({ error: 'listing-not-found' });
  }

  const result = await fetchDivarContact(listingToken, req.user.divarToken);
  if (result.error) {
    return res.status(result.status).json({ error: result.error });
  }

  return res.json({ phone: result.phone });
});

// DELETE /divar/v1/private-contact
router.delete('/', requireAuth, async (req, res) => {
  req.user.divarToken = null;
  req.user.divarPhone = null;
  req.user.divarTokenExpiresAt = null;
  await req.user.save();

  return res.json({ status: 'disconnected' });
});

module.exports = router;