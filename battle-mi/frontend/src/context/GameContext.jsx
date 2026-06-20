import React, { createContext, useContext, useState } from 'react';

const GameContext = createContext();

export const GameProvider = ({ children }) => {
  const [game, setGame] = useState(null);

  const startGame = (gameData) => {
    setGame(gameData);
  };

  const endGame = () => {
    setGame(null);
  };

  return (
    <GameContext.Provider value={{ game, startGame, endGame }}>
      {children}
    </GameContext.Provider>
  );
};

export const useGame = () => useContext(GameContext);
