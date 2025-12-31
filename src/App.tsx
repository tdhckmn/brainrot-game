import { useState, useEffect, useCallback } from 'react';
import { GameState } from './types';
import {
  createInitialState,
  saveGame,
  loadGame,
  calculateCost,
  calculateProduction,
  calculateUpgradeCost,
  calculateClickPower,
  formatNumber,
} from './gameUtils';
import './App.css';

interface FloatingBreadstick {
  id: number;
  x: number;
  y: number;
}

function App() {
  const [gameState, setGameState] = useState<GameState>(() => {
    const loaded = loadGame();
    return loaded || createInitialState();
  });

  const [productionPerSecond, setProductionPerSecond] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [floatingBreadsticks, setFloatingBreadsticks] = useState<FloatingBreadstick[]>([]);
  const [nextId, setNextId] = useState(0);
  const [goldenBreadstick, setGoldenBreadstick] = useState<{ active: boolean; y: number } | null>(null);
  const [frenzyMode, setFrenzyMode] = useState<{ active: boolean; timeLeft: number }>({ active: false, timeLeft: 0 });
  const [gameTime, setGameTime] = useState(0);
  const [lastSaved, setLastSaved] = useState<string>('');
  const [saveIndicator, setSaveIndicator] = useState(false);

  // Calculate production per second (with frenzy multiplier)
  useEffect(() => {
    const baseProduction = calculateProduction(gameState.characters);
    const multiplier = frenzyMode.active ? 7 : 1;
    setProductionPerSecond(baseProduction * multiplier);
  }, [gameState.characters, frenzyMode.active]);

  // Production loop (runs every 100ms) with frenzy multiplier
  useEffect(() => {
    const interval = setInterval(() => {
      setGameState((prev) => {
        const production = calculateProduction(prev.characters);
        const multiplier = frenzyMode.active ? 7 : 1;
        const earned = production * 0.1 * multiplier; // 100ms = 0.1 seconds

        return {
          ...prev,
          breadsticks: prev.breadsticks + earned,
          totalBreadsticks: prev.totalBreadsticks + earned,
          lastUpdate: Date.now(),
        };
      });
    }, 100);

    return () => clearInterval(interval);
  }, [frenzyMode.active]);

  // Auto-save every 5 seconds with indicator
  useEffect(() => {
    const interval = setInterval(() => {
      saveGame(gameState);
      const now = new Date();
      setLastSaved(now.toLocaleTimeString());
      setSaveIndicator(true);
      setTimeout(() => setSaveIndicator(false), 2000);
    }, 5000);

    return () => clearInterval(interval);
  }, [gameState]);

  // Game timer and golden breadstick spawner (every 2 minutes)
  useEffect(() => {
    const interval = setInterval(() => {
      setGameTime((prev) => prev + 1);
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  // Spawn golden breadstick every 2 minutes
  useEffect(() => {
    if (gameTime > 0 && gameTime % 120 === 0) {
      const randomY = Math.random() * 60 + 20; // Random position between 20% and 80% of height
      setGoldenBreadstick({ active: true, y: randomY });

      // Remove after 8 seconds if not caught
      setTimeout(() => {
        setGoldenBreadstick(null);
      }, 8000);
    }
  }, [gameTime]);

  // Frenzy mode countdown
  useEffect(() => {
    if (frenzyMode.active && frenzyMode.timeLeft > 0) {
      const interval = setInterval(() => {
        setFrenzyMode((prev) => {
          const newTimeLeft = prev.timeLeft - 1;
          if (newTimeLeft <= 0) {
            return { active: false, timeLeft: 0 };
          }
          return { active: true, timeLeft: newTimeLeft };
        });
      }, 1000);

      return () => clearInterval(interval);
    }
  }, [frenzyMode]);

  const handleClick = useCallback((event: React.MouseEvent<HTMLButtonElement>) => {
    setGameState((prev) => {
      const clickPower = calculateClickPower(prev.clickUpgrades);
      const frenzyMultiplier = frenzyMode.active ? 7 : 1;
      const totalClickValue = clickPower * frenzyMultiplier;

      return {
        ...prev,
        breadsticks: prev.breadsticks + totalClickValue,
        totalBreadsticks: prev.totalBreadsticks + totalClickValue,
        breadstickPerClick: clickPower, // Update for display
      };
    });

    // Create floating breadstick animation
    const rect = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;

    const id = nextId;
    setNextId(id + 1);

    setFloatingBreadsticks((prev) => [...prev, { id, x, y }]);

    // Remove after animation completes
    setTimeout(() => {
      setFloatingBreadsticks((prev) => prev.filter((b) => b.id !== id));
    }, 1000);
  }, [nextId, frenzyMode.active]);

  const catchGoldenBreadstick = useCallback(() => {
    setGoldenBreadstick(null);
    setFrenzyMode({ active: true, timeLeft: 30 });
  }, []);

  const buyCharacter = useCallback((characterId: string) => {
    setGameState((prev) => {
      const characterIndex = prev.characters.findIndex((c) => c.id === characterId);
      console.log('Buying character:', characterId, 'Index:', characterIndex);

      if (characterIndex === -1) {
        console.error('Character not found:', characterId);
        return prev;
      }

      const character = prev.characters[characterIndex];
      const cost = calculateCost(character);

      console.log('Character:', character.name, 'Cost:', cost, 'Available:', prev.breadsticks);

      if (prev.breadsticks < cost) {
        console.log('Not enough breadsticks');
        return prev;
      }

      const newCharacters = [...prev.characters];
      newCharacters[characterIndex] = {
        ...character,
        owned: character.owned + 1,
      };

      const newState = {
        ...prev,
        breadsticks: prev.breadsticks - cost,
        characters: newCharacters,
      };

      console.log('Purchase successful! New owned:', newCharacters[characterIndex].owned);

      // Immediate save on purchase
      saveGame(newState);

      return newState;
    });
  }, []);

  const buyUpgrade = useCallback((upgradeId: string) => {
    setGameState((prev) => {
      const upgradeIndex = prev.clickUpgrades.findIndex((u) => u.id === upgradeId);
      if (upgradeIndex === -1) return prev;

      const upgrade = prev.clickUpgrades[upgradeIndex];
      const cost = calculateUpgradeCost(upgrade);

      if (prev.breadsticks < cost) return prev;

      const newUpgrades = [...prev.clickUpgrades];
      newUpgrades[upgradeIndex] = {
        ...upgrade,
        level: upgrade.level + 1,
      };

      const newState = {
        ...prev,
        breadsticks: prev.breadsticks - cost,
        clickUpgrades: newUpgrades,
      };

      // Immediate save on purchase
      saveGame(newState);

      return newState;
    });
  }, []);

  const resetGame = () => {
    if (confirm('Are you sure you want to reset? This cannot be undone!')) {
      const newState = createInitialState();
      setGameState(newState);
      saveGame(newState);
    }
  };

  return (
    <div className="app">
      <div className="game-viewport">
        {frenzyMode.active && (
          <div className="frenzy-indicator">
            🌟 FRENZY MODE! 7x BOOST - {frenzyMode.timeLeft}s 🌟
          </div>
        )}
        {saveIndicator && (
          <div className="save-indicator">💾 Saved</div>
        )}
        <button
          className="kebab-menu-button"
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label="Menu"
        >
          ⋮
        </button>
        {menuOpen && (
          <div className="kebab-menu">
            <button className="menu-item reset-button" onClick={() => {
              setMenuOpen(false);
              resetGame();
            }}>
              Reset Game
            </button>
          </div>
        )}

        {goldenBreadstick?.active && (
          <div
            className="golden-breadstick"
            style={{ top: `${goldenBreadstick.y}%` }}
            onClick={catchGoldenBreadstick}
          >
            ✨🥖✨
          </div>
        )}

        <div className="game-container">
          <div className="left-sidebar">
            <h2>Click Upgrades</h2>
            <div className="upgrades-list">
              {gameState.clickUpgrades.map((upgrade) => {
                const cost = calculateUpgradeCost(upgrade);
                const canAfford = gameState.breadsticks >= cost;

                return (
                  <div
                    key={upgrade.id}
                    className={`upgrade-card ${canAfford ? 'can-afford' : 'cannot-afford'}`}
                  >
                    <div className="upgrade-info">
                      <h4>{upgrade.name}</h4>
                      <p className="upgrade-description">{upgrade.description}</p>
                      <div className="upgrade-stats">
                        <span className="upgrade-level">Level: {upgrade.level}</span>
                        <span className="upgrade-power">+{upgrade.clickPowerIncrease} per click</span>
                      </div>
                    </div>
                    <button
                      className="upgrade-button"
                      onClick={() => buyUpgrade(upgrade.id)}
                      disabled={!canAfford}
                    >
                      {formatNumber(cost)} 🥖
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="main-panel">
            <h1 className="game-title">🥖 Brain Rot Clicker 🇮🇹</h1>
            <div className="stats-tricolor">
              <div className="stat-section stat-green">
                <div className="stat-label">Breadsticks</div>
                <div className="stat-value-large">{formatNumber(gameState.breadsticks)}</div>
              </div>
              <div className="stat-section stat-white">
                <div className="stat-row">
                  <div className="stat-label">Per Click</div>
                  <div className="stat-value-medium">{formatNumber(gameState.breadstickPerClick)}</div>
                </div>
                <div className="stat-row">
                  <div className="stat-label">Per Second</div>
                  <div className="stat-value-medium">{formatNumber(productionPerSecond)}</div>
                </div>
              </div>
              <div className="stat-section stat-red">
                <div className="stat-label">Total Earned</div>
                <div className="stat-value-large">{formatNumber(gameState.totalBreadsticks)}</div>
              </div>
            </div>

            <div className="click-area">
              <button className="breadstick-button" onClick={handleClick}>
                <div className="breadstick-emoji">🥖</div>
                {floatingBreadsticks.map((breadstick) => (
                  <div
                    key={breadstick.id}
                    className="floating-breadstick"
                    style={{
                      left: `${breadstick.x}px`,
                      top: `${breadstick.y}px`,
                    }}
                  >
                    🥖
                  </div>
                ))}
              </button>
            </div>
          </div>

          <div className="right-sidebar">
            <h2>Characters</h2>
            <div className="characters-list">
              {gameState.characters.map((character) => {
                const cost = calculateCost(character);
                const canAfford = gameState.breadsticks >= cost;

                return (
                  <div
                    key={character.id}
                    className={`character-card ${canAfford ? 'can-afford' : 'cannot-afford'}`}
                  >
                    <div className="character-header">
                      <span className="character-emoji">{character.emoji}</span>
                      <div className="character-info">
                        <h3>{character.name}</h3>
                        <div className="character-meta">
                          <span className="character-owned">{character.owned}</span>
                          <span className="character-production">
                            {formatNumber(character.baseProduction * character.owned)}/s
                          </span>
                        </div>
                      </div>
                    </div>
                    <button
                      className="buy-button"
                      onClick={() => buyCharacter(character.id)}
                      disabled={!canAfford}
                    >
                      {formatNumber(cost)} 🥖
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;
