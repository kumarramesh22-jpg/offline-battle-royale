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

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  alpha: number;
  decay: number;
}

interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  alpha: number;
}

export const WEAPONS: Record<WeaponType, WeaponSpec> = {
  SMG: {
    type: 'SMG',
    name: 'UMP-45',
    damage: 14,
    fireRateMs: 110,
    bulletSpeed: 15,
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
    bulletSpeed: 18,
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
    bulletSpeed: 16,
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
    damage: 78,
    fireRateMs: 1100,
    bulletSpeed: 26,
    spread: 0.01,
    pellets: 1,
    magSize: 5,
    reloadMs: 2200,
    range: 75,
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
  particles: Particle[] = [];
  floatingTexts: FloatingText[] = [];
  killFeed: string[] = [];

  planeX = 0;
  planeY = MAP_SIZE / 2;
  parachuteUntil = 0;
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
    const landmarks = [
      { x: 520, y: 520, w: 210, h: 140 },
      { x: 1640, y: 520, w: 220, h: 150 },
      { x: 1100, y: 1100, w: 190, h: 190 },
      { x: 560, y: 1680, w: 210, h: 140 },
      { x: 1660, y: 1660, w: 200, h: 160 },
    ];
    landmarks.forEach((b) => this.obstacles.push({ ...b, kind: 'BUILDING' }));

    for (let i = 0; i < 56; i++) {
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

  private spawnParticles(x: number, y: number, color: string, count: number, speedMax = 4) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 0.8 + Math.random() * speedMax;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        radius: 2 + Math.random() * 4,
        color,
        alpha: 1,
        decay: 0.03 + Math.random() * 0.03,
      });
    }
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string) {
    this.floatingTexts.push({ x, y, text, color, alpha: 1 });
  }

  startMatch(skill: SkillType) {
    this.selectedSkill = skill;
    this.generateMap();
    this.bullets = [];
    this.grenades = [];
    this.loot = [];
    this.particles = [];
    this.floatingTexts = [];
    this.killFeed = [];
    this.scopeZoom = false;

    this.planeX = 140;
    this.planeY = 360 + Math.random() * (MAP_SIZE - 720);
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
      color: '#2563eb',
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
        aiMoveAngle: Math.random() * Math.PI * 2,
        aiNextDecisionAt: 0,
      };
    });

    this.combatants = [player, ...bots];

    const weaponTypes: WeaponType[] = ['AR', 'SNIPER', 'SHOTGUN', 'SMG'];
    for (let i = 0; i < 70; i++) {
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

  activateSkill(c: Combatant, now: number) {
    if (!c.alive || now < c.skillCooldownUntil) return;
    const duration = c.skill === 'SHIELD' ? 4000 : c.skill === 'AURA' ? 5000 : 6000;
    c.skillActiveUntil = now + duration;
    c.skillCooldownUntil = now + 22000;
    this.spawnParticles(c.x, c.y, '#38bdf8', 16, 3.5);
    if (c.isPlayer) sound.playPickup();
  }

  useMedkit(c: Combatant) {
    if (!c.alive || c.medkits <= 0 || c.hp >= c.maxHp) return;
    c.medkits -= 1;
    c.hp = Math.min(c.maxHp, c.hp + 45);
    this.spawnFloatingText(c.x, c.y - 26, '+45 HP', '#34d399');
    this.spawnParticles(c.x, c.y, '#10b981', 12, 2.5);
    if (c.isPlayer) sound.playPickup();
  }

  throwGrenade(c: Combatant, now: number) {
    if (!c.alive || c.grenades <= 0) return;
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
    if (!c.alive || c.reloadingUntil > now) return;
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

    const muzzleX = c.x + Math.cos(c.angle) * 28;
    const muzzleY = c.y + Math.sin(c.angle) * 28;
    this.spawnParticles(muzzleX, muzzleY, '#fef08a', 4, 2.5);

    for (let p = 0; p < c.weapon.pellets; p++) {
      const spreadOffset = (Math.random() - 0.5) * c.weapon.spread;
      const fireAngle = c.angle + spreadOffset;
      this.bullets.push({
        id: `b_${now}_${Math.random()}`,
        ownerId: c.id,
        x: muzzleX,
        y: muzzleY,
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
    let nx = Math.max(90 + radius, Math.min(MAP_SIZE - 90 - radius, x));
    let ny = Math.max(90 + radius, Math.min(MAP_SIZE - 90 - radius, y));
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
    if (target.skill === 'SHIELD' && target.skillActiveUntil > now) {
      this.spawnParticles(target.x, target.y, '#38bdf8', 6, 3);
      return;
    }

    let remaining = amount;
    if (target.armor > 0) {
      const absorbed = Math.min(target.armor, remaining * 0.5);
      target.armor -= absorbed;
      remaining -= absorbed;
    }
    target.hp -= remaining;

    this.spawnParticles(target.x, target.y, '#ef4444', 7, 3.5);
    this.spawnFloatingText(target.x, target.y - 24, `-${Math.round(amount)}`, '#fca5a5');

    if (target.hp <= 0) {
      target.hp = 0;
      target.alive = false;
      this.spawnParticles(target.x, target.y, '#f97316', 22, 5);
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
      if (this.planeX >= MAP_SIZE - 220) {
        this.dropFromPlane();
      }
      return;
    }

    if (this.zoneRadius > this.targetZoneRadius) {
      this.zoneRadius -= 0.14;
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
      if (hasAura) {
        c.hp = Math.min(c.maxHp, c.hp + 0.18);
      }
      const speed = hasAura ? 4.4 : 3.5;

      if (c.isPlayer) {
        const len = Math.hypot(this.moveInput.x, this.moveInput.y);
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
      } else {
        this.updateBot(c, now, speed);
      }

      if (applyZoneTick) {
        const distToCenter = Math.hypot(c.x - this.zoneCenter.x, c.y - this.zoneCenter.y);
        if (distToCenter > this.zoneRadius) {
          this.applyDamage(c, 6, 'ZONE');
        }
      }

      // Pickup loot (disabled while parachuting)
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
            if (c.isPlayer) {
              sound.playPickup();
              this.spawnFloatingText(c.x, c.y - 26, `+ ${item.label}`, '#fde047');
            }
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
          this.spawnParticles(b.x, b.y, '#cbd5e1', 5, 2.5);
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

    // Grenades
    for (let i = this.grenades.length - 1; i >= 0; i--) {
      const g = this.grenades[i];
      g.x += g.vx;
      g.y += g.vy;
      g.vx *= 0.92;
      g.vy *= 0.92;
      if (now >= g.explodeAt) {
        sound.playExplosion();
        this.spawnParticles(g.x, g.y, '#f97316', 32, 7);
        this.spawnParticles(g.x, g.y, '#fef08a', 18, 5);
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

    // Particles & Floating Damage Text
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx;
      pt.y += pt.vy;
      pt.alpha -= pt.decay;
      if (pt.alpha <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y -= 0.7;
      ft.alpha -= 0.02;
      if (ft.alpha <= 0) this.floatingTexts.splice(i, 1);
    }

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
    bot.vx = pos.x - bot.x;
    bot.vy = pos.y - bot.y;
    bot.x = pos.x;
    bot.y = pos.y;
  }

  render(ctx: CanvasRenderingContext2D, width: number, height: number, now: number) {
    const player = this.getPlayer();
    if (!player) return;

    const zoom = this.scopeZoom ? 0.72 : 1.0;
    ctx.save();
    // Ocean backdrop
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(0, 0, width, height);

    ctx.translate(width / 2, height / 2);
    ctx.scale(zoom, zoom);
    ctx.translate(-player.x, -player.y);

    // Animated sea waves border
    const waveOffset = Math.sin(now / 600) * 14;
    ctx.fillStyle = '#0369a1';
    ctx.fillRect(-200, -200, MAP_SIZE + 400, MAP_SIZE + 400);

    // Sandy Beach Border
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.roundRect(30 - waveOffset * 0.2, 30 - waveOffset * 0.2, MAP_SIZE - 60, MAP_SIZE - 60, 90);
    ctx.fill();

    // Lush Grass Island Terrain
    ctx.fillStyle = '#3f6212';
    ctx.beginPath();
    ctx.roundRect(90, 90, MAP_SIZE - 180, MAP_SIZE - 180, 65);
    ctx.fill();

    // Grass texture patches
    ctx.fillStyle = '#4d7c0f';
    for (let gx = 200; gx < MAP_SIZE - 200; gx += 320) {
      for (let gy = 200; gy < MAP_SIZE - 200; gy += 320) {
        ctx.beginPath();
        ctx.arc(gx, gy, 75, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Cross-island dirt highways (PUBG Pochinki-style roads)
    ctx.fillStyle = '#78716c';
    ctx.fillRect(90, MAP_SIZE / 2 - 42, MAP_SIZE - 180, 84);
    ctx.fillRect(MAP_SIZE / 2 - 42, 90, 84, MAP_SIZE - 180);
    ctx.strokeStyle = '#d6d3d1';
    ctx.setLineDash([24, 20]);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(110, MAP_SIZE / 2);
    ctx.lineTo(MAP_SIZE - 110, MAP_SIZE / 2);
    ctx.moveTo(MAP_SIZE / 2, 110);
    ctx.lineTo(MAP_SIZE / 2, MAP_SIZE - 110);
    ctx.stroke();
    ctx.setLineDash([]);

    // Glowing Loot Drops
    const pulse = 1 + Math.sin(now / 180) * 0.18;
    for (const item of this.loot) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.beginPath();
      ctx.arc(item.x, item.y, 16 * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = item.color;
      ctx.beginPath();
      ctx.arc(item.x, item.y, 9, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(item.label, item.x, item.y - 16);
    }

    // Buildings & Crates (with 3D-style drop shadows & roof detail)
    for (const obs of this.obstacles) {
      if (obs.kind === 'BUILDING') {
        ctx.fillStyle = 'rgba(0,0,0,0.32)';
        ctx.fillRect(obs.x + 10, obs.y + 12, obs.w, obs.h);

        ctx.fillStyle = '#64748b';
        ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
        ctx.fillStyle = '#475569';
        ctx.fillRect(obs.x + 12, obs.y + 12, obs.w - 24, obs.h - 24);
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 3;
        ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);
      } else if (obs.kind === 'CRATE') {
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.fillRect(obs.x + 6, obs.y + 6, obs.w, obs.h);
        ctx.fillStyle = '#b45309';
        ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 3;
        ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);
        ctx.beginPath();
        ctx.moveTo(obs.x, obs.y);
        ctx.lineTo(obs.x + obs.w, obs.y + obs.h);
        ctx.stroke();
      }
    }

    // Grenades
    for (const g of this.grenades) {
      ctx.fillStyle = '#ea580c';
      ctx.beginPath();
      ctx.arc(g.x, g.y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Animated Soldiers
    if (this.phase === 'PLAYING') {
      for (const c of this.combatants) {
        if (!c.alive) continue;
        const isCamo = c.skill === 'CAMO' && c.skillActiveUntil > now;
        const isShield = c.skill === 'SHIELD' && c.skillActiveUntil > now;
        const isAura = c.skill === 'AURA' && c.skillActiveUntil > now;
        const isParachuting = c.isPlayer && now < this.parachuteUntil;

        if (isAura) {
          ctx.fillStyle = 'rgba(16, 185, 129, 0.22)';
          ctx.beginPath();
          ctx.arc(c.x, c.y, 68, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.save();
        ctx.translate(c.x, c.y);

        // Ground shadow
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.beginPath();
        ctx.arc(4, 6, 17, 0, Math.PI * 2);
        ctx.fill();

        if (isCamo) {
          ctx.fillStyle = '#15803d';
          ctx.beginPath();
          ctx.arc(0, 0, 24, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#166534';
          ctx.beginPath();
          ctx.arc(-6, -5, 14, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.rotate(c.angle);
          const moving = Math.hypot(c.vx, c.vy) > 0.2;
          const stride = moving ? Math.sin(now / 85) * 6 : 0;

          // Animated boots/feet
          ctx.fillStyle = '#1e293b';
          ctx.beginPath();
          ctx.arc(stride, -10, 5, 0, Math.PI * 2);
          ctx.arc(-stride, 10, 5, 0, Math.PI * 2);
          ctx.fill();

          // Tactical Backpack
          ctx.fillStyle = '#334155';
          ctx.fillRect(-16, -9, 8, 18);

          // Soldier Torso
          ctx.fillStyle = c.color;
          ctx.beginPath();
          ctx.arc(0, 0, 15, 0, Math.PI * 2);
          ctx.fill();

          // Weapon Rifle & Barrel
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(6, -3, 24, 6);
          ctx.fillStyle = c.weapon.color;
          ctx.fillRect(12, -2, 10, 4);

          // Hands gripping rifle
          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          ctx.arc(10, 5, 4, 0, Math.PI * 2);
          ctx.arc(18, -4, 4, 0, Math.PI * 2);
          ctx.fill();

          // Helmet
          ctx.fillStyle = c.isPlayer ? '#1d4ed8' : '#7f1d1d';
          ctx.beginPath();
          ctx.arc(0, 0, 10, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        // Parachute Canopy Animation on Landing
        if (isParachuting) {
          const ratio = (this.parachuteUntil - now) / 2200;
          const canopyR = 26 + ratio * 38;
          ctx.fillStyle = 'rgba(248, 250, 252, 0.88)';
          ctx.beginPath();
          ctx.arc(c.x, c.y - 18, canopyR, Math.PI, 0);
          ctx.fill();
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 3;
          ctx.stroke();
        }

        if (isShield) {
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(c.x, c.y, 30, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Name & Mini HP Bar
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(c.name, c.x, c.y - 28);
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(c.x - 18, c.y - 24, 36, 4);
        ctx.fillStyle = c.isPlayer ? '#22c55e' : '#ef4444';
        ctx.fillRect(c.x - 18, c.y - 24, 36 * (c.hp / c.maxHp), 4);
      }
    }

    // Tree Canopies (drawn overhead for realistic cover)
    for (const obs of this.obstacles) {
      if (obs.kind !== 'TREE') continue;
      const cx = obs.x + obs.w / 2;
      const cy = obs.y + obs.h / 2;
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath();
      ctx.arc(cx + 8, cy + 8, obs.w / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(21, 128, 61, 0.86)';
      ctx.beginPath();
      ctx.arc(cx, cy, obs.w / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(34, 197, 94, 0.55)';
      ctx.beginPath();
      ctx.arc(cx - 6, cy - 6, obs.w * 0.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Glowing Bullet Tracers
    for (const b of this.bullets) {
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(b.x - b.vx * 1.4, b.y - b.vy * 1.4);
      ctx.stroke();
    }

    // Particles
    for (const pt of this.particles) {
      ctx.globalAlpha = Math.max(0, pt.alpha);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Floating Damage Numbers
    for (const ft of this.floatingTexts) {
      ctx.globalAlpha = Math.max(0, ft.alpha);
      ctx.fillStyle = ft.color;
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;

    // Shrinking Safe Zone Ring
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(this.zoneCenter.x, this.zoneCenter.y, this.zoneRadius, 0, Math.PI * 2);
    ctx.stroke();

    // Animated Cargo Plane
    if (this.phase === 'AIRDROP') {
      ctx.save();
      ctx.translate(this.planeX, this.planeY);
      // Plane shadow
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(-50, 35, 110, 18);
      // Fuselage & Wings
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.moveTo(65, 0);
      ctx.lineTo(-45, -14);
      ctx.lineTo(-55, 0);
      ctx.lineTo(-45, 14);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(-12, -58, 22, 116);
      ctx.fillRect(-52, -24, 12, 48);
      ctx.restore();
    }

    ctx.restore();

    // TACTICAL CORNER MINIMAP (Top-Right below Alive/Kills)
    if (this.phase === 'PLAYING' || this.phase === 'AIRDROP') {
      const mmSize = 104;
      const mmX = width - mmSize - 12;
      const mmY = 66;
      const scale = mmSize / MAP_SIZE;

      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
      ctx.fillRect(mmX, mmY, mmSize, mmSize);
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 2;
      ctx.strokeRect(mmX, mmY, mmSize, mmSize);

      // Safe zone on minimap
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(
        mmX + this.zoneCenter.x * scale,
        mmY + this.zoneCenter.y * scale,
        this.zoneRadius * scale,
        0,
        Math.PI * 2
      );
      ctx.stroke();

      // Player dot
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.arc(mmX + player.x * scale, mmY + player.y * scale, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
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
