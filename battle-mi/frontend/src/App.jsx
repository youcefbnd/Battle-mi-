import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { GameProvider } from './context/GameContext';
import Navbar from './components/Navbar';
import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import Lobby from './pages/Lobby';
import GamePlay from './pages/GamePlay';
import Profile from './pages/Profile';
import Wallet from './pages/Wallet';
import './styles/casino-theme.css';

function App() {
  return (
    <AuthProvider>
      <GameProvider>
        <Router>
          <div className="casino-app">
            <div className="animated-bg">
              <div className="glow-orb orb-1"></div>
              <div className="glow-orb orb-2"></div>
              <div className="glow-orb orb-3"></div>
            </div>
            <Navbar />
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/lobby" element={<Lobby />} />
              <Route path="/play/:gameId" element={<GamePlay />} />
              <Route path="/profile/:username" element={<Profile />} />
              <Route path="/wallet" element={<Wallet />} />
            </Routes>
          </div>
        </Router>
      </GameProvider>
    </AuthProvider>
  );
}

export default App;
