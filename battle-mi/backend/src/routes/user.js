const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Transaction = require('../models/Transaction');
const { auth } = require('../middleware/auth');

router.get('/profile/:username', async (req, res) => {
  try {
    const user = await User.findOne({ username: req.params.username }).select('-password -email');
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json(user);
  } catch (error) { res.status(500).json({ message: 'Server error' }); }
});

router.get('/leaderboard', async (req, res) => {
  try {
    const { period = 'all', limit = 50 } = req.query;
    let query = {};
    if (period === 'weekly') query.lastLogin = { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) };
    else if (period === 'monthly') query.lastLogin = { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) };
    const users = await User.find(query).select('username rank totalWins totalGames totalEarnings avatar').sort({ totalEarnings: -1 }).limit(parseInt(limit));
    res.json(users);
  } catch (error) { res.status(500).json({ message: 'Server error' }); }
});

router.get('/transactions', auth, async (req, res) => {
  try { const transactions = await Transaction.find({ user: req.user.userId }).sort({ createdAt: -1 }).limit(50); res.json(transactions); }
  catch (error) { res.status(500).json({ message: 'Server error' }); }
});

router.get('/stats', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.userId);
    res.json({ totalGames: user.totalGames, totalWins: user.totalWins, winRate: user.totalGames > 0 ? ((user.totalWins / user.totalGames) * 100).toFixed(1) : 0, totalEarnings: user.totalEarnings, currentBalance: user.balance, rank: user.rank });
  } catch (error) { res.status(500).json({ message: 'Server error' }); }
});

module.exports = router;
