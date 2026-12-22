export type SkillType = 'SHIELD' | 'AURA' | 'CAMO';
export type WeaponType = 'AR' | 'SMG' | 'SNIPER' | 'SHOTGUN' | 'AK47' | 'LMG';
export type SkinId = 'DEFAULT' | 'GOLD' | 'DRAGON' | 'NEON';
export type GameMode = 'ROYALE' | 'SQUAD_4V4';
export type MapId = 'ISLAND' | 'DESERT' | 'SNOW';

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

export interface Vehicle {
  id: string;
  kind: 'JEEP' | 'BUGGY';
  x: number;
  y: number;
  angle: number;
  speed: number;
  hp: number;
  maxHp: number;
  driverId: string | null;
}

export interface SupplyDrop {
  id: string;
  x: number;
  y: number;
  altitude: number;
  opened: boolean;
}

export interface Combatant {
  id: string;
  name: string;
  team: 'BLUE' | 'RED' | 'SOLO';
  isPlayer: boolean;
  isRemoteHuman?: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  hp: number;
  maxHp: number;
  armor: number;
  maxArmor: number;
  slots: [WeaponSpec, WeaponSpec];
  activeSlot: 0 | 1;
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
  inVehicleId: string | null;
  aiTargetId?: string;
  aiMoveAngle?: number;
  aiNextDecisionAt?: number;
}

export interface Bullet {
  id: string;
  ownerId: string;
  team: 'BLUE' | 'RED' | 'SOLO';
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  life: number;
  color: string;
  isHeadshot?: boolean;
}

export interface Grenade {
  id: string;
  ownerId: string;
  team: 'BLUE' | 'RED' | 'SOLO';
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
  mode: GameMode;
  mapId: MapId;
  hp: number;
  maxHp: number;
  armor: number;
  weaponName: string;
  secondaryWeaponName: string;
  ammo: number;
  maxAmmo: number;
  reloading: boolean;
  medkits: number;
  grenades: number;
  aliveCount: number;
  totalCount: number;
  blueAlive: number;
  redAlive: number;
  kills: number;
  rank: number;
  skill: SkillType;
  skillReadyIn: number;
  skillActive: boolean;
  zoneRadius: number;
  killFeed: string[];
  coins: number;
  inVehicle: boolean;
  nearVehicle: boolean;
  bannerText: string;
  unlockedSkins: SkinId[];
  equippedSkin: SkinId;
  roomCode: string;
  mpStatus: string;
  connectedFriends: number;
}
