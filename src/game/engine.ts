import * as THREE from 'three';
import {
  Bullet,
  Combatant,
  Grenade,
  HudSnapshot,
  LootItem,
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
    damage: 82,
    fireRateMs: 1100,
    bulletSpeed: 28,
    spread: 0.01,
    pellets: 1,
    magSize: 5,
    reloadMs: 2200,
    range: 78,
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
  selectedSkill: SkillType = 'SHIELD';
  combatants: Combatant[] = [];
  bullets: Bullet[] = [];
  grenades: Grenade[] = [];
  loot: LootItem[] = [];
  obstacles: Obstacle[] = [];
  vehicles: Vehicle[] = [];
  supplyDrops: SupplyDrop[] = [];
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

  // Three.js 3D Scene Objects
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera = new THREE.PerspectiveCamera(48, 1, 10, 3500);
  private worldGroup: THREE.Group = new THREE.Group();
  private dynamicGroup: THREE.Group = new THREE.Group();
  private zoneRingMesh: THREE.Mesh | null = null;

  constructor() {
    this.setupSceneLighting();
    this.generateMap();
  }

  private setupSceneLighting() {
    this.scene.background = new THREE.Color(0x0284c7);
    this.scene.fog = new THREE.FogExp2(0x0284c7, 0.00038);

    const hemi = new THREE.HemisphereLight(0xfef08a, 0x1e293b, 0.95);
    this.scene.add(hemi);

    const dir = new THREE.DirectionalLight(0xffffff, 1.15);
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

  private generateMap() {
    this.obstacles = [];
    const landmarks = [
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
    this.rebuildStatic3DWorld();
  }

  private rebuildStatic3DWorld() {
    while (this.worldGroup.children.length > 0) {
      this.worldGroup.remove(this.worldGroup.children[0]);
    }

    // Sandy Beach Base
    const beach = new THREE.Mesh(
      new THREE.BoxGeometry(MAP_SIZE - 60, 12, MAP_SIZE - 60),
      new THREE.MeshLambertMaterial({ color: 0xfde68a })
    );
    beach.position.set(MAP_SIZE / 2, -6, MAP_SIZE / 2);
    this.worldGroup.add(beach);

    // Lush 3D Island Terrain
    const grass = new THREE.Mesh(
      new THREE.BoxGeometry(MAP_SIZE - 180, 14, MAP_SIZE - 180),
      new THREE.MeshLambertMaterial({ color: 0x3f6212 })
    );
    grass.position.set(MAP_SIZE / 2, -4, MAP_SIZE / 2);
    this.worldGroup.add(grass);

    // Cross-island 3D Roads
    const roadMat = new THREE.MeshLambertMaterial({ color: 0x57534e });
    const roadH = new THREE.Mesh(new THREE.BoxGeometry(MAP_SIZE - 180, 15, 84), roadMat);
    roadH.position.set(MAP_SIZE / 2, -3.2, MAP_SIZE / 2);
    const roadV = new THREE.Mesh(new THREE.BoxGeometry(84, 15, MAP_SIZE - 180), roadMat);
    roadV.position.set(MAP_SIZE / 2, -3.2, MAP_SIZE / 2);
    this.worldGroup.add(roadH, roadV);

    // 3D Buildings, Crates, and Trees
    const bldgMat = new THREE.MeshLambertMaterial({ color: 0x64748b });
    const roofMat = new THREE.MeshLambertMaterial({ color: 0x334155 });
    const crateMat = new THREE.MeshLambertMaterial({ color: 0xb45309 });
    const trunkMat = new THREE.MeshLambertMaterial({ color: 0x78350f });
    const leafMat = new THREE.MeshLambertMaterial({ color: 0x15803d });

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

    // 3D Shrinking Safe Zone Ring
    const ringGeo = new THREE.RingGeometry(0.985, 1.0, 64);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide });
    this.zoneRingMesh = new THREE.Mesh(ringGeo, ringMat);
    this.zoneRingMesh.position.y = 6;
    this.worldGroup.add(this.zoneRingMesh);
  }

  startMatch(skill: SkillType) {
    this.selectedSkill = skill;
    this.generateMap();
    this.bullets = [];
    this.grenades = [];
    this.loot = [];
    this.supplyDrops = [];
    this.killFeed = [];
    this.scopeZoom = false;

    this.planeX = 140;
    this.planeY = 360 + Math.random() * (MAP_SIZE - 720);
    this.nextAirdropAt = performance.now() + 18000;
    this.zoneCenter = {
      x: MAP_SIZE * (0.38 + Math.random() * 0.24),
      y: MAP_SIZE * (0.38 + Math.random() * 0.24),
    };
    this.zoneRadius = MAP_SIZE * 0.72;

    // Spawn 6 Driveable Vehicles along the roads
    this.vehicles = [
      { id: 'v_1', kind: 'JEEP', x: 450, y: MAP_SIZE / 2 - 18, angle: 0, speed: 0, hp: 220, maxHp: 220, driverId: null },
      { id: 'v_2', kind: 'BUGGY', x: 1850, y: MAP_SIZE / 2 + 18, angle: Math.PI, speed: 0, hp: 160, maxHp: 160, driverId: null },
      { id: 'v_3', kind: 'JEEP', x: MAP_SIZE / 2 - 18, y: 450, angle: Math.PI / 2, speed: 0, hp: 220, maxHp: 220, driverId: null },
      { id: 'v_4', kind: 'BUGGY', x: MAP_SIZE / 2 + 18, y: 1850, angle: -Math.PI / 2, speed: 0, hp: 160, maxHp: 160, driverId: null },
      { id: 'v_5', kind: 'JEEP', x: 820, y: 820, angle: 0.5, speed: 0, hp: 220, maxHp: 220, driverId: null },
      { id: 'v_6', kind: 'BUGGY', x: 1550, y: 1550, angle: 2.2, speed: 0, hp: 160, maxHp: 160, driverId: null },
    ];

    const player: Combatant = {
      id: 'player',
      name: 'YOU',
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

    const skills: SkillType[] = ['SHIELD', 'AURA', 'CAMO'];
    const bots: Combatant[] = Array.from({ length: TOTAL_BOTS }, (_, idx) => {
      const startWeapons: WeaponType[] = ['SMG', 'AR', 'SHOTGUN'];
      const w = WEAPONS[startWeapons[idx % startWeapons.length]];
      return {
        id: `bot_${idx}`,
        name: BOT_NAMES[idx % BOT_NAMES.length],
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

    this.combatants = [player, ...bots];

    const weaponTypes: WeaponType[] = ['AR', 'SNIPER', 'SHOTGUN', 'SMG'];
    for (let i = 0; i < 72; i++) {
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

    const isHeadshot = Math.random() < 0.22;
    const dmg = isHeadshot ? Math.round(c.weapon.damage * 1.75) : c.weapon.damage;

    for (let p = 0; p < c.weapon.pellets; p++) {
      const spreadOffset = (Math.random() - 0.5) * c.weapon.spread;
      const fireAngle = c.angle + spreadOffset;
      this.bullets.push({
        id: `b_${now}_${Math.random()}`,
        ownerId: c.id,
        x: c.x + Math.cos(fireAngle) * 24,
        y: c.y + Math.sin(fireAngle) * 24,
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

    // Spawn Supply Airdrop Crate periodically
    if (now >= this.nextAirdropAt && this.supplyDrops.length < 3) {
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
      this.zoneRadius -= 0.14;
    }

    const applyZoneTick = now - this.lastZoneDamageAt > 1000;
    if (applyZoneTick) this.lastZoneDamageAt = now;

    // Update Combatants & Vehicles
    for (const c of this.combatants) {
      if (!c.alive) continue;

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
              const targetAng = Math.atan2(this.moveInput.y, this.moveInput.x);
              veh.angle = targetAng;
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
            c.x = veh.x;
            c.y = veh.y;
            c.angle = veh.angle;

            // Roadkill check against bots
            if (veh.speed > 4.2) {
              for (const bot of this.combatants) {
                if (bot.alive && bot.id !== c.id && Math.hypot(bot.x - veh.x, bot.y - veh.y) < 34) {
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
            c.x = pos.x;
            c.y = pos.y;
            if (!this.aimInput.firing && Math.hypot(this.aimInput.x, this.aimInput.y) < 0.1) {
              c.angle = Math.atan2(ny, nx);
            }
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

      // Open Supply Airdrop Crate
      for (const sd of this.supplyDrops) {
        if (!sd.opened && sd.altitude === 0 && Math.hypot(c.x - sd.x, c.y - sd.y) < 36) {
          sd.opened = true;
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

      // Ground Loot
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

    // Bullets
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
        if (!target.alive || target.id === b.ownerId) continue;
        if (Math.hypot(b.x - target.x, b.y - target.y) < 18) {
          this.applyDamage(target, b.damage, b.ownerId, Boolean(b.isHeadshot));
          this.bullets.splice(i, 1);
          break;
        }
      }
    }

    // Grenades
    for (let i = this.grenades.length - 1; i >= 0; i--) {
      const g = this.grenades[i];
      g.x += g.vx;
      g.y += g.vy;
      g.vx *= 0.92;
      g.vy *= 0.92;
      if (now >= g.explodeAt) {
        sound.playExplosion();
        for (const target of this.combatants) {
          if (!target.alive) continue;
          const dist = Math.hypot(g.x - target.x, g.y - target.y);
          if (dist < 135) {
            const dmg = Math.round(95 * (1 - dist / 135));
            this.applyDamage(target, dmg, g.ownerId);
          }
        }
        this.grenades.splice(i, 1);
      }
    }

    const player = this.getPlayer();
    const aliveList = this.combatants.filter((c) => c.alive);
    if (!player?.alive || aliveList.length <= 1) {
      this.phase = 'GAMEOVER';
      const earned = (player?.kills || 0) * 35 + (player?.alive ? 120 : 25);
      this.coins += earned;
      localStorage.setItem('br_coins', String(this.coins));
    }
  }

  private updateBot(bot: Combatant, now: number, speed: number) {
    if (bot.hp < 45 && bot.medkits > 0) this.useMedkit(bot);

    let nearestEnemy: Combatant | null = null;
    let nearestDist = 440;
    for (const other of this.combatants) {
      if (!other.alive || other.id === bot.id) continue;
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
    bot.x = pos.x;
    bot.y = pos.y;
  }

  render3D(width: number, height: number, now: number) {
    if (!this.renderer) return;
    if (this.renderer.domElement.width !== width || this.renderer.domElement.height !== height) {
      this.renderer.setSize(width, height);
    }

    const player = this.getPlayer();
    if (!player) return;

    // Clear dynamic 3D meshes
    while (this.dynamicGroup.children.length > 0) {
      this.dynamicGroup.remove(this.dynamicGroup.children[0]);
    }

    // Update Zone Ring
    if (this.zoneRingMesh) {
      this.zoneRingMesh.position.set(this.zoneCenter.x, 6, this.zoneCenter.y);
      this.zoneRingMesh.scale.set(this.zoneRadius, 1, this.zoneRadius);
    }

    // Render 3D Vehicles
    for (const v of this.vehicles) {
      const carGroup = new THREE.Group();
      carGroup.position.set(v.x, 12, v.y);
      carGroup.rotation.y = -v.angle;

      const body = new THREE.Mesh(
        new THREE.BoxGeometry(44, 16, 26),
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

    // Render 3D Supply Airdrops
    for (const sd of this.supplyDrops) {
      if (sd.opened) continue;
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(30, 30, 30),
        new THREE.MeshLambertMaterial({ color: 0xef4444 })
      );
      box.position.set(sd.x, 15 + sd.altitude, sd.y);
      this.dynamicGroup.add(box);
    }

    // Render 3D Loot Cubes
    for (const item of this.loot) {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(14, 14, 14),
        new THREE.MeshLambertMaterial({ color: item.color })
      );
      mesh.position.set(item.x, 10 + Math.sin(now / 200) * 3, item.y);
      mesh.rotation.y = now / 400;
      this.dynamicGroup.add(mesh);
    }

    // Render 3D Soldiers
    if (this.phase === 'PLAYING') {
      for (const c of this.combatants) {
        if (!c.alive || c.inVehicleId) continue;
        const isCamo = c.skill === 'CAMO' && c.skillActiveUntil > now;
        const isShield = c.skill === 'SHIELD' && c.skillActiveUntil > now;

        const unit = new THREE.Group();
        unit.position.set(c.x, 0, c.y);
        unit.rotation.y = -c.angle;

        if (isCamo) {
          const bush = new THREE.Mesh(
            new THREE.SphereGeometry(20, 10, 10),
            new THREE.MeshLambertMaterial({ color: 0x166534 })
          );
          bush.position.y = 16;
          unit.add(bush);
        } else {
          const bodyColor = c.isPlayer ? SKIN_COLORS[this.equippedSkin].hex : 0xdc2626;
          const torso = new THREE.Mesh(
            new THREE.CylinderGeometry(10, 12, 24, 10),
            new THREE.MeshLambertMaterial({ color: bodyColor })
          );
          torso.position.y = 14;

          const head = new THREE.Mesh(
            new THREE.SphereGeometry(8, 10, 10),
            new THREE.MeshLambertMaterial({ color: 0xfde047 })
          );
          head.position.y = 30;

          const gun = new THREE.Mesh(
            new THREE.BoxGeometry(24, 5, 5),
            new THREE.MeshLambertMaterial({ color: 0x0f172a })
          );
          gun.position.set(14, 18, 6);

          unit.add(torso, head, gun);
        }

        if (isShield) {
          const dome = new THREE.Mesh(
            new THREE.SphereGeometry(28, 16, 16),
            new THREE.MeshBasicMaterial({ color: 0x38bdf8, wireframe: true })
          );
          dome.position.y = 18;
          unit.add(dome);
        }

        this.dynamicGroup.add(unit);
      }
    }

    // Render 3D Bullets & Grenades
    for (const b of this.bullets) {
      const bMesh = new THREE.Mesh(
        new THREE.SphereGeometry(4, 6, 6),
        new THREE.MeshBasicMaterial({ color: b.color })
      );
      bMesh.position.set(b.x, 18, b.y);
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

    // Render 3D Cargo Plane during Airdrop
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

    // Third-person angled 3D camera tracking player
    const camHeight = this.scopeZoom ? 540 : 380;
    const camBack = this.scopeZoom ? 340 : 240;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.camera.position.set(player.x, camHeight, player.y + camBack);
    this.camera.lookAt(player.x, 14, player.y);

    this.renderer.render(this.scene, this.camera);
  }

  getHudSnapshot(now: number): HudSnapshot {
    const player = this.getPlayer();
    const aliveCount = this.combatants.filter((c) => c.alive).length;
    const nearVehicle = Boolean(
      player &&
        !player.inVehicleId &&
        this.vehicles.some((v) => !v.driverId && v.hp > 0 && Math.hypot(v.x - player.x, v.y - player.y) < 58)
    );

    return {
      phase: this.phase,
      hp: Math.ceil(player?.hp || 0),
      maxHp: player?.maxHp || 100,
      armor: Math.ceil(player?.armor || 0),
      weaponName: player?.weapon.name || 'UMP-45',
      ammo: player?.ammo || 0,
      maxAmmo: player?.weapon.magSize || 30,
      reloading: (player?.reloadingUntil || 0) > now,
      medkits: player?.medkits || 0,
      grenades: player?.grenades || 0,
      aliveCount,
      totalCount: this.combatants.length,
      kills: player?.kills || 0,
      rank: player?.alive ? 1 : aliveCount + 1,
      skill: player?.skill || this.selectedSkill,
      skillReadyIn: Math.max(0, Math.ceil(((player?.skillCooldownUntil || 0) - now) / 1000)),
      skillActive: (player?.skillActiveUntil || 0) > now,
      zoneRadius: Math.round(this.zoneRadius),
      killFeed: [...this.killFeed],
      coins: this.coins,
      inVehicle: Boolean(player?.inVehicleId),
      nearVehicle,
      bannerText: now < this.bannerUntil ? this.bannerText : '',
      unlockedSkins: [...this.unlockedSkins],
      equippedSkin: this.equippedSkin,
    };
  }
}
