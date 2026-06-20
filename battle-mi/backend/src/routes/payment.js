const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const User = require('../models/User');
const Transaction = require('../models/Transaction');
const { auth } = require('../middleware/auth');

router.post('/deposit', auth, async (req, res) => {
  try {
    const { amount, currency = 'USDT' } = req.body;
    const depositAddress = crypto.randomBytes(20).toString('hex');
    const transaction = new Transaction({ user: req.user.userId, type: 'deposit', amount: parseFloat(amount), currency, walletAddress: depositAddress, status: 'pending', description: `Deposit ${amount} ${currency}` });
    await transaction.save();
    res.json({ transactionId: transaction._id, depositAddress, amount, currency, qrCode: `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${depositAddress}`, expiresAt: new Date(Date.now() + 30 * 60 * 1000) });
  } catch (error) { res.status(500).json({ message: 'Server error' }); }
});

router.post('/verify-deposit', auth, async (req, res) => {
  try {
    const { transactionId, txHash } = req.body;
    const transaction = await Transaction.findById(transactionId);
    if (!transaction || transaction.user.toString() !== req.user.userId) return res.status(404).json({ message: 'Transaction not found' });
    transaction.status = 'completed'; transaction.txHash = txHash; transaction.completedAt = new Date(); await transaction.save();
    await User.findByIdAndUpdate(req.user.userId, { $inc: { balance: transaction.amount } });
    res.json({ message: 'Deposit verified', transaction });
  } catch (error) { res.status(500).json({ message: 'Server error' }); }
});

router.post('/withdraw', auth, async (req, res) => {
  try {
    const { amount, walletAddress, currency = 'USDT' } = req.body;
    const user = await User.findById(req.user.userId);
    if (user.balance < amount) return res.status(400).json({ message: 'Insufficient balance' });
    if (amount < 10) return res.status(400).json({ message: 'Minimum withdrawal is $10' });
    const transaction = new Transaction({ user: req.user.userId, type: 'withdrawal', amount: parseFloat(amount), currency, walletAddress, status: 'pending', description: `Withdrawal ${amount} ${currency} to ${walletAddress}` });
    await transaction.save();
    user.balance -= amount; await user.save();
    res.json({ transactionId: transaction._id, message: 'Withdrawal request submitted', status: 'pending' });
  } catch (error) { res.status(500).json({ message: 'Server error' }); }
});

router.get('/history', auth, async (req, res) => {
  try { const transactions = await Transaction.find({ user: req.user.userId }).sort({ createdAt: -1 }).limit(50); res.json(transactions); }
  catch (error) { res.status(500).json({ message: 'Server error' }); }
});

router.get('/balance', auth, async (req, res) => {
  try { const user = await User.findById(req.user.userId).select('balance'); res.json({ balance: user.balance }); }
  catch (error) { res.status(500).json({ message: 'Server error' }); }
});

module.exports = router;
