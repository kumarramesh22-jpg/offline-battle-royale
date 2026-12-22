import React, { useEffect, useRef, useState } from 'react';
import { BattleRoyaleEngine } from './game/engine';
import { HudSnapshot, SkillType } from './game/types';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<BattleRoyaleEngine>(new BattleRoyaleEngine());
  const [selectedSkill, setSelectedSkill] = useState<SkillType>('SHIELD');
  const [hud, setHud] = useState<HudSnapshot>(() => engineRef.current.getHudSnapshot(performance.now()));

  // Keyboard support for laptop testing
  useEffect(() => {
    const keys = new Set<string>();
    const updateKeys = () => {
      const e = engineRef.current;
      e.moveInput.x = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
      e.moveInput.y = (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0);
    };
    const onDown = (ev: KeyboardEvent) => {
      keys.add(ev.code);
      updateKeys();
      const e = engineRef.current;
      const p = e.getPlayer();
      if (!p) return;
      if (ev.code === 'Space' && e.phase === 'AIRDROP') e.dropFromPlane();
      if (ev.code === 'KeyR') e.reloadWeapon(p, performance.now());
      if (ev.code === 'KeyE') e.activateSkill(p, performance.now());
      if (ev.code === 'KeyH') e.useMedkit(p);
      if (ev.code === 'KeyG') e.throwGrenade(p, performance.now());
    };
    const onUp = (ev: KeyboardEvent) => {
      keys.delete(ev.code);
      updateKeys();
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, []);

  // Main 60 FPS game loop
  useEffect(() => {
    let animId = 0;
    let lastHudSync = 0;

    const loop = (now: number) => {
      const canvas = canvasRef.current;
      const engine = engineRef.current;
      if (canvas) {
        if (canvas.width !== window.innerWidth || canvas.height !== window.innerHeight) {
          canvas.width = window.innerWidth;
          canvas.height = window.innerHeight;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          engine.update(now);
          engine.render(ctx, canvas.width, canvas.height, now);
        }
      }
      if (now - lastHudSync > 100) {
        setHud(engine.getHudSnapshot(now));
        lastHudSync = now;
      }
      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, []);

  const handleTouchStick = (side: 'LEFT' | 'RIGHT', e: React.TouchEvent<HTMLDivElement>) => {
    const touch = e.targetTouches[0];
    if (!touch) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = (touch.clientX - cx) / (rect.width / 2);
    const dy = (touch.clientY - cy) / (rect.height / 2);
    if (side === 'LEFT') {
      engineRef.current.moveInput = { x: Math.max(-1, Math.min(1, dx)), y: Math.max(-1, Math.min(1, dy)) };
    } else {
      engineRef.current.aimInput = { x: dx, y: dy, firing: Math.hypot(dx, dy) > 0.25 };
    }
  };

  const resetStick = (side: 'LEFT' | 'RIGHT') => {
    if (side === 'LEFT') engineRef.current.moveInput = { x: 0, y: 0 };
    else engineRef.current.aimInput = { x: 0, y: 0, firing: false };
  };

  const handleMouseAim = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (hud.phase !== 'PLAYING') return;
    const dx = e.clientX - window.innerWidth / 2;
    const dy = e.clientY - window.innerHeight / 2;
    engineRef.current.aimInput.x = dx;
    engineRef.current.aimInput.y = dy;
  };

  const startNewGame = () => {
    engineRef.current.startMatch(selectedSkill);
    setHud(engineRef.current.getHudSnapshot(performance.now()));
  };

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', color: '#f8fafc' }}>
      <canvas
        ref={canvasRef}
        onMouseMove={handleMouseAim}
        onMouseDown={() => (engineRef.current.aimInput.firing = true)}
        onMouseUp={() => (engineRef.current.aimInput.firing = false)}
        style={{ display: 'block', width: '100%', height: '100%' }}
      />

      {/* LOBBY SCREEN */}
      {hud.phase === 'LOBBY' && (
        <div style={{
          position: 'absolute', inset: 0, background: 'rgba(15, 23, 42, 0.94)',
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 20, gap: 18
        }}>
          <div style={{ fontSize: 13, color: '#38bdf8', fontWeight: 700, letterSpacing: 1.5 }}>
            100% OFFLINE BATTLE ROYALE • COINS: {hud.coins}
          </div>
          <h1 style={{ fontSize: 32, fontWeight: 900, textAlign: 'center' }}>APEX ROYALE OFFLINE</h1>
          <p style={{ color: '#94a3b8', fontSize: 14, textAlign: 'center', maxWidth: 440 }}>
            Select your Free Fire-style active character skill and drop against 24 AI bots.
          </p>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
            {([
              { id: 'SHIELD', title: 'Chrono Shield', desc: 'Blocks bullets (4s)' },
              { id: 'AURA', title: 'Alok Aura', desc: 'Heals + Speed (5s)' },
              { id: 'CAMO', title: 'Wukong Bush', desc: 'Stealth Camo (6s)' },
            ] as const).map((item) => (
              <button
                key={item.id}
                onClick={() => setSelectedSkill(item.id)}
                style={{
                  padding: '12px 16px', borderRadius: 10, cursor: 'pointer',
                  border: selectedSkill === item.id ? '2px solid #f59e0b' : '1px solid #334155',
                  background: selectedSkill === item.id ? '#1e293b' : '#0f172a',
                  color: '#f8fafc', minWidth: 140
                }}
              >
                <div style={{ fontWeight: 800, fontSize: 15 }}>{item.title}</div>
                <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 4 }}>{item.desc}</div>
              </button>
            ))}
          </div>

          <button
            onClick={startNewGame}
            style={{
              marginTop: 8, padding: '14px 36px', fontSize: 18, fontWeight: 900,
              borderRadius: 12, border: 'none', background: '#f59e0b', color: '#0f172a', cursor: 'pointer'
            }}
          >
            PLAY OFFLINE MATCH (25 PLAYERS)
          </button>
        </div>
      )}

      {/* AIRDROP DROP BUTTON */}
      {hud.phase === 'AIRDROP' && (
        <div style={{
          position: 'absolute', bottom: 40, left: '50%', transform: 'translateX(-50%)',
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10
        }}>
          <div style={{ background: 'rgba(15,23,42,0.8)', padding: '6px 14px', borderRadius: 8, fontSize: 13 }}>
            Choose your landing spot on the island
          </div>
          <button
            onClick={() => engineRef.current.dropFromPlane()}
            style={{
              padding: '14px 32px', fontSize: 18, fontWeight: 900, borderRadius: 12,
              border: 'none', background: '#22c55e', color: '#052e16', cursor: 'pointer'
            }}
          >
            PARACHUTE DROP NOW
          </button>
        </div>
      )}

      {/* IN-GAME HUD */}
      {hud.phase === 'PLAYING' && (
        <>
          {/* Top Status Bar */}
          <div style={{
            position: 'absolute', top: 12, left: 12, right: 12,
            display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', pointerEvents: 'none'
          }}>
            <div style={{ background: 'rgba(15,23,42,0.8)', padding: '8px 12px', borderRadius: 8, fontSize: 13 }}>
              <div style={{ fontWeight: 800, color: '#22c55e' }}>HP: {hud.hp}/100 | ARMOR: {hud.armor}</div>
              <div style={{ color: '#f59e0b', fontWeight: 700, marginTop: 2 }}>
                {hud.weaponName}: {hud.reloading ? 'RELOADING...' : `${hud.ammo}/${hud.maxAmmo}`}
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10 }}>
              <div style={{ background: 'rgba(15,23,42,0.85)', padding: '8px 14px', borderRadius: 8, textAlign: 'center' }}>
                <div style={{ fontSize: 11, color: '#94a3b8' }}>ALIVE</div>
                <div style={{ fontSize: 18, fontWeight: 900 }}>{hud.aliveCount}</div>
              </div>
              <div style={{ background: 'rgba(15,23,42,0.85)', padding: '8px 14px', borderRadius: 8, textAlign: 'center' }}>
                <div style={{ fontSize: 11, color: '#94a3b8' }}>KILLS</div>
                <div style={{ fontSize: 18, fontWeight: 900, color: '#ef4444' }}>{hud.kills}</div>
              </div>
            </div>
          </div>

          {/* Kill Feed */}
          <div style={{ position: 'absolute', top: 72, right: 12, fontSize: 11, color: '#cbd5e1', textAlign: 'right', pointerEvents: 'none' }}>
            {hud.killFeed.map((msg, idx) => (
              <div key={idx} style={{ background: 'rgba(15,23,42,0.65)', padding: '3px 8px', borderRadius: 4, marginBottom: 3 }}>
                {msg}
              </div>
            ))}
          </div>

          {/* Left Move Joystick */}
          <div
            onTouchStart={(e) => handleTouchStick('LEFT', e)}
            onTouchMove={(e) => handleTouchStick('LEFT', e)}
            onTouchEnd={() => resetStick('LEFT')}
            style={{
              position: 'absolute', bottom: 24, left: 24, width: 110, height: 110,
              borderRadius: '50%', background: 'rgba(255,255,255,0.1)', border: '2px solid rgba(255,255,255,0.25)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, color: '#94a3b8'
            }}
          >
            MOVE
          </div>

          {/* Right Aim & Fire Joystick */}
          <div
            onTouchStart={(e) => handleTouchStick('RIGHT', e)}
            onTouchMove={(e) => handleTouchStick('RIGHT', e)}
            onTouchEnd={() => resetStick('RIGHT')}
            style={{
              position: 'absolute', bottom: 24, right: 24, width: 110, height: 110,
              borderRadius: '50%', background: 'rgba(239,68,68,0.16)', border: '2px solid rgba(239,68,68,0.45)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, color: '#fca5a5'
            }}
          >
            AIM / FIRE
          </div>

          {/* Action Buttons */}
          <div style={{
            position: 'absolute', bottom: 24, left: '50%', transform: 'translateX(-50%)',
            display: 'flex', gap: 8
          }}>
            <button
              onClick={() => {
                const p = engineRef.current.getPlayer();
                if (p) engineRef.current.activateSkill(p, performance.now());
              }}
              style={{
                padding: '10px 12px', borderRadius: 10, border: 'none', fontWeight: 800, fontSize: 12,
                background: hud.skillReadyIn > 0 ? '#334155' : '#38bdf8', color: hud.skillReadyIn > 0 ? '#94a3b8' : '#0f172a'
              }}
            >
              {hud.skillReadyIn > 0 ? `SKILL (${hud.skillReadyIn}s)` : hud.skill}
            </button>
            <button
              onClick={() => {
                const p = engineRef.current.getPlayer();
                if (p) engineRef.current.useMedkit(p);
              }}
              style={{ padding: '10px 12px', borderRadius: 10, border: 'none', fontWeight: 800, fontSize: 12, background: '#10b981', color: '#052e16' }}
            >
              MED ({hud.medkits})
            </button>
            <button
              onClick={() => {
                const p = engineRef.current.getPlayer();
                if (p) engineRef.current.throwGrenade(p, performance.now());
              }}
              style={{ padding: '10px 12px', borderRadius: 10, border: 'none', fontWeight: 800, fontSize: 12, background: '#f97316', color: '#fff' }}
            >
              FRAG ({hud.grenades})
            </button>
            <button
              onClick={() => {
                const p = engineRef.current.getPlayer();
                if (p) engineRef.current.reloadWeapon(p, performance.now());
              }}
              style={{ padding: '10px 12px', borderRadius: 10, border: 'none', fontWeight: 800, fontSize: 12, background: '#e2e8f0', color: '#0f172a' }}
            >
              RELOAD
            </button>
            <button
              onClick={() => (engineRef.current.scopeZoom = !engineRef.current.scopeZoom)}
              style={{ padding: '10px 12px', borderRadius: 10, border: 'none', fontWeight: 800, fontSize: 12, background: '#a855f7', color: '#fff' }}
            >
              4X SCOPE
            </button>
          </div>
        </>
      )}

      {/* GAME OVER SCREEN */}
      {hud.phase === 'GAMEOVER' && (
        <div style={{
          position: 'absolute', inset: 0, background: 'rgba(15, 23, 42, 0.92)',
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 14
        }}>
          <h2 style={{ fontSize: 34, fontWeight: 900, color: hud.rank === 1 ? '#f59e0b' : '#ef4444' }}>
            {hud.rank === 1 ? 'BOOYAH! WINNER WINNER!' : `RANK #${hud.rank} / ${hud.totalCount}`}
          </h2>
          <div style={{ fontSize: 18, fontWeight: 700 }}>
            Kills: {hud.kills} • Total Offline Coins: {hud.coins}
          </div>
          <button
            onClick={startNewGame}
            style={{
              marginTop: 10, padding: '14px 32px', fontSize: 16, fontWeight: 900,
              borderRadius: 12, border: 'none', background: '#22c55e', color: '#052e16', cursor: 'pointer'
            }}
          >
            PLAY AGAIN
          </button>
        </div>
      )}
    </div>
  );
}
