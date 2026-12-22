export type SkillType = 'SHIELD' | 'AURA' | 'CAMO';
export type WeaponType = 'AR' | 'SMG' | 'SNIPER' | 'SHOTGUN';

export interface WeaponSpec {
  type: WeaponType;
  name: string;
  damage: number;
  fireRateMs: number;
  bulletSpeed: number;
  spread: number;
  pellets: number;
  magSize: number;
  reloadMs: number;
  range: number;
  color: string;
}

export interface Combatant {
  id: string;
  name: string;
  isPlayer: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  hp: number;
  maxHp: number;
  armor: number;
  maxArmor: number;
  weapon: WeaponSpec;
  ammo: number;
  reloadingUntil: number;
  lastShotAt: number;
  medkits: number;
  grenades: number;
  skill: SkillType;
  skillActiveUntil: number;
  skillCooldownUntil: number;
  kills: number;
  alive: boolean;
  color: string;
  aiTargetId?: string;
  aiMoveAngle?: number;
  aiNextDecisionAt?: number;
}

export interface Bullet {
  id: string;
  ownerId: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  life: number;
  color: string;
}

export interface Grenade {
  id: string;
  ownerId: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  explodeAt: number;
}

export interface LootItem {
  id: string;
  x: number;
  y: number;
  kind: 'WEAPON' | 'MEDKIT' | 'ARMOR' | 'GRENADE';
  weaponType?: WeaponType;
  label: string;
  color: string;
}

export interface Obstacle {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'BUILDING' | 'CRATE' | 'TREE';
}

export interface HudSnapshot {
  phase: 'LOBBY' | 'AIRDROP' | 'PLAYING' | 'GAMEOVER';
  hp: number;
  maxHp: number;
  armor: number;
  weaponName: string;
  ammo: number;
  maxAmmo: number;
  reloading: boolean;
  medkits: number;
  grenades: number;
  aliveCount: number;
  totalCount: number;
  kills: number;
  rank: number;
  skill: SkillType;
  skillReadyIn: number;
  skillActive: boolean;
  zoneRadius: number;
  killFeed: string[];
  coins: number;
}
