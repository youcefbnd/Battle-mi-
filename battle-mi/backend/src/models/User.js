const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true, trim: true, minlength: 3, maxlength: 30 },
  email: { type: String, required: true, unique: true, lowercase: true },
  password: { type: String, required: true, minlength: 6 },
  walletAddress: { type: String, unique: true, sparse: true },
  balance: { type: Number, default: 0, min: 0 },
  totalWins: { type: Number, default: 0 },
  totalGames: { type: Number, default: 0 },
  totalEarnings: { type: Number, default: 0 },
  rank: { type: String, enum: ['Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond', 'Legend'], default: 'Bronze' },
  avatar: { type: String, default: 'default-avatar.png' },
  isAdmin: { type: Boolean, default: false },
  isActive: { type: Boolean, default: true },
  lastLogin: { type: Date },
  createdAt: { type: Date, default: Date.now }
});

userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

userSchema.methods.comparePassword = async function(candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.password);
};

module.exports = mongoose.model('User', userSchema);
