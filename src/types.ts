export interface Character {
  id: string;
  name: string;
  description: string;
  baseCost: number;
  baseProduction: number;
  costMultiplier: number;
  emoji: string; // Placeholder until you add real art
  owned: number;
}

export interface ClickUpgrade {
  id: string;
  name: string;
  description: string;
  baseCost: number;
  costMultiplier: number;
  clickPowerIncrease: number;
  level: number;
}

export interface GameState {
  breadsticks: number;
  totalBreadsticks: number;
  breadstickPerClick: number;
  characters: Character[];
  clickUpgrades: ClickUpgrade[];
  lastUpdate: number;
}
