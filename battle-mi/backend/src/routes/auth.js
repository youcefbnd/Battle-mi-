const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const { auth } = require('../middleware/auth');

router.post('/register', [
  body('username').trim().isLength({ min: 3, max: 30 }),
  body('email').isEmail().normalizeEmail(),
  body('password').isLength({ min: 6 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const { username, email, password } = req.body;
    const existingUser = await User.findOne({ $or: [{ email }, { username }] });
    if (existingUser) return res.status(400).json({ message: 'Username or email already exists' });
    const user = new User({ username, email, password });
    await user.save();
    const token = jwt.sign({ userId: user._id, username: user.username }, process.env.JWT_SECRET || 'battlemi-secret-key', { expiresIn: '7d' });
    res.status(201).json({ token, user: { id: user._id, username: user.username, email: user.email, balance: user.balance, rank: user.rank, avatar: user.avatar } });
  } catch (error) { res.status(500).json({ message: 'Server error', error: error.message }); }
});

router.post('/login', [body('email').isEmail().normalizeEmail(), body('password').exists()], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const { email, password } = req.body;
    const user = await User.findOne({ email });
    if (!user) return res.status(400).json({ message: 'Invalid credentials' });
    const isMatch = await user.comparePassword(password);
    if (!isMatch) return res.status(400).json({ message: 'Invalid credentials' });
    user.lastLogin = new Date(); await user.save();
    const token = jwt.sign({ userId: user._id, username: user.username }, process.env.JWT_SECRET || 'battlemi-secret-key', { expiresIn: '7d' });
    res.json({ token, user: { id: user._id, username: user.username, email: user.email, balance: user.balance, rank: user.rank, avatar: user.avatar, totalWins: user.totalWins, totalGames: user.totalGames } });
  } catch (error) { res.status(500).json({ message: 'Server error' }); }
});

router.get('/me', auth, async (req, res) => {
  try { const user = await User.findById(req.user.userId).select('-password'); res.json(user); }
  catch (error) { res.status(500).json({ message: 'Server error' }); }
});

router.post('/connect-wallet', auth, async (req, res) => {
  try {
    const { walletAddress } = req.body;
    const user = await User.findByIdAndUpdate(req.user.userId, { walletAddress }, { new: true }).select('-password');
    res.json(user);
  } catch (error) { res.status(500).json({ message: 'Server error' }); }
});

module.exports = router;
