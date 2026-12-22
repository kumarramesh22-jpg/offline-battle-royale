import {
  Bullet,
  Combatant,
  Grenade,
  HudSnapshot,
  LootItem,
  Obstacle,
  SkillType,
  WeaponSpec,
  WeaponType,
} from './types';
import { sound } from './sound';

export const MAP_SIZE = 2400;
const TOTAL_BOTS = 24;

export const WEAPONS: Record<WeaponType, WeaponSpec> = {
  SMG: {
    type: 'SMG',
    name: 'UMP-45',
    damage: 14,
    fireRateMs: 110,
    bulletSpeed: 13,
    spread: 0.11,
    pellets: 1,
    magSize: 30,
    reloadMs: 1400,
    range: 45,
    color: '#38bdf8',
  },
  AR: {
    type: 'AR',
    name: 'M416 AR',
    damage: 21,
    fireRateMs: 145,
    bulletSpeed: 16,
    spread: 0.06,
    pellets: 1,
    magSize: 30,
    reloadMs: 1700,
    range: 60,
    color: '#f59e0b',
  },
  SHOTGUN: {
    type: 'SHOTGUN',
    name: 'M1887 SG',
    damage: 15,
    fireRateMs: 650,
    bulletSpeed: 14,
    spread: 0.28,
    pellets: 6,
    magSize: 6,
    reloadMs: 1900,
    range: 24,
    color: '#f43f5e',
  },
  SNIPER: {
    type: 'SNIPER',
    name: 'AWM Sniper',
    damage: 78,
    fireRateMs: 1100,
    bulletSpeed: 24,
    spread: 0.01,
    pellets: 1,
    magSize: 5,
    reloadMs: 2200,
    range: 80,
    color: '#a855f7',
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
  killFeed: string[] = [];

  planeX = 0;
  planeY = MAP_SIZE / 2;
  zoneCenter = { x: MAP_SIZE / 2, y: MAP_SIZE / 2 };
  zoneRadius = MAP_SIZE * 0.72;
  targetZoneRadius = 240;
  lastZoneDamageAt = 0;

  moveInput = { x: 0, y: 0 };
  aimInput = { x: 0, y: 0, firing: false };
  scopeZoom = false;
  coins = Number(localStorage.getItem('br_coins') || '0');

  constructor() {
    this.generateMap();
  }

  private generateMap() {
    this.obstacles = [];
    // Landmark buildings & cover
    const landmarks = [
      { x: 550, y: 550, w: 180, h: 120 },
      { x: 1650, y: 550, w: 200, h: 140 },
      { x: 1120, y: 1120, w: 160, h: 160 },
      { x: 600, y: 1700, w: 190, h: 130 },
      { x: 1680, y: 1680, w: 170, h: 150 },
    ];
    landmarks.forEach((b) => this.obstacles.push({ ...b, kind: 'BUILDING' }));

    for (let i = 0; i < 48; i++) {
      const x = 160 + Math.random() * (MAP_SIZE - 320);
      const y = 160 + Math.random() * (MAP_SIZE - 320);
      const isTree = i % 2 === 0;
      this.obstacles.push({
        x,
        y,
        w: isTree ? 46 : 64,
        h: isTree ? 46 : 48,
        kind: isTree ? 'TREE' : 'CRATE',
      });
    }
  }

  startMatch(skill: SkillType) {
    this.selectedSkill = skill;
    this.generateMap();
    this.bullets = [];
    this.grenades = [];
    this.loot = [];
    this.killFeed = [];
    this.scopeZoom = false;

    this.planeX = 120;
    this.planeY = 300 + Math.random() * (MAP_SIZE - 600);
    this.zoneCenter = {
      x: MAP_SIZE * (0.38 + Math.random() * 0.24),
      y: MAP_SIZE * (0.38 + Math.random() * 0.24),
    };
    this.zoneRadius = MAP_SIZE * 0.72;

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
      color: '#22c55e',
    };

    const skills: SkillType[] = ['SHIELD', 'AURA', 'CAMO'];
    const bots: Combatant[] = Array.from({ length: TOTAL_BOTS }, (_, idx) => {
      const startWeapons: WeaponType[] = ['SMG', 'AR', 'SHOTGUN'];
      const w = WEAPONS[startWeapons[idx % startWeapons.length]];
      return {
        id: `bot_${idx}`,
        name: BOT_NAMES[idx % BOT_NAMES.length],
        isPlayer: false,
        x: 220 + Math.random() * (MAP_SIZE - 440),
        y: 220 + Math.random() * (MAP_SIZE - 440),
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
        color: '#ef4444',
        aiMoveAngle: Math.random() * Math.PI * 2,
        aiNextDecisionAt: 0,
      };
    });

    this.combatants = [player, ...bots];

    // Spawn map loot
    const weaponTypes: WeaponType[] = ['AR', 'SNIPER', 'SHOTGUN', 'SMG'];
    for (let i = 0; i < 65; i++) {
      const x = 140 + Math.random() * (MAP_SIZE - 280);
      const y = 140 + Math.random() * (MAP_SIZE - 280);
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
    this.phase = 'PLAYING';
    sound.playPickup();
  }

  getPlayer(): Combatant | undefined {
    return this.combatants.find((c) => c.isPlayer);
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
    if (!c.alive || c.grenades <= 0) return;
    c.grenades -= 1;
    this.grenades.push({
      id: `g_${now}_${Math.random()}`,
      ownerId: c.id,
      x: c.x + Math.cos(c.angle) * 24,
      y: c.y + Math.sin(c.angle) * 24,
      vx: Math.cos(c.angle) * 7.5,
      vy: Math.sin(c.angle) * 7.5,
      explodeAt: now + 1800,
    });
  }

  reloadWeapon(c: Combatant, now: number) {
    if (c.reloadingUntil > now || c.ammo === c.weapon.magSize) return;
    c.reloadingUntil = now + c.weapon.reloadMs;
  }

  private tryShoot(c: Combatant, now: number) {
    if (!c.alive || c.reloadingUntil > now) return;
    if (c.ammo <= 0) {
      this.reloadWeapon(c, now);
      return;
    }
    if (now - c.lastShotAt < c.weapon.fireRateMs) return;

    // Firing cancels camouflage
    if (c.skill === 'CAMO' && c.skillActiveUntil > now) {
      c.skillActiveUntil = 0;
    }

    c.lastShotAt = now;
    c.ammo -= 1;

    for (let p = 0; p < c.weapon.pellets; p++) {
      const spreadOffset = (Math.random() - 0.5) * c.weapon.spread;
      const fireAngle = c.angle + spreadOffset;
      this.bullets.push({
        id: `b_${now}_${Math.random()}`,
        ownerId: c.id,
        x: c.x + Math.cos(fireAngle) * 22,
        y: c.y + Math.sin(fireAngle) * 22,
        vx: Math.cos(fireAngle) * c.weapon.bulletSpeed,
        vy: Math.sin(fireAngle) * c.weapon.bulletSpeed,
        damage: c.weapon.damage,
        life: c.weapon.range,
        color: c.weapon.color,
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
    let nx = Math.max(radius, Math.min(MAP_SIZE - radius, x));
    let ny = Math.max(radius, Math.min(MAP_SIZE - radius, y));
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

  private applyDamage(target: Combatant, amount: number, attackerId: string) {
    if (!target.alive) return;
    const now = performance.now();
    // Chrono-Shield blocks incoming bullets
    if (target.skill === 'SHIELD' && target.skillActiveUntil > now) return;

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
      const attacker = this.combatants.find((c) => c.id === attackerId);
      if (attacker) {
        attacker.kills += 1;
        this.killFeed.unshift(`${attacker.name} eliminated ${target.name}`);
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
      if (this.planeX >= MAP_SIZE - 160) {
        this.dropFromPlane();
      }
      return;
    }

    // Shrink safe zone
    if (this.zoneRadius > this.targetZoneRadius) {
      this.zoneRadius -= 0.14;
    }

    // Safe zone storm damage every 1s
    const applyZoneTick = now - this.lastZoneDamageAt > 1000;
    if (applyZoneTick) this.lastZoneDamageAt = now;

    // Update combatants
    for (const c of this.combatants) {
      if (!c.alive) continue;

      if (c.reloadingUntil > 0 && now >= c.reloadingUntil) {
        c.ammo = c.weapon.magSize;
        c.reloadingUntil = 0;
      }

      // Alok Aura healing + speed
      const hasAura = c.skill === 'AURA' && c.skillActiveUntil > now;
      if (hasAura) {
        c.hp = Math.min(c.maxHp, c.hp + 0.18);
      }
      const speed = hasAura ? 4.3 : 3.4;

      if (c.isPlayer) {
        const len = Math.hypot(this.moveInput.x, this.moveInput.y);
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
      } else {
        this.updateBot(c, now, speed);
      }

      // Zone storm check
      if (applyZoneTick) {
        const distToCenter = Math.hypot(c.x - this.zoneCenter.x, c.y - this.zoneCenter.y);
        if (distToCenter > this.zoneRadius) {
          this.applyDamage(c, 6, 'ZONE');
        }
      }

      // Loot pickup
      for (let i = this.loot.length - 1; i >= 0; i--) {
        const item = this.loot[i];
        if (Math.hypot(c.x - item.x, c.y - item.y) < 28) {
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

    // Update bullets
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
          this.applyDamage(target, b.damage, b.ownerId);
          this.bullets.splice(i, 1);
          break;
        }
      }
    }

    // Update grenades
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
          if (dist < 130) {
            const dmg = Math.round(95 * (1 - dist / 130));
            this.applyDamage(target, dmg, g.ownerId);
          }
        }
        this.grenades.splice(i, 1);
      }
    }

    // Check match end
    const player = this.getPlayer();
    const aliveList = this.combatants.filter((c) => c.alive);
    if (!player?.alive || aliveList.length <= 1) {
      this.phase = 'GAMEOVER';
      const earned = (player?.kills || 0) * 25 + (player?.alive ? 100 : 20);
      this.coins += earned;
      localStorage.setItem('br_coins', String(this.coins));
    }
  }

  private updateBot(bot: Combatant, now: number, speed: number) {
    if (bot.hp < 45 && bot.medkits > 0) {
      this.useMedkit(bot);
    }

    // Find nearest visible enemy
    let nearestEnemy: Combatant | null = null;
    let nearestDist = 420;
    for (const other of this.combatants) {
      if (!other.alive || other.id === bot.id) continue;
      // Ignore camouflaged enemies unless very close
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
      if (nearestDist > 160) {
        bot.aiMoveAngle = bot.angle;
      } else {
        bot.aiMoveAngle = bot.angle + Math.PI / 2;
      }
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

  render(ctx: CanvasRenderingContext2D, width: number, height: number, now: number) {
    const player = this.getPlayer();
    if (!player) return;

    const zoom = this.scopeZoom ? 0.72 : 1.0;
    ctx.save();
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, width, height);

    ctx.translate(width / 2, height / 2);
    ctx.scale(zoom, zoom);
    ctx.translate(-player.x, -player.y);

    // Ground grid
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, MAP_SIZE, MAP_SIZE);
    ctx.strokeStyle = '#273549';
    ctx.lineWidth = 2;
    for (let x = 0; x <= MAP_SIZE; x += 120) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, MAP_SIZE);
      ctx.stroke();
    }
    for (let y = 0; y <= MAP_SIZE; y += 120) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(MAP_SIZE, y);
      ctx.stroke();
    }

    // Loot items
    for (const item of this.loot) {
      ctx.fillStyle = item.color;
      ctx.beginPath();
      ctx.arc(item.x, item.y, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.font = '10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(item.label, item.x, item.y - 13);
    }

    // Obstacles
    for (const obs of this.obstacles) {
      if (obs.kind === 'BUILDING') {
        ctx.fillStyle = '#475569';
        ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 3;
        ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);
      } else if (obs.kind === 'CRATE') {
        ctx.fillStyle = '#92400e';
        ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
      } else {
        ctx.fillStyle = 'rgba(22, 101, 52, 0.85)';
        ctx.beginPath();
        ctx.arc(obs.x + obs.w / 2, obs.y + obs.h / 2, obs.w / 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Grenades
    for (const g of this.grenades) {
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.arc(g.x, g.y, 6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Combatants
    if (this.phase === 'PLAYING') {
      for (const c of this.combatants) {
        if (!c.alive) continue;
        const isCamo = c.skill === 'CAMO' && c.skillActiveUntil > now;
        const isShield = c.skill === 'SHIELD' && c.skillActiveUntil > now;
        const isAura = c.skill === 'AURA' && c.skillActiveUntil > now;

        if (isAura) {
          ctx.fillStyle = 'rgba(16, 185, 129, 0.18)';
          ctx.beginPath();
          ctx.arc(c.x, c.y, 65, 0, Math.PI * 2);
          ctx.fill();
        }

        // Body
        ctx.fillStyle = isCamo ? '#15803d' : c.color;
        ctx.beginPath();
        ctx.arc(c.x, c.y, isCamo ? 22 : 16, 0, Math.PI * 2);
        ctx.fill();

        // Gun barrel
        if (!isCamo) {
          ctx.strokeStyle = '#f8fafc';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(c.x, c.y);
          ctx.lineTo(c.x + Math.cos(c.angle) * 24, c.y + Math.sin(c.angle) * 24);
          ctx.stroke();
        }

        if (isShield) {
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(c.x, c.y, 28, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Name & HP bar
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(c.name, c.x, c.y - 24);
      }
    }

    // Bullets
    for (const b of this.bullets) {
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Safe Zone Circle
    ctx.strokeStyle = '#3b82f6';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(this.zoneCenter.x, this.zoneCenter.y, this.zoneRadius, 0, Math.PI * 2);
    ctx.stroke();

    // Airdrop Plane
    if (this.phase === 'AIRDROP') {
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(this.planeX + 40, this.planeY);
      ctx.lineTo(this.planeX - 30, this.planeY - 25);
      ctx.lineTo(this.planeX - 18, this.planeY);
      ctx.lineTo(this.planeX - 30, this.planeY + 25);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  getHudSnapshot(now: number): HudSnapshot {
    const player = this.getPlayer();
    const aliveCount = this.combatants.filter((c) => c.alive).length;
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
    };
  }
}
