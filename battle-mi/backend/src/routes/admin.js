const express = require('express');
const router = express.Router();
const multer = require('multer');
const sharp = require('sharp');
const path = require('path');
const fs = require('fs');
const Game = require('../models/Game');
const User = require('../models/User');
const Transaction = require('../models/Transaction');
const ImagePair = require('../models/ImagePair');
const { auth, adminOnly } = require('../middleware/auth');

const upload = multer({ dest: 'uploads/temp/' });

router.get('/dashboard', auth, adminOnly, async (req, res) => {
  try {
    const totalUsers = await User.countDocuments();
    const activeUsers = await User.countDocuments({ lastLogin: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } });
    const totalGames = await Game.countDocuments();
    const totalRevenue = await Transaction.aggregate([{ $match: { type: 'platform_fee', status: 'completed' } }, { $group: { _id: null, total: { $sum: '$amount' } } }]);
    const recentGames = await Game.find().sort({ createdAt: -1 }).limit(10).populate('players.user', 'username');
    const topPlayers = await User.find().sort({ totalEarnings: -1 }).limit(10).select('username totalEarnings totalWins rank');
    res.json({ stats: { totalUsers, activeUsers, totalGames, totalRevenue: totalRevenue[0]?.total || 0 }, recentGames, topPlayers });
  } catch (error) { res.status(500).json({ message: 'Server error' }); }
});

router.post('/images/upload', auth, adminOnly, upload.fields([{ name: 'original', maxCount: 1 }, { name: 'modified', maxCount: 1 }]), async (req, res) => {
  try {
    const { title, category, difficulty, differences } = req.body;
    if (!req.files || !req.files.original || !req.files.modified) return res.status(400).json({ message: 'Both images required' });
    const originalPath = req.files.original[0].path;
    const modifiedPath = req.files.modified[0].path;
    const timestamp = Date.now();
    const originalFilename = `original_${timestamp}.jpg`;
    const modifiedFilename = `modified_${timestamp}.jpg`;
    await sharp(originalPath).resize(1200, 800, { fit: 'inside' }).jpeg({ quality: 90 }).toFile(`uploads/${originalFilename}`);
    await sharp(modifiedPath).resize(1200, 800, { fit: 'inside' }).jpeg({ quality: 90 }).toFile(`uploads/${modifiedFilename}`);
    fs.unlinkSync(originalPath); fs.unlinkSync(modifiedPath);
    const imagePair = new ImagePair({ title, category, difficulty, originalImage: `/uploads/${originalFilename}`, modifiedImage: `/uploads/${modifiedFilename}`, differences: JSON.parse(differences) });
    await imagePair.save();
    res.status(201).json(imagePair);
  } catch (error) { res.status(500).json({ message: 'Server error', error: error.message }); }
});

router.get('/images', auth, adminOnly, async (req, res) => {
  try { const images = await ImagePair.find().sort({ createdAt: -1 }); res.json(images); }
  catch (error) { res.status(500).json({ message: 'Server error' }); }
});

router.patch('/images/:id/toggle', auth, adminOnly, async (req, res) => {
  try { const image = await ImagePair.findById(req.params.id); image.isActive = !image.isActive; await image.save(); res.json(image); }
  catch (error) { res.status(500).json({ message: 'Server error' }); }
});

router.get('/transactions', auth, adminOnly, async (req, res) => {
  try {
    const { status, type, page = 1, limit = 50 } = req.query;
    const query = {}; if (status) query.status = status; if (type) query.type = type;
    const transactions = await Transaction.find(query).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(parseInt(limit)).populate('user', 'username email');
    const total = await Transaction.countDocuments(query);
    res.json({ transactions, total, pages: Math.ceil(total / limit) });
  } catch (error) { res.status(500).json({ message: 'Server error' }); }
});

router.post('/withdrawals/:id/approve', auth, adminOnly, async (req, res) => {
  try {
    const transaction = await Transaction.findById(req.params.id);
    if (!transaction || transaction.type !== 'withdrawal') return res.status(404).json({ message: 'Withdrawal not found' });
    transaction.status = 'completed'; transaction.completedAt = new Date(); await transaction.save();
    res.json({ message: 'Withdrawal approved', transaction });
  } catch (error) { res.status(500).json({ message: 'Server error' }); }
});

router.get('/users', auth, adminOnly, async (req, res) => {
  try {
    const { search, page = 1, limit = 50 } = req.query;
    const query = {}; if (search) query.$or = [{ username: { $regex: search, $options: 'i' } }, { email: { $regex: search, $options: 'i' } }];
    const users = await User.find(query).select('-password').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(parseInt(limit));
    const total = await User.countDocuments(query);
    res.json({ users, total, pages: Math.ceil(total / limit) });
  } catch (error) { res.status(500).json({ message: 'Server error' }); }
});

router.patch('/users/:id/status', auth, adminOnly, async (req, res) => {
  try { const { isActive } = req.body; const user = await User.findByIdAndUpdate(req.params.id, { isActive }, { new: true }).select('-password'); res.json(user); }
  catch (error) { res.status(500).json({ message: 'Server error' }); }
});

module.exports = router;
