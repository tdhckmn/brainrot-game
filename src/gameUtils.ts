import { GameState, Character, ClickUpgrade } from './types';
import { INITIAL_CHARACTERS, INITIAL_CLICK_UPGRADES } from './gameData';

const SAVE_KEY = 'brainrot-game-save';

export const createInitialState = (): GameState => ({
  breadsticks: 0,
  totalBreadsticks: 0,
  breadstickPerClick: 1,
  characters: INITIAL_CHARACTERS.map(c => ({ ...c })),
  clickUpgrades: INITIAL_CLICK_UPGRADES.map(u => ({ ...u })),
  lastUpdate: Date.now(),
});

export const saveGame = (state: GameState): void => {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch (error) {
    console.error('Failed to save game:', error);
  }
};

export const loadGame = (): GameState | null => {
  try {
    const saved = localStorage.getItem(SAVE_KEY);
    if (!saved) return null;

    const state = JSON.parse(saved) as GameState;

    // Merge with new characters (in case we added new ones)
    const savedCharacterIds = new Set(state.characters.map(c => c.id));
    const newCharacters = INITIAL_CHARACTERS.filter(c => !savedCharacterIds.has(c.id));
    state.characters = [...state.characters, ...newCharacters.map(c => ({ ...c }))];

    // Merge with new click upgrades (backwards compatibility)
    if (!state.clickUpgrades) {
      state.clickUpgrades = INITIAL_CLICK_UPGRADES.map(u => ({ ...u }));
    } else {
      const savedUpgradeIds = new Set(state.clickUpgrades.map(u => u.id));
      const newUpgrades = INITIAL_CLICK_UPGRADES.filter(u => !savedUpgradeIds.has(u.id));
      state.clickUpgrades = [...state.clickUpgrades, ...newUpgrades.map(u => ({ ...u }))];
    }

    // Calculate offline earnings
    const now = Date.now();
    const timePassed = (now - state.lastUpdate) / 1000; // in seconds
    const offlineEarnings = calculateProduction(state.characters) * timePassed;

    state.breadsticks += offlineEarnings;
    state.totalBreadsticks += offlineEarnings;
    state.lastUpdate = now;

    return state;
  } catch (error) {
    console.error('Failed to load game:', error);
    return null;
  }
};

export const calculateCost = (character: Character): number => {
  return Math.floor(character.baseCost * Math.pow(character.costMultiplier, character.owned));
};

export const calculateUpgradeCost = (upgrade: ClickUpgrade): number => {
  return Math.floor(upgrade.baseCost * Math.pow(upgrade.costMultiplier, upgrade.level));
};

export const calculateClickPower = (upgrades: ClickUpgrade[]): number => {
  return 1 + upgrades.reduce((total, upgrade) => {
    return total + (upgrade.clickPowerIncrease * upgrade.level);
  }, 0);
};

export const calculateProduction = (characters: Character[]): number => {
  return characters.reduce((total, char) => {
    return total + (char.baseProduction * char.owned);
  }, 0);
};

export const formatNumber = (num: number): string => {
  if (num < 1000) return num.toFixed(3);
  if (num < 1000000) return (num / 1000).toFixed(3) + 'K';
  if (num < 1000000000) return (num / 1000000).toFixed(3) + 'M';
  if (num < 1000000000000) return (num / 1000000000).toFixed(3) + 'B';
  if (num < 1000000000000000) return (num / 1000000000000).toFixed(3) + 'T';
  return (num / 1000000000000000).toFixed(3) + 'Q';
};
