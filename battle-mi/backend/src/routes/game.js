const express = require('express');
const router = express.Router();
const Game = require('../models/Game');
const User = require('../models/User');
const ImagePair = require('../models/ImagePair');
const { auth } = require('../middleware/auth');

router.get('/rooms', async (req, res) => {
  try { const rooms = await Game.find({ status: 'waiting' }).select('roomType entryFee maxPlayers players status createdAt').sort({ createdAt: -1 }); res.json(rooms); }
  catch (error) { res.status(500).json({ message: 'Server error' }); }
});

router.post('/create', auth, async (req, res) => {
  try {
    const { roomType, entryFee } = req.body;
    const maxPlayers = roomType === '1v1' ? 2 : roomType === '5players' ? 5 : 8;
    const user = await User.findById(req.user.userId);
    if (user.balance < entryFee) return res.status(400).json({ message: 'Insufficient balance' });
    const imagePair = await ImagePair.findOne({ isActive: true }).skip(Math.floor(Math.random() * await ImagePair.countDocuments({ isActive: true })));
    if (!imagePair) return res.status(400).json({ message: 'No images available' });
    const game = new Game({ roomType, entryFee, maxPlayers, players: [{ user: user._id, username: user.username, isReady: false }], imagePair: { original: imagePair.originalImage, modified: imagePair.modifiedImage, differences: imagePair.differences } });
    await game.save();
    user.balance -= entryFee; await user.save();
    res.status(201).json(game);
  } catch (error) { res.status(500).json({ message: 'Server error', error: error.message }); }
});

router.post('/join/:gameId', auth, async (req, res) => {
  try {
    const game = await Game.findById(req.params.gameId);
    if (!game) return res.status(404).json({ message: 'Game not found' });
    if (game.status !== 'waiting') return res.status(400).json({ message: 'Game already started' });
    if (game.players.length >= game.maxPlayers) return res.status(400).json({ message: 'Room is full' });
    if (game.players.some(p => p.user.toString() === req.user.userId)) return res.status(400).json({ message: 'Already in this game' });
    const user = await User.findById(req.user.userId);
    if (user.balance < game.entryFee) return res.status(400).json({ message: 'Insufficient balance' });
    game.players.push({ user: user._id, username: user.username, isReady: false });
    await game.save();
    user.balance -= game.entryFee; await user.save();
    res.json(game);
  } catch (error) { res.status(500).json({ message: 'Server error' }); }
});

router.get('/:gameId', auth, async (req, res) => {
  try {
    const game = await Game.findById(req.params.gameId).populate('players.user', 'username avatar rank').populate('winners.user', 'username avatar');
    if (!game) return res.status(404).json({ message: 'Game not found' });
    res.json(game);
  } catch (error) { res.status(500).json({ message: 'Server error' }); }
});

router.get('/history/my', auth, async (req, res) => {
  try {
    const games = await Game.find({ 'players.user': req.user.userId, status: 'finished' }).sort({ createdAt: -1 }).limit(20).populate('players.user', 'username avatar').populate('winners.user', 'username avatar');
    res.json(games);
  } catch (error) { res.status(500).json({ message: 'Server error' }); }
});

module.exports = router;
