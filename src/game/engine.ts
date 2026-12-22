import * as THREE from 'three';
import Peer, { DataConnection } from 'peerjs';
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

export const MAP_THEMES: Record<
  MapId,
  { name: string; sky: number; beach: number; ground: number; road: number; treeLeaf: number }
> = {
  ISLAND: {
    name: 'Erangel Island',
    sky: 0x0284c7,
    beach: 0xfde68a,
    ground: 0x3f6212,
    road: 0x57534e,
    treeLeaf: 0x15803d,
  },
  DESERT: {
    name: 'Miramar Desert',
    sky: 0xd97706,
    beach: 0xb45309,
    ground: 0xd97706,
    road: 0x44403c,
    treeLeaf: 0x4d7c0f,
  },
  SNOW: {
    name: 'Bermuda Snow',
    sky: 0x38bdf8,
    beach: 0x94a3b8,
    ground: 0xe2e8f0,
    road: 0x475569,
    treeLeaf: 0x0f766e,
  },
};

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
    fireRateMs: 140,
    bulletSpeed: 19,
    spread: 0.05,
    pellets: 1,
    magSize: 30,
    reloadMs: 1700,
    range: 56,
    color: '#fbbf24',
  },
  AK47: {
    type: 'AK47',
    name: 'AKM Heavy',
    damage: 29,
    fireRateMs: 175,
    bulletSpeed: 19,
    spread: 0.08,
    pellets: 1,
    magSize: 30,
    reloadMs: 1850,
    range: 58,
    color: '#f97316',
  },
  LMG: {
    type: 'LMG',
    name: 'M249 LMG',
    damage: 20,
    fireRateMs: 105,
    bulletSpeed: 18,
    spread: 0.09,
    pellets: 1,
    magSize: 75,
    reloadMs: 2600,
    range: 60,
    color: '#22c55e',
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
    range: 80,
    color: '#c084fc',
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
  scopeZoom = false;
  bannerText = '';
  bannerUntil = 0;

  coins = Number(localStorage.getItem('br_coins') || '0');
  unlockedSkins: SkinId[] = JSON.parse(localStorage.getItem('br_skins') || '["DEFAULT"]');
  equippedSkin: SkinId = (localStorage.getItem('br_equipped_skin') as SkinId) || 'DEFAULT';

  // Zero-Server Peer-to-Peer Multiplayer
  private peer: Peer | null = null;
  private connections: Map<string, DataConnection> = new Map();
  roomCode = '';
  mpStatus = 'Offline Solo Ready';
  private lastNetSyncAt = 0;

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

  // Create a 4-letter Room Code for Friends to Join
  hostRoom() {
    if (this.peer) this.peer.destroy();
    const code = Math.random().toString(36).substring(2, 6).toUpperCase();
    this.roomCode = code;
    this.mpStatus = 'Creating Room...';
    const peer = new Peer(`apex-br-${code}`);
    this.peer = peer;

    peer.on('open', () => {
      this.mpStatus = `Room ${code} Open! Share code with friends.`;
    });

    peer.on('connection', (conn) => {
      this.setupConnection(conn);
    });

    peer.on('error', () => {
      this.mpStatus = 'Offline Mode (No Internet for Room)';
    });
  }

  joinRoom(codeInput: string) {
    const clean = codeInput.trim().toUpperCase();
    if (!clean) return;
    if (this.peer) this.peer.destroy();
    this.roomCode = clean;
    this.mpStatus = `Joining ${clean}...`;

    const peer = new Peer();
    this.peer = peer;

    peer.on('open', () => {
      const conn = peer.connect(`apex-br-${clean}`);
      this.setupConnection(conn);
    });

    peer.on('error', () => {
      this.mpStatus = `Could not reach Room ${clean}`;
    });
  }

  private setupConnection(conn: DataConnection) {
    conn.on('open', () => {
      this.connections.set(conn.peer, conn);
      this.mpStatus = `Connected (${this.connections.size} Friend${this.connections.size > 1 ? 's' : ''})`;
      sound.playPickup();
      if (this.phase === 'PLAYING') {
        conn.send({ type: 'START', mode: this.mode, mapId: this.mapId });
      }
    });

    conn.on('data', (raw: unknown) => {
      const msg = raw as Record<string, unknown>;
      if (msg.type === 'START') {
        this.startMatch(this.selectedSkill, msg.mode as GameMode, msg.mapId as MapId, true);
      } else if (msg.type === 'STATE') {
        this.handleRemotePlayerState(conn.peer, msg);
      } else if (msg.type === 'SHOOT') {
        this.handleRemoteShoot(conn.peer, msg);
      }
    });

    conn.on('close', () => {
      this.connections.delete(conn.peer);
      this.combatants = this.combatants.filter((c) => c.id !== `remote_${conn.peer}`);
      this.mpStatus = `Connected (${this.connections.size} Friend${this.connections.size === 1 ? '' : 's'})`;
    });
  }

  private broadcast(payload: unknown) {
    this.connections.forEach((conn) => {
      if (conn.open) conn.send(payload);
    });
  }

  private handleRemotePlayerState(peerId: string, msg: Record<string, unknown>) {
    const remoteId = `remote_${peerId}`;
    let friend = this.combatants.find((c) => c.id === remoteId);
    if (!friend) {
      friend = {
        id: remoteId,
        name: `Friend_${peerId.slice(-3).toUpperCase()}`,
        team: this.mode === 'SQUAD_4V4' ? 'BLUE' : 'SOLO',
        isPlayer: false,
        isRemoteHuman: true,
        x: Number(msg.x) || 1000,
        y: Number(msg.y) || 1000,
        vx: 0,
        vy: 0,
        angle: Number(msg.angle) || 0,
        hp: Number(msg.hp) || 100,
        maxHp: 100,
        armor: Number(msg.armor) || 0,
        maxArmor: 100,
        slots: [WEAPONS.AR, WEAPONS.SMG],
        activeSlot: 0,
        weapon: WEAPONS.AR,
        ammo: 30,
        reloadingUntil: 0,
        lastShotAt: 0,
        medkits: 1,
        grenades: 1,
        skill: (msg.skill as SkillType) || 'SHIELD',
        skillActiveUntil: 0,
        skillCooldownUntil: 0,
        kills: 0,
        alive: Boolean(msg.alive ?? true),
        color: '#06b6d4',
        inVehicleId: null,
      };
      this.combatants.push(friend);
      this.triggerBanner(`${friend.name} JOINED BATTLE!`, 2000);
    }
    friend.x = Number(msg.x);
    friend.y = Number(msg.y);
    friend.angle = Number(msg.angle);
    friend.hp = Number(msg.hp);
    friend.alive = Boolean(msg.alive);
  }

  private handleRemoteShoot(peerId: string, msg: Record<string, unknown>) {
    const remoteId = `remote_${peerId}`;
    const friend = this.combatants.find((c) => c.id === remoteId);
    if (!friend || !friend.alive) return;
    const ang = Number(msg.angle) || 0;
    this.bullets.push({
      id: `rb_${performance.now()}_${Math.random()}`,
      ownerId: remoteId,
      team: friend.team,
      x: friend.x + Math.cos(ang) * 26,
      y: friend.y + Math.sin(ang) * 26,
      vx: Math.cos(ang) * 19,
      vy: Math.sin(ang) * 19,
      damage: 21,
      life: 55,
      color: '#06b6d4',
    });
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

  switchWeaponSlot(c: Combatant) {
    if (!c.alive) return;
    c.activeSlot = c.activeSlot === 0 ? 1 : 0;
    c.weapon = c.slots[c.activeSlot];
    c.ammo = c.weapon.magSize;
    c.reloadingUntil = 0;
    if (c.isPlayer) {
      sound.playPickup();
      this.triggerBanner(`EQUIPPED: ${c.weapon.name}`, 1000);
    }
  }

  private generateMap(mode: GameMode, mapId: MapId) {
    this.mapId = mapId;
    const theme = MAP_THEMES[mapId];
    this.scene.background = new THREE.Color(theme.sky);
    this.scene.fog = new THREE.FogExp2(theme.sky, 0.00034);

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
      const landmarks =
        mapId === 'DESERT'
          ? [
              { x: 460, y: 460, w: 240, h: 150 },
              { x: 1680, y: 480, w: 230, h: 160 },
              { x: 1080, y: 1080, w: 220, h: 220 },
              { x: 500, y: 1700, w: 230, h: 150 },
              { x: 1680, y: 1680, w: 220, h: 160 },
            ]
          : mapId === 'SNOW'
          ? [
              { x: 600, y: 520, w: 190, h: 140 },
              { x: 1580, y: 540, w: 210, h: 140 },
              { x: 1120, y: 1120, w: 180, h: 180 },
              { x: 620, y: 1640, w: 190, h: 140 },
              { x: 1600, y: 1640, w: 190, h: 150 },
            ]
          : [
              { x: 520, y: 520, w: 210, h: 140 },
              { x: 1640, y: 520, w: 220, h: 150 },
              { x: 1100, y: 1100, w: 190, h: 190 },
              { x: 560, y: 1680, w: 210, h: 140 },
              { x: 1660, y: 1660, w: 200, h: 160 },
            ];
      landmarks.forEach((b) => this.obstacles.push({ ...b, kind: 'BUILDING' }));

      for (let i = 0; i < 52; i++) {
        const x = 180 + Math.random() * (MAP_SIZE - 360);
        const y = 180 + Math.random() * (MAP_SIZE - 360);
        const isTree = i % 2 === 0;
        this.obstacles.push({
          x,
          y,
          w: isTree ? 54 : 68,
          h: isTree ? 54 : 50,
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

    const theme = MAP_THEMES[this.mapId];

    const beach = new THREE.Mesh(
      new THREE.BoxGeometry(MAP_SIZE - 60, 12, MAP_SIZE - 60),
      new THREE.MeshLambertMaterial({ color: theme.beach })
    );
    beach.position.set(MAP_SIZE / 2, -6, MAP_SIZE / 2);
    this.worldGroup.add(beach);

    const grass = new THREE.Mesh(
      new THREE.BoxGeometry(MAP_SIZE - 180, 14, MAP_SIZE - 180),
      new THREE.MeshLambertMaterial({ color: theme.ground })
    );
    grass.position.set(MAP_SIZE / 2, -4, MAP_SIZE / 2);
    this.worldGroup.add(grass);

    const roadMat = new THREE.MeshLambertMaterial({ color: theme.road });
    const roadH = new THREE.Mesh(new THREE.BoxGeometry(MAP_SIZE - 180, 15, 84), roadMat);
    roadH.position.set(MAP_SIZE / 2, -3.2, MAP_SIZE / 2);
    const roadV = new THREE.Mesh(new THREE.BoxGeometry(84, 15, MAP_SIZE - 180), roadMat);
    roadV.position.set(MAP_SIZE / 2, -3.2, MAP_SIZE / 2);
    this.worldGroup.add(roadH, roadV);

    const bldgMat = new THREE.MeshLambertMaterial({ color: this.mapId === 'DESERT' ? 0x92400e : 0x64748b });
    const roofMat = new THREE.MeshLambertMaterial({ color: this.mapId === 'SNOW' ? 0xf8fafc : 0x334155 });
    const crateMat = new THREE.MeshLambertMaterial({ color: 0xb45309 });
    const trunkMat = new THREE.MeshLambertMaterial({ color: 0x78350f });
    const leafMat = new THREE.MeshLambertMaterial({ color: theme.treeLeaf });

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

  startMatch(skill: SkillType, mode: GameMode = 'ROYALE', mapId: MapId = 'ISLAND', fromNetwork = false) {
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

    if (!fromNetwork && this.connections.size > 0) {
      this.broadcast({ type: 'START', mode, mapId });
    }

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
        x: 820,
        y: MAP_SIZE / 2,
        vx: 0,
        vy: 0,
        angle: 0,
        hp: 100,
        maxHp: 100,
        armor: 60,
        maxArmor: 100,
        slots: [WEAPONS.AK47, WEAPONS.SNIPER],
        activeSlot: 0,
        weapon: WEAPONS.AK47,
        ammo: WEAPONS.AK47.magSize,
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
        slots: [WEAPONS.AR, WEAPONS.SMG],
        activeSlot: 0,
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
        slots: [WEAPONS.AK47, WEAPONS.SHOTGUN],
        activeSlot: 0,
        weapon: i === 1 ? WEAPONS.SHOTGUN : WEAPONS.AK47,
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
      this.triggerBanner(`4V4 SQUAD CLASH (${MAP_THEMES[mapId].name.toUpperCase()})!`, 2500);
      return;
    }

    // 25-Player Battle Royale Mode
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

    const player: Combatant = {
      id: 'player',
      name: 'YOU',
      team: 'SOLO',
      isPlayer: true,
      x: this.planeX,
      y: this.planeY,
      vx: 0,
      vy: 0,
      angle: 0,
      hp: 100,
      maxHp: 100,
      armor: 30,
      maxArmor: 100,
      slots: [WEAPONS.SMG, WEAPONS.AR],
      activeSlot: 0,
      weapon: WEAPONS.SMG,
      ammo: WEAPONS.SMG.magSize,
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

    const bots: Combatant[] = Array.from({ length: TOTAL_BOTS }, (_, idx) => {
      const startWeapons: WeaponType[] = ['SMG', 'AR', 'AK47', 'SHOTGUN'];
      const w = WEAPONS[startWeapons[idx % startWeapons.length]];
      return {
        id: `bot_${idx}`,
        name: BOT_NAMES[idx % BOT_NAMES.length],
        team: 'SOLO',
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
        slots: [w, WEAPONS.SMG],
        activeSlot: 0,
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

    this.combatants = [player, ...bots];

    const weaponTypes: WeaponType[] = ['AR', 'AK47', 'LMG', 'SNIPER', 'SHOTGUN', 'SMG'];
    for (let i = 0; i < 78; i++) {
      const x = 180 + Math.random() * (MAP_SIZE - 360);
      const y = 180 + Math.random() * (MAP_SIZE - 360);
      const roll = i % 4;
      if (roll === 0) {
        const wt = weaponTypes[i % weaponTypes.length];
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
    const player = this.getPlayer();
    if (player) {
      player.x = this.planeX;
      player.y = this.planeY;
    }
    this.parachuteUntil = performance.now() + 2200;
    this.phase = 'PLAYING';
    sound.playPickup();
  }

  getPlayer(): Combatant | undefined {
    return this.combatants.find((c) => c.isPlayer);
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

    const isHeadshot = Math.random() < 0.22;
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
      });
    }

    if (c.isPlayer) {
      sound.playShot(c.weapon.type === 'SNIPER' ? 140 : 250);
      if (this.connections.size > 0) {
        this.broadcast({ type: 'SHOOT', angle: c.angle });
      }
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

    if (isHeadshot && attackerId === 'player') {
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

  update(now: number) {
    if (this.phase === 'LOBBY' || this.phase === 'GAMEOVER') return;

    if (this.phase === 'AIRDROP') {
      this.planeX += 5.5;
      const player = this.getPlayer();
      if (player) {
        player.x = this.planeX;
        player.y = this.planeY;
      }
      if (this.planeX >= MAP_SIZE - 220) {
        this.dropFromPlane();
      }
      return;
    }

    // Sync local player coordinates to connected friends at 20Hz
    if (this.connections.size > 0 && now - this.lastNetSyncAt > 50) {
      this.lastNetSyncAt = now;
      const p = this.getPlayer();
      if (p) {
        this.broadcast({
          type: 'STATE',
          x: p.x,
          y: p.y,
          angle: p.angle,
          hp: p.hp,
          alive: p.alive,
          skill: p.skill,
        });
      }
    }

    if (this.mode === 'ROYALE' && now >= this.nextAirdropAt && this.supplyDrops.length < 3) {
      this.nextAirdropAt = now + 26000;
      const dropX = this.zoneCenter.x + (Math.random() - 0.5) * this.zoneRadius;
      const dropY = this.zoneCenter.y + (Math.random() - 0.5) * this.zoneRadius;
      this.supplyDrops.push({ id: `sd_${now}`, x: dropX, y: dropY, altitude: 260, opened: false });
      this.triggerBanner('SUPPLY AIRDROP INCOMING!', 2400);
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
      if (!c.alive || c.isRemoteHuman) continue;

      if (c.reloadingUntil > 0 && now >= c.reloadingUntil) {
        c.ammo = c.weapon.magSize;
        c.reloadingUntil = 0;
      }

      const hasAura = c.skill === 'AURA' && c.skillActiveUntil > now;
      if (hasAura) c.hp = Math.min(c.maxHp, c.hp + 0.18);
      const speed = hasAura ? 4.4 : 3.5;

      if (c.isPlayer) {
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
          c.slots[c.activeSlot] = WEAPONS.SNIPER;
          c.weapon = WEAPONS.SNIPER;
          c.ammo = c.weapon.magSize;
          c.armor = c.maxArmor;
          c.medkits += 2;
          if (c.isPlayer) {
            sound.playPickup();
            this.triggerBanner('SUPPLY CRATE LOOTED: AWM SNIPER + LV3 ARMOR!', 2200);
          }
        }
      }

      if (!(c.isPlayer && now < this.parachuteUntil)) {
        for (let i = this.loot.length - 1; i >= 0; i--) {
          const item = this.loot[i];
          if (Math.hypot(c.x - item.x, c.y - item.y) < 30) {
            if (item.kind === 'WEAPON' && item.weaponType) {
              const picked = WEAPONS[item.weaponType];
              c.slots[c.activeSlot] = picked;
              c.weapon = picked;
              c.ammo = picked.magSize;
              c.reloadingUntil = 0;
              if (c.isPlayer) this.triggerBanner(`PICKED UP ${picked.name}`, 1000);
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
        this.bullets.splice(i, 1);
        continue;
      }

      for (const target of this.combatants) {
        if (!target.alive || !this.isEnemy(b, target)) continue;
        if (Math.hypot(b.x - target.x, b.y - target.y) < 18) {
          this.applyDamage(target, b.damage, b.ownerId, Boolean(b.isHeadshot));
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

    const player = this.getPlayer();
    if (this.mode === 'SQUAD_4V4') {
      const blueAlive = this.combatants.filter((c) => c.alive && c.team === 'BLUE').length;
      const redAlive = this.combatants.filter((c) => c.alive && c.team === 'RED').length;
      if (blueAlive === 0 || redAlive === 0) {
        this.phase = 'GAMEOVER';
        const won = blueAlive > 0;
        const earned = (player?.kills || 0) * 35 + (won ? 100 : 25);
        this.coins += earned;
        localStorage.setItem('br_coins', String(this.coins));
      }
    } else {
      const aliveList = this.combatants.filter((c) => c.alive);
      if (!player?.alive || aliveList.length <= 1) {
        this.phase = 'GAMEOVER';
        const earned = (player?.kills || 0) * 35 + (player?.alive ? 120 : 25);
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
      bot.
