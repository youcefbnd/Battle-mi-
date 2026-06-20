const Game = require('../models/Game');
const User = require('../models/User');
const Transaction = require('../models/Transaction');

const games = new Map();

function initializeSocketHandlers(io) {
  io.on('connection', (socket) => {
    console.log('Player connected:', socket.id);

    socket.on('join-room', async ({ gameId, userId }) => {
      socket.join(gameId);
      const game = await Game.findById(gameId);
      if (!game) return;
      socket.to(gameId).emit('player-joined', { userId, playersCount: game.players.length });
      if (game.players.length === game.maxPlayers) startGame(io, gameId);
    });

    socket.on('player-ready', async ({ gameId, userId }) => {
      const game = await Game.findById(gameId);
      const player = game.players.find(p => p.user.toString() === userId);
      if (player) { player.isReady = true; await game.save(); }
      const allReady = game.players.every(p => p.isReady);
      io.to(gameId).emit('ready-update', { userId, allReady, players: game.players });
      if (allReady && game.players.length >= 2) startGame(io, gameId);
    });

    socket.on('spot-difference', async ({ gameId, userId, differenceId, x, y }) => {
      const gameState = games.get(gameId);
      if (!gameState || gameState.status !== 'playing') return;
      if (gameState.foundDifferences.has(differenceId)) return;
      const diff = gameState.differences.find(d => d.id === differenceId);
      if (!diff) return;
      const distance = Math.sqrt(Math.pow(x - diff.x, 2) + Math.pow(y - diff.y, 2));
      if (distance > diff.radius + 15) return;
      gameState.foundDifferences.add(differenceId);
      const player = gameState.scores.get(userId);
      player.score += 1; player.foundDifferences.push(differenceId);
      io.to(gameId).emit('difference-found', { userId, differenceId, x: diff.x, y: diff.y, scores: Array.from(gameState.scores.entries()).map(([uid, data]) => ({ userId: uid, score: data.score })) });
      if (gameState.foundDifferences.size === gameState.totalDifferences) endGame(io, gameId);
    });

    socket.on('disconnect', () => { console.log('Player disconnected:', socket.id); });
  });
}

async function startGame(io, gameId) {
  const game = await Game.findById(gameId);
  game.status = 'playing'; game.startTime = new Date(); await game.save();
  games.set(gameId, { status: 'playing', startTime: Date.now(), endTime: Date.now() + 90000, differences: new Set(game.imagePair.differences.map(d => d.id)), foundDifferences: new Set(), totalDifferences: game.imagePair.differences.length, scores: new Map(game.players.map(p => [p.user.toString(), { score: 0, foundDifferences: [], username: p.username }])) });
  io.to(gameId).emit('game-start', { imagePair: game.imagePair, duration: 90000, players: game.players });
  setTimeout(() => endGame(io, gameId), 90000);
}

async function endGame(io, gameId) {
  const gameState = games.get(gameId);
  if (!gameState || gameState.status === 'finished') return;
  gameState.status = 'finished';
  const game = await Game.findById(gameId);
  game.status = 'finished'; game.endTime = new Date();
  const scores = Array.from(gameState.scores.entries()).map(([userId, data]) => ({ userId, username: data.username, score: data.score })).sort((a, b) => b.score - a.score);
  const prizePool = game.totalPool - game.platformFee;
  let winners = [];

  if (game.roomType === '1v1') {
    if (scores[0]) { winners.push({ user: scores[0].userId, position: 1, prize: prizePool }); await User.findByIdAndUpdate(scores[0].userId, { $inc: { balance: prizePool, totalWins: 1, totalEarnings: prizePool } }); }
  } else if (game.roomType === '5players') {
    const prizes = [prizePool * 0.75, prizePool * 0.25];
    for (let i = 0; i < Math.min(2, scores.length); i++) { winners.push({ user: scores[i].userId, position: i + 1, prize: prizes[i] }); await User.findByIdAndUpdate(scores[i].userId, { $inc: { balance: prizes[i], totalWins: i === 0 ? 1 : 0, totalEarnings: prizes[i] } }); }
  } else if (game.roomType === '8players') {
    const prizes = [prizePool * 0.625, prizePool * 0.125, prizePool * 0.0625];
    for (let i = 0; i < Math.min(3, scores.length); i++) { winners.push({ user: scores[i].userId, position: i + 1, prize: prizes[i] }); await User.findByIdAndUpdate(scores[i].userId, { $inc: { balance: prizes[i], totalWins: i === 0 ? 1 : 0, totalEarnings: prizes[i] } }); }
  }

  for (const player of game.players) await User.findByIdAndUpdate(player.user, { $inc: { totalGames: 1 } });
  game.winners = winners; await game.save();
  for (const winner of winners) await Transaction.create({ user: winner.user, type: 'prize', amount: winner.prize, game: gameId, status: 'completed', description: `Prize for ${winner.position} place in ${game.roomType}` });
  await Transaction.create({ user: game.players[0].user, type: 'platform_fee', amount: game.platformFee, game: gameId, status: 'completed', description: `Platform fee from ${game.roomType} game` });
  io.to(gameId).emit('game-end', { winners, scores, prizePool });
  games.delete(gameId);
}

module.exports = { initializeSocketHandlers };
