const mongoose = require('mongoose');

const gameSchema = new mongoose.Schema({
  roomType: { type: String, enum: ['1v1', '5players', '8players'], required: true },
  entryFee: { type: Number, required: true, enum: [5, 10, 15, 20, 25, 30] },
  status: { type: String, enum: ['waiting', 'playing', 'finished', 'cancelled'], default: 'waiting' },
  players: [{
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    username: String,
    score: { type: Number, default: 0 },
    foundDifferences: [{ type: Number }],
    timeTaken: Number,
    isReady: { type: Boolean, default: false },
    joinedAt: { type: Date, default: Date.now }
  }],
  maxPlayers: { type: Number, required: true },
  imagePair: {
    original: String,
    modified: String,
    differences: [{ id: Number, x: Number, y: Number, radius: { type: Number, default: 25 } }]
  },
  gameDuration: { type: Number, default: 90 },
  startTime: Date,
  endTime: Date,
  winners: [{ user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, position: Number, prize: Number }],
  platformFee: { type: Number, default: 0 },
  totalPool: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now }
});

gameSchema.pre('save', function(next) {
  if (this.isModified('players')) {
    this.totalPool = this.players.length * this.entryFee;
    if (this.roomType === '1v1') this.platformFee = this.totalPool * 0.2;
    else if (this.roomType === '5players') this.platformFee = this.totalPool * 0.2;
    else if (this.roomType === '8players') this.platformFee = this.totalPool * 0.1875;
  }
  next();
});

module.exports = mongoose.model('Game', gameSchema);
