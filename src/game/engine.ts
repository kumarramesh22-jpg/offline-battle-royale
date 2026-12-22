export type SkillType = 'SHIELD' | 'AURA' | 'CAMO';
export type WeaponType = 'AR' | 'SMG' | 'SNIPER' | 'SHOTGUN' | 'AKM' | 'LMG' | 'RPG';
export type SkinId = 'DEFAULT' | 'GOLD' | 'DRAGON' | 'NEON';
export type GameMode = 'ROYALE' | 'SQUAD_4V4' | 'DUO_2P';
export type MapId = 'ISLAND' | 'DESERT' | 'JUNGLE';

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
  explosive?: boolean;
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
  playerIndex?: 1 | 2;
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
  explosive?: boolean;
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
  p2Hp: number;
  weaponName: string;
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
}
import * as THREE from 'three';
import {
  Bullet,
  Combatant,
  GameMode,
  Grenade,
  HudSnapshot,
  LootItem,
  MapId,
  Obstacle,
  SkillType,
  SkinId,
  SupplyDrop,
  Vehicle,
  WeaponSpec,
  WeaponType,
} from './types';
import { sound } from './sound';

export const MAP_SIZE = 2400;
const TOTAL_BOTS = 24;

interface MuzzleFlash {
  x: number;
  y: number;
  expiresAt: number;
}

export const SKIN_COLORS: Record<SkinId, { name: string; price: number; hex: number; css: string }> = {
  DEFAULT: { name: 'Standard Olive', price: 0, hex: 0x2563eb, css: '#2563eb' },
  GOLD: { name: 'Royal Gold', price: 150, hex: 0xf59e0b, css: '#f59e0b' },
  DRAGON: { name: 'Crimson Dragon', price: 300, hex: 0xe11d48, css: '#e11d48' },
  NEON: { name: 'Cyber Neon', price: 500, hex: 0x06b6d4, css: '#06b6d4' },
};

export const WEAPONS: Record<WeaponType, WeaponSpec> = {
  SMG: {
    type: 'SMG',
    name: 'UMP-45',
    damage: 14,
    fireRateMs: 110,
    bulletSpeed: 16,
    spread: 0.1,
    pellets: 1,
    magSize: 30,
    reloadMs: 1400,
    range: 42,
    color: '#38bdf8',
  },
  AR: {
    type: 'AR',
    name: 'M416 AR',
    damage: 21,
    fireRateMs: 145,
    bulletSpeed: 19,
    spread: 0.05,
    pellets: 1,
    magSize: 30,
    reloadMs: 1700,
    range: 56,
    color: '#fbbf24',
  },
  AKM: {
    type: 'AKM',
    name: 'AKM Heavy',
    damage: 31,
    fireRateMs: 190,
    bulletSpeed: 18,
    spread: 0.09,
    pellets: 1,
    magSize: 30,
    reloadMs: 1850,
    range: 54,
    color: '#f97316',
  },
  SHOTGUN: {
    type: 'SHOTGUN',
    name: 'M1887 SG',
    damage: 15,
    fireRateMs: 650,
    bulletSpeed: 17,
    spread: 0.28,
    pellets: 6,
    magSize: 6,
    reloadMs: 1900,
    range: 22,
    color: '#fb7185',
  },
  LMG: {
    type: 'LMG',
    name: 'M249 LMG',
    damage: 19,
    fireRateMs: 95,
    bulletSpeed: 19,
    spread: 0.08,
    pellets: 1,
    magSize: 100,
    reloadMs: 2800,
    range: 60,
    color: '#22c55e',
  },
  SNIPER: {
    type: 'SNIPER',
    name: 'AWM Sniper',
    damage: 85,
    fireRateMs: 1100,
    bulletSpeed: 28,
    spread: 0.01,
    pellets: 1,
    magSize: 5,
    reloadMs: 2200,
    range: 78,
    color: '#c084fc',
  },
  RPG: {
    type: 'RPG',
    name: 'RPG-7 Rocket',
    damage: 115,
    fireRateMs: 1400,
    bulletSpeed: 14,
    spread: 0.02,
    pellets: 1,
    magSize: 2,
    reloadMs: 2400,
    range: 65,
    color: '#ef4444',
    explosive: true,
  },
};

const BOT_NAMES = [
  'Viper', 'Blaze', 'Ghost', 'Shadow', 'Titan', 'Reaper', 'Cobra', 'Falcon',
  'Hunter', 'Storm', 'Knight', 'SniperX', 'Alpha', 'Omega', 'Raptor', 'Phoenix',
  'Wolf', 'Venom', 'Striker', 'Delta', 'Rogue', 'Zero', 'Nova', 'Apex'
];

export class BattleRoyaleEngine {
  phase: 'LOBBY' | 'AIRDROP' | 'PLAYING' | 'GAMEOVER' = 'LOBBY';
  mode: GameMode = 'ROYALE';
  mapId: MapId = 'ISLAND';
  selectedSkill: SkillType = 'SHIELD';
  combatants: Combatant[] = [];
  bullets: Bullet[] = [];
  grenades: Grenade[] = [];
  loot: LootItem[] = [];
  obstacles: Obstacle[] = [];
  vehicles: Vehicle[] = [];
  supplyDrops: SupplyDrop[] = [];
  muzzleFlashes: MuzzleFlash[] = [];
  killFeed: string[] = [];

  planeX = 0;
  planeY = MAP_SIZE / 2;
  parachuteUntil = 0;
  nextAirdropAt = 0;
  zoneCenter = { x: MAP_SIZE / 2, y: MAP_SIZE / 2 };
  zoneRadius = MAP_SIZE * 0.72;
  targetZoneRadius = 240;
  lastZoneDamageAt = 0;

  moveInput = { x: 0, y: 0 };
  aimInput = { x: 0, y: 0, firing: false };
  p2MoveInput = { x: 0, y: 0, firing: false };
  scopeZoom = false;
  bannerText = '';
  bannerUntil = 0;

  coins = Number(localStorage.getItem('br_coins') || '0');
  unlockedSkins: SkinId[] = JSON.parse(localStorage.getItem('br_skins') || '["DEFAULT"]');
  equippedSkin: SkinId = (localStorage.getItem('br_equipped_skin') as SkinId) || 'DEFAULT';

  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera = new THREE.PerspectiveCamera(50, 1, 10, 3500);
  private worldGroup: THREE.Group = new THREE.Group();
  private dynamicGroup: THREE.Group = new THREE.Group();
  private zoneRingMesh: THREE.Mesh | null = null;

  constructor() {
    this.setupSceneLighting();
    this.generateMap('ROYALE', 'ISLAND');
  }

  private setupSceneLighting() {
    this.scene.background = new THREE.Color(0x0284c7);
    this.scene.fog = new THREE.FogExp2(0x0284c7, 0.00034);

    const hemi = new THREE.HemisphereLight(0xfef08a, 0x1e293b, 1.0);
    this.scene.add(hemi);

    const dir = new THREE.DirectionalLight(0xffffff, 1.2);
    dir.position.set(800, 1400, 900);
    this.scene.add(dir);

    this.scene.add(this.worldGroup);
    this.scene.add(this.dynamicGroup);
  }

  attachCanvas(canvas: HTMLCanvasElement) {
    if (this.renderer && this.renderer.domElement === canvas) return;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.rebuildStatic3DWorld();
  }

  private triggerBanner(text: string, durationMs = 2000) {
    this.bannerText = text;
    this.bannerUntil = performance.now() + durationMs;
  }

  buyOrEquipSkin(skin: SkinId) {
    if (this.unlockedSkins.includes(skin)) {
      this.equippedSkin = skin;
      localStorage.setItem('br_equipped_skin', skin);
      return;
    }
    const cost = SKIN_COLORS[skin].price;
    if (this.coins >= cost) {
      this.coins -= cost;
      this.unlockedSkins.push(skin);
      this.equippedSkin = skin;
      localStorage.setItem('br_coins', String(this.coins));
      localStorage.setItem('br_skins', JSON.stringify(this.unlockedSkins));
      localStorage.setItem('br_equipped_skin', skin);
      sound.playPickup();
    }
  }

  private generateMap(mode: GameMode, mapId: MapId) {
    this.obstacles = [];
    if (mode === 'SQUAD_4V4') {
      const arenaBlocks = [
        { x: 980, y: 980, w: 120, h: 120 },
        { x: 1300, y: 980, w: 120, h: 120 },
        { x: 980, y: 1300, w: 120, h: 120 },
        { x: 1300, y: 1300, w: 120, h: 120 },
        { x: 1140, y: 1140, w: 120, h: 120 },
      ];
      arenaBlocks.forEach((b) => this.obstacles.push({ ...b, kind: 'BUILDING' }));

      for (let i = 0; i < 18; i++) {
        const x = 840 + Math.random() * 720;
        const y = 840 + Math.random() * 720;
        this.obstacles.push({ x, y, w: 58, h: 46, kind: 'CRATE' });
      }
    } else {
      const landmarks = [
        { x: 520, y: 520, w: 210, h: 140 },
        { x: 1640, y: 520, w: 220, h: 150 },
        { x: 1100, y: 1100, w: 190, h: 190 },
        { x: 560, y: 1680, w: 210, h: 140 },
        { x: 1660, y: 1660, w: 200, h: 160 },
      ];
      landmarks.forEach((b) => this.obstacles.push({ ...b, kind: 'BUILDING' }));

      const propCount = mapId === 'JUNGLE' ? 76 : 52;
      for (let i = 0; i < propCount; i++) {
        const x = 180 + Math.random() * (MAP_SIZE - 360);
        const y = 180 + Math.random() * (MAP_SIZE - 360);
        const isTree = mapId === 'DESERT' ? i % 4 === 0 : mapId === 'JUNGLE' ? i % 3 !== 0 : i % 2 === 0;
        this.obstacles.push({
          x,
          y,
          w: isTree ? 56 : 68,
          h: isTree ? 56 : 50,
          kind: isTree ? 'TREE' : 'CRATE',
        });
      }
    }
    this.rebuildStatic3DWorld();
  }

  private rebuildStatic3DWorld() {
    while (this.worldGroup.children.length > 0) {
      this.worldGroup.remove(this.worldGroup.children[0]);
    }

    // Theme Palette by Selected Map
    const seaHex = this.mapId === 'DESERT' ? 0xd97706 : this.mapId === 'JUNGLE' ? 0x065f46 : 0x0284c7;
    const borderHex = this.mapId === 'DESERT' ? 0xfbbf24 : this.mapId === 'JUNGLE' ? 0x4d7c0f : 0xfde68a;
    const groundHex = this.mapId === 'DESERT' ? 0xd4a373 : this.mapId === 'JUNGLE' ? 0x166534 : 0x3f6212;
    const bldgHex = this.mapId === 'DESERT' ? 0xb45309 : this.mapId === 'JUNGLE' ? 0x44403c : 0x64748b;
    const leafHex = this.mapId === 'DESERT' ? 0x65a30d : this.mapId === 'JUNGLE' ? 0x14532d : 0x15803d;

    this.scene.background = new THREE.Color(seaHex);
    this.scene.fog = new THREE.FogExp2(seaHex, 0.00034);

    const beach = new THREE.Mesh(
      new THREE.BoxGeometry(MAP_SIZE - 60, 12, MAP_SIZE - 60),
      new THREE.MeshLambertMaterial({ color: borderHex })
    );
    beach.position.set(MAP_SIZE / 2, -6, MAP_SIZE / 2);
    this.worldGroup.add(beach);

    const ground = new THREE.Mesh(
      new THREE.BoxGeometry(MAP_SIZE - 180, 14, MAP_SIZE - 180),
      new THREE.MeshLambertMaterial({ color: groundHex })
    );
    ground.position.set(MAP_SIZE / 2, -4, MAP_SIZE / 2);
    this.worldGroup.add(ground);

    const roadMat = new THREE.MeshLambertMaterial({ color: 0x57534e });
    const roadH = new THREE.Mesh(new THREE.BoxGeometry(MAP_SIZE - 180, 15, 84), roadMat);
    roadH.position.set(MAP_SIZE / 2, -3.2, MAP_SIZE / 2);
    const roadV = new THREE.Mesh(new THREE.BoxGeometry(84, 15, MAP_SIZE - 180), roadMat);
    roadV.position.set(MAP_SIZE / 2, -3.2, MAP_SIZE / 2);
    this.worldGroup.add(roadH, roadV);

    const bldgMat = new THREE.MeshLambertMaterial({ color: bldgHex });
    const roofMat = new THREE.MeshLambertMaterial({ color: 0x334155 });
    const crateMat = new THREE.MeshLambertMaterial({ color: 0x92400e });
    const trunkMat = new THREE.MeshLambertMaterial({ color: 0x78350f });
    const leafMat = new THREE.MeshLambertMaterial({ color: leafHex });

    for (const obs of this.obstacles) {
      if (obs.kind === 'BUILDING') {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(obs.w, 68, obs.h), bldgMat);
        mesh.position.set(obs.x + obs.w / 2, 34, obs.y + obs.h / 2);
        const roof = new THREE.Mesh(new THREE.BoxGeometry(obs.w + 10, 8, obs.h + 10), roofMat);
        roof.position.set(obs.x + obs.w / 2, 70, obs.y + obs.h / 2);
        this.worldGroup.add(mesh, roof);
      } else if (obs.kind === 'CRATE') {
        const crate = new THREE.Mesh(new THREE.BoxGeometry(obs.w, 34, obs.h), crateMat);
        crate.position.set(obs.x + obs.w / 2, 17, obs.y + obs.h / 2);
        this.worldGroup.add(crate);
      } else {
        const cx = obs.x + obs.w / 2;
        const cz = obs.y + obs.h / 2;
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(6, 8, 34, 8), trunkMat);
        trunk.position.set(cx, 17, cz);
        const canopy = new THREE.Mesh(new THREE.ConeGeometry(obs.w * 0.55, 62, 8), leafMat);
        canopy.position.set(cx, 54, cz);
        this.worldGroup.add(trunk, canopy);
      }
    }

    const ringGeo = new THREE.RingGeometry(0.985, 1.0, 64);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide });
    this.zoneRingMesh = new THREE.Mesh(ringGeo, ringMat);
    this.zoneRingMesh.position.y = 6;
    this.worldGroup.add(this.zoneRingMesh);
  }

  startMatch(skill: SkillType, mode: GameMode = 'ROYALE', mapId: MapId = 'ISLAND') {
    this.selectedSkill = skill;
    this.mode = mode;
    this.mapId = mapId;
    this.generateMap(mode, mapId);
    this.bullets = [];
    this.grenades = [];
    this.loot = [];
    this.supplyDrops = [];
    this.muzzleFlashes = [];
    this.killFeed = [];
    this.scopeZoom = false;

    const skills: SkillType[] = ['SHIELD', 'AURA', 'CAMO'];

    if (mode === 'SQUAD_4V4') {
      this.zoneCenter = { x: MAP_SIZE / 2, y: MAP_SIZE / 2 };
      this.zoneRadius = 460;
      this.targetZoneRadius = 180;
      this.vehicles = [];

      const player: Combatant = {
        id: 'player',
        name: 'YOU',
        team: 'BLUE',
        isPlayer: true,
        playerIndex: 1,
        x: 820,
        y: MAP_SIZE / 2,
        vx: 0,
        vy: 0,
        angle: 0,
        hp: 100,
        maxHp: 100,
        armor: 60,
        maxArmor: 100,
        weapon: WEAPONS.AKM,
        ammo: WEAPONS.AKM.magSize,
        reloadingUntil: 0,
        lastShotAt: 0,
        medkits: 2,
        grenades: 2,
        skill,
        skillActiveUntil: 0,
        skillCooldownUntil: 0,
        kills: 0,
        alive: true,
        color: SKIN_COLORS[this.equippedSkin].css,
        inVehicleId: null,
      };

      const allies: Combatant[] = [0, 1, 2].map((i) => ({
        id: `ally_${i}`,
        name: `Squad_${BOT_NAMES[i]}`,
        team: 'BLUE',
        isPlayer: false,
        x: 820,
        y: MAP_SIZE / 2 - 120 + i * 120,
        vx: 0,
        vy: 0,
        angle: 0,
        hp: 100,
        maxHp: 100,
        armor: 50,
        maxArmor: 100,
        weapon: i === 0 ? WEAPONS.SNIPER : WEAPONS.AR,
        ammo: 30,
        reloadingUntil: 0,
        lastShotAt: 0,
        medkits: 1,
        grenades: 1,
        skill: skills[i % skills.length],
        skillActiveUntil: 0,
        skillCooldownUntil: 0,
        kills: 0,
        alive: true,
        color: '#2563eb',
        inVehicleId: null,
        aiMoveAngle: 0,
        aiNextDecisionAt: 0,
      }));

      const enemies: Combatant[] = [0, 1, 2, 3].map((i) => ({
        id: `enemy_${i}`,
        name: `Enemy_${BOT_NAMES[i + 4]}`,
        team: 'RED',
        isPlayer: false,
        x: 1580,
        y: MAP_SIZE / 2 - 150 + i * 100,
        vx: 0,
        vy: 0,
        angle: Math.PI,
        hp: 100,
        maxHp: 100,
        armor: 50,
        maxArmor: 100,
        weapon: i === 1 ? WEAPONS.LMG : WEAPONS.AKM,
        ammo: 30,
        reloadingUntil: 0,
        lastShotAt: 0,
        medkits: 1,
        grenades: 1,
        skill: skills[(i + 1) % skills.length],
        skillActiveUntil: 0,
        skillCooldownUntil: 0,
        kills: 0,
        alive: true,
        color: '#dc2626',
        inVehicleId: null,
        aiMoveAngle: Math.PI,
        aiNextDecisionAt: 0,
      }));

      this.combatants = [player, ...allies, ...enemies];
      this.phase = 'PLAYING';
      this.triggerBanner('4V4 HUMAN SQUAD CLASH — ELIMINATE RED TEAM!', 2500);
      return;
    }

    // Battle Royale & 2-Player Local Duo Mode
    this.planeX = 140;
    this.planeY = 360 + Math.random() * (MAP_SIZE - 720);
    this.nextAirdropAt = performance.now() + 18000;
    this.zoneCenter = {
      x: MAP_SIZE * (0.38 + Math.random() * 0.24),
      y: MAP_SIZE * (0.38 + Math.random() * 0.24),
    };
    this.zoneRadius = MAP_SIZE * 0.72;
    this.targetZoneRadius = 240;

    this.vehicles = [
      { id: 'v_1', kind: 'JEEP', x: 450, y: MAP_SIZE / 2 - 18, angle: 0, speed: 0, hp: 220, maxHp: 220, driverId: null },
      { id: 'v_2', kind: 'BUGGY', x: 1850, y: MAP_SIZE / 2 + 18, angle: Math.PI, speed: 0, hp: 160, maxHp: 160, driverId: null },
      { id: 'v_3', kind: 'JEEP', x: MAP_SIZE / 2 - 18, y: 450, angle: Math.PI / 2, speed: 0, hp: 220, maxHp: 220, driverId: null },
      { id: 'v_4', kind: 'BUGGY', x: MAP_SIZE / 2 + 18, y: 1850, angle: -Math.PI / 2, speed: 0, hp: 160, maxHp: 160, driverId: null },
    ];

    const teamTag = mode === 'DUO_2P' ? 'BLUE' : 'SOLO';
    const player1: Combatant = {
      id: 'player',
      name: mode === 'DUO_2P' ? 'PLAYER 1' : 'YOU',
      team: teamTag,
      isPlayer: true,
      playerIndex: 1,
      x: this.planeX,
      y: this.planeY,
      vx: 0,
      vy: 0,
      angle: 0,
      hp: 100,
      maxHp: 100,
      armor: 40,
      maxArmor: 100,
      weapon: WEAPONS.AR,
      ammo: WEAPONS.AR.magSize,
      reloadingUntil: 0,
      lastShotAt: 0,
      medkits: 2,
      grenades: 2,
      skill,
      skillActiveUntil: 0,
      skillCooldownUntil: 0,
      kills: 0,
      alive: true,
      color: SKIN_COLORS[this.equippedSkin].css,
      inVehicleId: null,
    };

    const humanPlayers: Combatant[] = [player1];

    if (mode === 'DUO_2P') {
      humanPlayers.push({
        id: 'player2',
        name: 'PLAYER 2',
        team: 'BLUE',
        isPlayer: true,
        playerIndex: 2,
        x: this.planeX,
        y: this.planeY + 45,
        vx: 0,
        vy: 0,
        angle: 0,
        hp: 100,
        maxHp: 100,
        armor: 40,
        maxArmor: 100,
        weapon: WEAPONS.AKM,
        ammo: WEAPONS.AKM.magSize,
        reloadingUntil: 0,
        lastShotAt: 0,
        medkits: 2,
        grenades: 2,
        skill: 'AURA',
        skillActiveUntil: 0,
        skillCooldownUntil: 0,
        kills: 0,
        alive: true,
        color: '#22c55e',
        inVehicleId: null,
      });
    }

    const botWeapons: WeaponType[] = ['SMG', 'AR', 'AKM', 'SHOTGUN', 'LMG'];
    const bots: Combatant[] = Array.from({ length: TOTAL_BOTS }, (_, idx) => {
      const w = WEAPONS[botWeapons[idx % botWeapons.length]];
      return {
        id: `bot_${idx}`,
        name: BOT_NAMES[idx % BOT_NAMES.length],
        team: mode === 'DUO_2P' ? 'RED' : 'SOLO',
        isPlayer: false,
        x: 240 + Math.random() * (MAP_SIZE - 480),
        y: 240 + Math.random() * (MAP_SIZE - 480),
        vx: 0,
        vy: 0,
        angle: Math.random() * Math.PI * 2,
        hp: 100,
        maxHp: 100,
        armor: 20,
        maxArmor: 100,
        weapon: w,
        ammo: w.magSize,
        reloadingUntil: 0,
        lastShotAt: 0,
        medkits: 1,
        grenades: 1,
        skill: skills[idx % skills.length],
        skillActiveUntil: 0,
        skillCooldownUntil: 0,
        kills: 0,
        alive: true,
        color: '#dc2626',
        inVehicleId: null,
        aiMoveAngle: Math.random() * Math.PI * 2,
        aiNextDecisionAt: 0,
      };
    });

    this.combatants = [...humanPlayers, ...bots];

    const lootWeapons: WeaponType[] = ['AR', 'AKM', 'LMG', 'SNIPER', 'SHOTGUN', 'RPG'];
    for (let i = 0; i < 76; i++) {
      const x = 180 + Math.random() * (MAP_SIZE - 360);
      const y = 180 + Math.random() * (MAP_SIZE - 360);
      const roll = i % 4;
      if (roll === 0) {
        const wt = lootWeapons[i % lootWeapons.length];
        this.loot.push({
          id: `loot_${i}`,
          x,
          y,
          kind: 'WEAPON',
          weaponType: wt,
          label: WEAPONS[wt].name,
          color: WEAPONS[wt].color,
        });
      } else if (roll === 1) {
        this.loot.push({ id: `loot_${i}`, x, y, kind: 'MEDKIT', label: 'Medkit', color: '#10b981' });
      } else if (roll === 2) {
        this.loot.push({ id: `loot_${i}`, x, y, kind: 'ARMOR', label: 'Lv3 Vest', color: '#3b82f6' });
      } else {
        this.loot.push({ id: `loot_${i}`, x, y, kind: 'GRENADE', label: 'Frag', color: '#f97316' });
      }
    }

    this.phase = 'AIRDROP';
  }

  dropFromPlane() {
    if (this.phase !== 'AIRDROP') return;
    const p1 = this.getPlayer();
    const p2 = this.getPlayer2();
    if (p1) {
      p1.x = this.planeX;
      p1.y = this.planeY;
    }
    if (p2) {
      p2.x = this.planeX + 35;
      p2.y = this.planeY + 35;
    }
    this.parachuteUntil = performance.now() + 2200;
    this.phase = 'PLAYING';
    sound.playPickup();
    if (this.mode === 'DUO_2P') {
      this.triggerBanner('2-PLAYER CO-OP: P1 (WASD+CLICK) | P2 (ARROWS+ENTER)', 3200);
    }
  }

  getPlayer(): Combatant | undefined {
    return this.combatants.find((c) => c.id === 'player');
  }

  getPlayer2(): Combatant | undefined {
    return this.combatants.find((c) => c.id === 'player2');
  }

  toggleVehicle(c: Combatant) {
    if (!c.alive) return;
    if (c.inVehicleId) {
      const v = this.vehicles.find((veh) => veh.id === c.inVehicleId);
      if (v) v.driverId = null;
      c.inVehicleId = null;
      c.x += 28;
      if (c.isPlayer) sound.playPickup();
      return;
    }
    const nearby = this.vehicles.find((v) => !v.driverId && v.hp > 0 && Math.hypot(v.x - c.x, v.y - c.y) < 58);
    if (nearby) {
      nearby.driverId = c.id;
      c.inVehicleId = nearby.id;
      c.x = nearby.x;
      c.y = nearby.y;
      if (c.isPlayer) {
        sound.playPickup();
        this.triggerBanner(`DRIVING ${nearby.kind} — RUN OVER ENEMIES!`, 1800);
      }
    }
  }

  activateSkill(c: Combatant, now: number) {
    if (!c.alive || now < c.skillCooldownUntil) return;
    const duration = c.skill === 'SHIELD' ? 4000 : c.skill === 'AURA' ? 5000 : 6000;
    c.skillActiveUntil = now + duration;
    c.skillCooldownUntil = now + 22000;
    if (c.isPlayer) sound.playPickup();
  }

  useMedkit(c: Combatant) {
    if (!c.alive || c.medkits <= 0 || c.hp >= c.maxHp) return;
    c.medkits -= 1;
    c.hp = Math.min(c.maxHp, c.hp + 45);
    if (c.isPlayer) sound.playPickup();
  }

  throwGrenade(c: Combatant, now: number) {
    if (!c.alive || c.grenades <= 0 || c.inVehicleId) return;
    c.grenades -= 1;
    this.grenades.push({
      id: `g_${now}_${Math.random()}`,
      ownerId: c.id,
      team: c.team,
      x: c.x + Math.cos(c.angle) * 26,
      y: c.y + Math.sin(c.angle) * 26,
      vx: Math.cos(c.angle) * 8,
      vy: Math.sin(c.angle) * 8,
      explodeAt: now + 1800,
    });
  }

  reloadWeapon(c: Combatant, now: number) {
    if (c.reloadingUntil > now || c.ammo === c.weapon.magSize) return;
    c.reloadingUntil = now + c.weapon.reloadMs;
  }

  private isEnemy(a: { team: Combatant['team']; id?: string; ownerId?: string }, b: Combatant) {
    const aId = a.id || a.ownerId;
    if (aId === b.id) return false;
    if (a.team === 'SOLO' || b.team === 'SOLO') return true;
    return a.team !== b.team;
  }

  private tryShoot(c: Combatant, now: number) {
    if (!c.alive || c.reloadingUntil > now || c.inVehicleId) return;
    if (c.isPlayer && now < this.parachuteUntil) return;
    if (c.ammo <= 0) {
      this.reloadWeapon(c, now);
      return;
    }
    if (now - c.lastShotAt < c.weapon.fireRateMs) return;

    if (c.skill === 'CAMO' && c.skillActiveUntil > now) {
      c.skillActiveUntil = 0;
    }

    c.lastShotAt = now;
    c.ammo -= 1;

    const muzzleX = c.x + Math.cos(c.angle) * 26;
    const muzzleY = c.y + Math.sin(c.angle) * 26;
    this.muzzleFlashes.push({ x: muzzleX, y: muzzleY, expiresAt: now + 65 });

    const isHeadshot = !c.weapon.explosive && Math.random() < 0.22;
    const dmg = isHeadshot ? Math.round(c.weapon.damage * 1.75) : c.weapon.damage;

    for (let p = 0; p < c.weapon.pellets; p++) {
      const spreadOffset = (Math.random() - 0.5) * c.weapon.spread;
      const fireAngle = c.angle + spreadOffset;
      this.bullets.push({
        id: `b_${now}_${Math.random()}`,
        ownerId: c.id,
        team: c.team,
        x: muzzleX,
        y: muzzleY,
        vx: Math.cos(fireAngle) * c.weapon.bulletSpeed,
        vy: Math.sin(fireAngle) * c.weapon.bulletSpeed,
        damage: dmg,
        life: c.weapon.range,
        color: isHeadshot ? '#ef4444' : c.weapon.color,
        isHeadshot,
        explosive: c.weapon.explosive,
      });
    }

    if (c.isPlayer) {
      sound.playShot(c.weapon.explosive ? 95 : c.weapon.type === 'SNIPER' ? 140 : 250);
    }

    if (c.ammo === 0) {
      this.reloadWeapon(c, now);
    }
  }

  private resolveObstacleCollision(x: number, y: number, radius: number) {
    let nx = Math.max(95 + radius, Math.min(MAP_SIZE - 95 - radius, x));
    let ny = Math.max(95 + radius, Math.min(MAP_SIZE - 95 - radius, y));
    for (const obs of this.obstacles) {
      if (obs.kind === 'TREE') continue;
      const closestX = Math.max(obs.x, Math.min(nx, obs.x + obs.w));
      const closestY = Math.max(obs.y, Math.min(ny, obs.y + obs.h));
      const dx = nx - closestX;
      const dy = ny - closestY;
      const distSq = dx * dx + dy * dy;
      if (distSq < radius * radius) {
        const dist = Math.sqrt(distSq) || 0.01;
        const push = radius - dist;
        nx += (dx / dist) * push;
        ny += (dy / dist) * push;
      }
    }
    return { x: nx, y: ny };
  }

  private applyDamage(target: Combatant, amount: number, attackerId: string, isHeadshot = false) {
    if (!target.alive) return;
    const now = performance.now();
    if (target.skill === 'SHIELD' && target.skillActiveUntil > now) return;

    if (isHeadshot && (attackerId === 'player' || attackerId === 'player2')) {
      sound.playHeadshot();
      this.triggerBanner(`HEADSHOT! -${amount}`, 900);
    }

    let remaining = amount;
    if (target.armor > 0) {
      const absorbed = Math.min(target.armor, remaining * 0.5);
      target.armor -= absorbed;
      remaining -= absorbed;
    }
    target.hp -= remaining;

    if (target.hp <= 0) {
      target.hp = 0;
      target.alive = false;
      if (target.inVehicleId) {
        const v = this.vehicles.find((veh) => veh.id === target.inVehicleId);
        if (v) v.driverId = null;
        target.inVehicleId = null;
      }
      const attacker = this.combatants.find((c) => c.id === attackerId);
      if (attacker) {
        attacker.kills += 1;
        this.killFeed.unshift(`${attacker.name} ${isHeadshot ? 'HEADSHOTTED' : 'eliminated'} ${target.name}`);
      } else {
        this.killFeed.unshift(`${target.name} died outside Safe Zone`);
      }
      if (this.killFeed.length > 4) this.killFeed.pop();
    }
  }

  private detonateRocket(x: number, y: number, bullet: Bullet) {
    sound.playExplosion();
    for (const target of this.combatants) {
      if (!target.alive || !this.isEnemy(bullet, target)) continue;
      const dist = Math.hypot(x - target.x, y - target.y);
      if (dist < 120) {
        const dmg = Math.round(bullet.damage * (1 - dist / 120));
        this.applyDamage(target, dmg, bullet.ownerId, false);
      }
    }
  }

  update(now: number) {
    if (this.phase === 'LOBBY' || this.phase === 'GAMEOVER') return;

    if (this.phase === 'AIRDROP') {
      this.planeX += 5.5;
      const p1 = this.getPlayer();
      const p2 = this.getPlayer2();
      if (p1) {
        p1.x = this.planeX;
        p1.y = this.planeY;
      }
      if (p2) {
        p2.x = this.planeX + 30;
        p2.y = this.planeY + 30;
      }
      if (this.planeX >= MAP_SIZE - 220) {
        this.dropFromPlane();
      }
      return;
    }

    if (this.mode !== 'SQUAD_4V4' && now >= this.nextAirdropAt && this.supplyDrops.length < 3) {
      this.nextAirdropAt = now + 26000;
      const dropX = this.zoneCenter.x + (Math.random() - 0.5) * this.zoneRadius;
      const dropY = this.zoneCenter.y + (Math.random() - 0.5) * this.zoneRadius;
      this.supplyDrops.push({ id: `sd_${now}`, x: dropX, y: dropY, altitude: 260, opened: false });
      this.triggerBanner('SUPPLY AIRDROP INCOMING: RPG-7 & AWM!', 2400);
    }

    for (const sd of this.supplyDrops) {
      if (sd.altitude > 0) sd.altitude = Math.max(0, sd.altitude - 1.2);
    }

    if (this.zoneRadius > this.targetZoneRadius) {
      this.zoneRadius -= this.mode === 'SQUAD_4V4' ? 0.06 : 0.14;
    }

    const applyZoneTick = now - this.lastZoneDamageAt > 1000;
    if (applyZoneTick) this.lastZoneDamageAt = now;

    for (const c of this.combatants) {
      if (!c.alive) continue;

      if (c.reloadingUntil > 0 && now >= c.reloadingUntil) {
        c.ammo = c.weapon.magSize;
        c.reloadingUntil = 0;
      }

      const hasAura = c.skill === 'AURA' && c.skillActiveUntil > now;
      if (hasAura) c.hp = Math.min(c.maxHp, c.hp + 0.18);
      const speed = hasAura ? 4.4 : 3.5;

      if (c.playerIndex === 1) {
        const len = Math.hypot(this.moveInput.x, this.moveInput.y);
        if (c.inVehicleId) {
          const veh = this.vehicles.find((v) => v.id === c.inVehicleId);
          if (veh) {
            const topSpeed = veh.kind === 'BUGGY' ? 8.4 : 7.0;
            if (len > 0.08) {
              veh.angle = Math.atan2(this.moveInput.y, this.moveInput.x);
              veh.speed = Math.min(topSpeed, veh.speed + 0.35);
            } else {
              veh.speed *= 0.92;
            }
            const pos = this.resolveObstacleCollision(
              veh.x + Math.cos(veh.angle) * veh.speed,
              veh.y + Math.sin(veh.angle) * veh.speed,
              24
            );
            veh.x = pos.x;
            veh.y = pos.y;
            c.vx = veh.x - c.x;
            c.vy = veh.y - c.y;
            c.x = veh.x;
            c.y = veh.y;
            c.angle = veh.angle;

            if (veh.speed > 4.2) {
              for (const bot of this.combatants) {
                if (bot.alive && this.isEnemy(c, bot) && Math.hypot(bot.x - veh.x, bot.y - veh.y) < 34) {
                  this.applyDamage(bot, 110, c.id, false);
                  sound.playExplosion();
                }
              }
            }
          }
        } else {
          if (len > 0.05) {
            const nx = this.moveInput.x / Math.max(1, len);
            const ny = this.moveInput.y / Math.max(1, len);
            const pos = this.resolveObstacleCollision(c.x + nx * speed, c.y + ny * speed, 16);
            c.vx = pos.x - c.x;
            c.vy = pos.y - c.y;
            c.x = pos.x;
            c.y = pos.y;
            if (!this.aimInput.firing && Math.hypot(this.aimInput.x, this.aimInput.y) < 0.1) {
              c.angle = Math.atan2(ny, nx);
            }
          } else {
            c.vx = 0;
            c.vy = 0;
          }
          if (Math.hypot(this.aimInput.x, this.aimInput.y) > 0.1) {
            c.angle = Math.atan2(this.aimInput.y, this.aimInput.x);
          }
          if (this.aimInput.firing) {
            this.tryShoot(c, now);
          }
        }
      } else if (c.playerIndex === 2) {
        // Player 2 Controls (Arrow keys + Enter)
        const len2 = Math.hypot(this.p2MoveInput.x, this.p2MoveInput.y);
        if (len2 > 0.05) {
          const nx = this.p2MoveInput.x / Math.max(1, len2);
          const ny = this.p2MoveInput.y / Math.max(1, len2);
          const pos = this.resolveObstacleCollision(c.x + nx * speed, c.y + ny * speed, 16);
          c.vx = pos.x - c.x;
          c.vy = pos.y - c.y;
          c.x = pos.x;
          c.y = pos.y;
          c.angle = Math.atan2(ny, nx);
        } else {
          c.vx = 0;
          c.vy = 0;
        }
        if (this.p2MoveInput.firing) {
          this.tryShoot(c, now);
        }
      } else {
        this.updateBot(c, now, speed);
      }

      if (applyZoneTick) {
        const distToCenter = Math.hypot(c.x - this.zoneCenter.x, c.y - this.zoneCenter.y);
        if (distToCenter > this.zoneRadius) {
          this.applyDamage(c, 6, 'ZONE');
        }
      }

      for (const sd of this.supplyDrops) {
        if (!sd.opened && sd.altitude === 0 && Math.hypot(c.x - sd.x, c.y - sd.y) < 36) {
          sd.opened = true;
          c.weapon = Math.random() < 0.5 ? WEAPONS.RPG : WEAPONS.SNIPER;
          c.ammo = c.weapon.magSize;
          c.armor = c.maxArmor;
          c.medkits += 2;
          if (c.isPlayer) {
            sound.playPickup();
            this.triggerBanner(`SUPPLY CRATE: ${c.weapon.name} + LV3 ARMOR!`, 2200);
          }
        }
      }

      if (!(c.isPlayer && now < this.parachuteUntil)) {
        for (let i = this.loot.length - 1; i >= 0; i--) {
          const item = this.loot[i];
          if (Math.hypot(c.x - item.x, c.y - item.y) < 30) {
            if (item.kind === 'WEAPON' && item.weaponType) {
              c.weapon = WEAPONS[item.weaponType];
              c.ammo = c.weapon.magSize;
              c.reloadingUntil = 0;
            } else if (item.kind === 'MEDKIT') {
              c.medkits += 1;
            } else if (item.kind === 'ARMOR') {
              c.armor = c.maxArmor;
            } else if (item.kind === 'GRENADE') {
              c.grenades += 1;
            }
            if (c.isPlayer) sound.playPickup();
            this.loot.splice(i, 1);
          }
        }
      }
    }

    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.x += b.vx;
      b.y += b.vy;
      b.life -= 1;

      let hitWall = false;
      for (const obs of this.obstacles) {
        if (obs.kind === 'TREE') continue;
        if (b.x >= obs.x && b.x <= obs.x + obs.w && b.y >= obs.y && b.y <= obs.y + obs.h) {
          hitWall = true;
          break;
        }
      }

      if (hitWall || b.life <= 0) {
        if (b.explosive) this.detonateRocket(b.x, b.y, b);
        this.bullets.splice(i, 1);
        continue;
      }

      for (const target of this.combatants) {
        if (!target.alive || !this.isEnemy(b, target)) continue;
        if (Math.hypot(b.x - target.x, b.y - target.y) < 18) {
          if (b.explosive) {
            this.detonateRocket(b.x, b.y, b);
          } else {
            this.applyDamage(target, b.damage, b.ownerId, Boolean(b.isHeadshot));
          }
          this.bullets.splice(i, 1);
          break;
        }
      }
    }

    for (let i = this.grenades.length - 1; i >= 0; i--) {
      const g = this.grenades[i];
      g.x += g.vx;
      g.y += g.vy;
      g.vx *= 0.92;
      g.vy *= 0.92;
      if (now >= g.explodeAt) {
        sound.playExplosion();
        for (const target of this.combatants) {
          if (!target.alive || !this.isEnemy(g, target)) continue;
          const dist = Math.hypot(g.x - target.x, g.y - target.y);
          if (dist < 135) {
            const dmg = Math.round(95 * (1 - dist / 135));
            this.applyDamage(target, dmg, g.ownerId);
          }
        }
        this.grenades.splice(i, 1);
      }
    }

    this.muzzleFlashes = this.muzzleFlashes.filter((m) => m.expiresAt > now);

    const p1 = this.getPlayer();
    const p2 = this.getPlayer2();
    if (this.mode === 'SQUAD_4V4') {
      const blueAlive = this.combatants.filter((c) => c.alive && c.team === 'BLUE').length;
      const redAlive = this.combatants.filter((c) => c.alive && c.team === 'RED').length;
      if (blueAlive === 0 || redAlive === 0) {
        this.phase = 'GAMEOVER';
        const won = blueAlive > 0;
        const earned = (p1?.kills || 0) * 35 + (won ? 100 : 25);
        this.coins += earned;
        localStorage.setItem('br_coins', String(this.coins));
      }
    } else if (this.mode === 'DUO_2P') {
      const humansAlive = Boolean(p1?.alive || p2?.alive);
      const botsAlive = this.combatants.filter((c) => c.alive && !c.isPlayer).length;
      if (!humansAlive || botsAlive === 0) {
        this.phase = 'GAMEOVER';
        const totalKills = (p1?.kills || 0) + (p2?.kills || 0);
        const earned = totalKills * 35 + (humansAlive ? 150 : 30);
        this.coins += earned;
        localStorage.setItem('br_coins', String(this.coins));
      }
    } else {
      const aliveList = this.combatants.filter((c) => c.alive);
      if (!p1?.alive || aliveList.length <= 1) {
        this.phase = 'GAMEOVER';
        const earned = (p1?.kills || 0) * 35 + (p1?.alive ? 120 : 25);
        this.coins += earned;
        localStorage.setItem('br_coins', String(this.coins));
      }
    }
  }

  private updateBot(bot: Combatant, now: number, speed: number) {
    if (bot.hp < 45 && bot.medkits > 0) this.useMedkit(bot);

    let nearestEnemy: Combatant | null = null;
    let nearestDist = 460;
    for (const other of this.combatants) {
      if (!other.alive || !this.isEnemy(bot, other)) continue;
      const isCamo = other.skill === 'CAMO' && other.skillActiveUntil > now;
      const d = Math.hypot(other.x - bot.x, other.y - bot.y);
      if (isCamo && d > 95) continue;
      if (d < nearestDist) {
        nearestDist = d;
        nearestEnemy = other;
      }
    }

    const distToZone = Math.hypot(bot.x - this.zoneCenter.x, bot.y - this.zoneCenter.y);
    if (distToZone > this.zoneRadius - 60) {
      bot.aiMoveAngle = Math.atan2(this.zoneCenter.y - bot.y, this.zoneCenter.x - bot.x);
    } else if (nearestEnemy) {
      bot.angle = Math.atan2(nearestEnemy.y - bot.y, nearestEnemy.x - bot.x);
      if (bot.hp < 55) this.activateSkill(bot, now);
      bot.aiMoveAngle = nearestDist > 165 ? bot.angle : bot.angle + Math.PI / 2;
      this.tryShoot(bot, now);
    } else if (now > (bot.aiNextDecisionAt || 0)) {
      bot.aiMoveAngle = Math.random() * Math.PI * 2;
      bot.aiNextDecisionAt = now + 1500 + Math.random() * 2000;
      bot.angle = bot.aiMoveAngle;
    }

    const moveAngle = bot.aiMoveAngle || 0;
    const pos = this.resolveObstacleCollision(
      bot.x + Math.cos(moveAngle) * (speed * 0.82),
      bot.y + Math.sin(moveAngle) * (speed * 0.82),
      16
    );
    bot.vx = pos.x - bot.x;
    bot.vy = pos.y - bot.y;
    bot.x = pos.x;
    bot.y = pos.y;
  }

  private buildArticulatedHumanMesh(c: Combatant, now: number): THREE.Group {
    const human = new THREE.Group();
    human.position.set(c.x, 0, c.y);
    human.rotation.y = -c.angle;

    const isMoving = Math.hypot(c.vx, c.vy) > 0.25;
    const stride = isMoving ? Math.sin(now / 85) * 0.55 : 0;

    const shirtColor =
      c.playerIndex === 1
        ? SKIN_COLORS[this.equippedSkin].hex
        : c.playerIndex === 2
        ? 0x22c55e
        : c.team === 'BLUE'
        ? 0x2563eb
        : 0xdc2626;

    const skinMat = new THREE.MeshLambertMaterial({ color: 0xf1c27d });
    const shirtMat = new THREE.MeshLambertMaterial({ color: shirtColor });
    const vestMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
    const pantsMat = new THREE.MeshLambertMaterial({ color: 0x334155 });
    const helmetMat = new THREE.MeshLambertMaterial({ color: c.team === 'BLUE' || c.isPlayer ? 0x1d4ed8 : 0x7f1d1d });

    const legGeo = new THREE.BoxGeometry(5.5, 14, 6);
    const leftLeg = new THREE.Mesh(legGeo, pantsMat);
    leftLeg.position.set(0, 7, -4.5);
    leftLeg.rotation.z = stride;

    const rightLeg = new THREE.Mesh(legGeo, pantsMat);
    rightLeg.position.set(0, 7, 4.5);
    rightLeg.rotation.z = -stride;

    const torso = new THREE.Mesh(new THREE.BoxGeometry(10, 16, 15), shirtMat);
    torso.position.set(0, 21, 0);

    const vest = new THREE.Mesh(new THREE.BoxGeometry(11.5, 12, 16), vestMat);
    vest.position.set(0.5, 22, 0);

    const pack = new THREE.Mesh(new THREE.BoxGeometry(6, 13, 12), vestMat);
    pack.position.set(-7.5, 22, 0);

    const head = new THREE.Mesh(new THREE.SphereGeometry(6.2, 12, 12), skinMat);
    head.position.set(0, 34.5, 0);

    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(6.8, 12, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
      helmetMat
    );
    helmet.position.set(0, 35, 0);

    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(3, 2.5, 9),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    visor.position.set(5.5, 34.2, 0);

    const leftArm = new THREE.Mesh(new THREE.BoxGeometry(13, 4.5, 4.5), skinMat);
    leftArm.position.set(7, 24, -8);
    leftArm.rotation.y = -0.25;

    const rightArm = new THREE.Mesh(new THREE.BoxGeometry(13, 4.5, 4.5), skinMat);
    rightArm.position.set(7, 24, 8);
    rightArm.rotation.y = 0.25;

    const rifle = new THREE.Mesh(
      new THREE.BoxGeometry(c.weapon.explosive ? 30 : 24, c.weapon.explosive ? 6 : 4, 4),
      new THREE.MeshLambertMaterial({ color: c.weapon.explosive ? 0x15803d : 0x0f172a })
    );
    rifle.position.set(14, 24, 3);

    human.add(leftLeg, rightLeg, torso, vest, pack, head, helmet, visor, leftArm, rightArm, rifle);
    return human;
  }

  render3D(width: number, height: number, now: number) {
    if (!this.renderer) return;
    if (this.renderer.domElement.width !== width || this.renderer.domElement.height !== height) {
      this.renderer.setSize(width, height);
    }

    const p1 = this.getPlayer();
    const p2 = this.getPlayer2();
    const focus = p1?.alive ? p1 : p2 || p1;
    if (!focus) return;

    while (this.dynamicGroup.children.length > 0) {
      this.dynamicGroup.remove(this.dynamicGroup.children[0]);
    }

    if (this.zoneRingMesh) {
      this.zoneRingMesh.position.set(this.zoneCenter.x, 6, this.zoneCenter.y);
      this.zoneRingMesh.scale.set(this.zoneRadius, 1, this.zoneRadius);
    }

    for (const v of this.vehicles) {
      const carGroup = new THREE.Group();
      carGroup.position.set(v.x, 12, v.y);
      carGroup.rotation.y = -v.angle;

      const body = new THREE.Mesh(
        new THREE.BoxGeometry(46, 16, 26),
        new THREE.MeshLambertMaterial({ color: v.kind === 'JEEP' ? 0x15803d : 0xf59e0b })
      );
      const cabin = new THREE.Mesh(
        new THREE.BoxGeometry(22, 12, 22),
        new THREE.MeshLambertMaterial({ color: 0x1e293b })
      );
      cabin.position.set(-4, 12, 0);
      carGroup.add(body, cabin);
      this.dynamicGroup.add(carGroup);
    }

    for (const sd of this.supplyDrops) {
      if (sd.opened) continue;
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(30, 30, 30),
        new THREE.MeshLambertMaterial({ color: 0xef4444 })
      );
      box.position.set(sd.x, 15 + sd.altitude, sd.y);
      this.dynamicGroup.add(box);
    }

    for (const item of this.loot) {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(14, 14, 14),
        new THREE.MeshLambertMaterial({ color: item.color })
      );
      mesh.position.set(item.x, 10 + Math.sin(now / 200) * 3, item.y);
      mesh.rotation.y = now / 400;
      this.dynamicGroup.add(mesh);
    }

    if (this.phase === 'PLAYING') {
      for (const c of this.combatants) {
        if (!c.alive || c.inVehicleId) continue;
        const isCamo = c.skill === 'CAMO' && c.skillActiveUntil > now;
        const isShield = c.skill === 'SHIELD' && c.skillActiveUntil > now;
        const isAura = c.skill === 'AURA' && c.skillActiveUntil > now;

        if (isCamo) {
          const bush = new THREE.Mesh(
            new THREE.SphereGeometry(20, 10, 10),
            new THREE.MeshLambertMaterial({ color: 0x166534 })
          );
          bush.position.set(c.x, 16, c.y);
          this.dynamicGroup.add(bush);
        } else {
          const humanMesh = this.buildArticulatedHumanMesh(c, now);
          this.dynamicGroup.add(humanMesh);
        }

        if (isShield) {
          const dome = new THREE.Mesh(
            new THREE.SphereGeometry(28, 16, 16),
            new THREE.MeshBasicMaterial({ color: 0x38bdf8, wireframe: true })
          );
          dome.position.set(c.x, 20, c.y);
          this.dynamicGroup.add(dome);
        }

        if (isAura) {
          const auraRing = new THREE.Mesh(
            new THREE.RingGeometry(45, 52, 24),
            new THREE.MeshBasicMaterial({ color: 0x10b981, side: THREE.DoubleSide })
          );
          auraRing.rotation.x = -Math.PI / 2;
          auraRing.position.set(c.x, 4, c.y);
          this.dynamicGroup.add(auraRing);
        }
      }
    }

    for (const mf of this.muzzleFlashes) {
      const flash = new THREE.Mesh(
        new THREE.SphereGeometry(9, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xfef08a })
      );
      flash.position.set(mf.x, 24, mf.y);
      this.dynamicGroup.add(flash);
    }

    for (const b of this.bullets) {
      const bMesh = new THREE.Mesh(
        new THREE.SphereGeometry(b.explosive ? 7 : 4, 6, 6),
        new THREE.Mesh
        new THREE.MeshBasicMaterial({ color: b.color })
      );
      bMesh.position.set(b.x, 24, b.y);
      this.dynamicGroup.add(bMesh);
    }

    for (const g of this.grenades) {
      const gMesh = new THREE.Mesh(
        new THREE.SphereGeometry(6, 8, 8),
        new THREE.MeshLambertMaterial({ color: 0xf97316 })
      );
      gMesh.position.set(g.x, 12, g.y);
      this.dynamicGroup.add(gMesh);
    }

    if (this.phase === 'AIRDROP') {
      const plane = new THREE.Group();
      plane.position.set(this.planeX, 180, this.planeY);
      const fuse = new THREE.Mesh(
        new THREE.BoxGeometry(90, 20, 22),
        new THREE.MeshLambertMaterial({ color: 0xe2e8f0 })
      );
      const wing = new THREE.Mesh(
        new THREE.BoxGeometry(24, 4, 120),
        new THREE.MeshLambertMaterial({ color: 0x94a3b8 })
      );
      plane.add(fuse, wing);
      this.dynamicGroup.add(plane);
    }

    let targetX = focus.x;
    let targetY = focus.y;
    let extraZoom = 0;
    if (p1?.alive && p2?.alive) {
      targetX = (p1.x + p2.x) / 2;
      targetY = (p1.y + p2.y) / 2;
      extraZoom = Math.min(260, Math.hypot(p1.x - p2.x, p1.y - p2.y) * 0.55);
    }

    const camHeight = (this.scopeZoom ? 340 : 205) + extraZoom;
    const camBack = (this.scopeZoom ? 250 : 170) + extraZoom * 0.7;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.camera.position.set(targetX, camHeight, targetY + camBack);
    this.camera.lookAt(targetX, 22, targetY);

    this.renderer.render(this.scene, this.camera);
  }

  getHudSnapshot(now: number): HudSnapshot {
    const p1 = this.getPlayer();
    const p2 = this.getPlayer2();
    const aliveCount = this.combatants.filter((c) => c.alive).length;
    const blueAlive = this.combatants.filter((c) => c.alive && c.team === 'BLUE').length;
    const redAlive = this.combatants.filter((c) => c.alive && c.team === 'RED').length;
    const nearVehicle = Boolean(
      p1 &&
        !p1.inVehicleId &&
        this.vehicles.some((v) => !v.driverId && v.hp > 0 && Math.hypot(v.x - p1.x, v.y - p1.y) < 58)
    );

    return {
      phase: this.phase,
      mode: this.mode,
      mapId: this.mapId,
      hp: Math.ceil(p1?.hp || 0),
      maxHp: p1?.maxHp || 100,
      armor: Math.ceil(p1?.armor || 0),
      p2Hp: Math.ceil(p2?.hp || 0),
      weaponName: p1?.weapon.name || 'M416 AR',
      ammo: p1?.ammo || 0,
      maxAmmo: p1?.weapon.magSize || 30,
      reloading: (p1?.reloadingUntil || 0) > now,
      medkits: p1?.medkits || 0,
      grenades: p1?.grenades || 0,
      aliveCount,
      totalCount: this.combatants.length,
      blueAlive,
      redAlive,
      kills: (p1?.kills || 0) + (p2?.kills || 0),
      rank: p1?.alive || p2?.alive ? 1 : aliveCount + 1,
      skill: p1?.skill || this.selectedSkill,
      skillReadyIn: Math.max(0, Math.ceil(((p1?.skillCooldownUntil || 0) - now) / 1000)),
      skillActive: (p1?.skillActiveUntil || 0) > now,
      zoneRadius: Math.round(this.zoneRadius),
      killFeed: [...this.killFeed],
      coins: this.coins,
      inVehicle: Boolean(p1?.inVehicleId),
      nearVehicle,
      bannerText: now < this.bannerUntil ? this.bannerText : '',
      unlockedSkins: [...this.unlockedSkins],
      equippedSkin: this.equippedSkin,
    };
  }
}
