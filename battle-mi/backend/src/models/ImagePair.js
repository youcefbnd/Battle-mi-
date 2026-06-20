const mongoose = require('mongoose');

const imagePairSchema = new mongoose.Schema({
  title: { type: String, required: true },
  category: { type: String, enum: ['nature', 'city', 'animals', 'food', 'art', 'abstract', 'cartoon'], default: 'cartoon' },
  difficulty: { type: String, enum: ['easy', 'medium', 'hard', 'expert'], default: 'medium' },
  originalImage: { type: String, required: true },
  modifiedImage: { type: String, required: true },
  differences: [{ id: Number, x: Number, y: Number, radius: { type: Number, default: 25 }, description: String }],
  totalDifferences: { type: Number, default: 5 },
  timeLimit: { type: Number, default: 90 },
  isActive: { type: Boolean, default: true },
  usageCount: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('ImagePair', imagePairSchema);
