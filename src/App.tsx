import React, { useEffect, useRef, useState } from 'react';
import { BattleRoyaleEngine, SKIN_COLORS } from './game/engine';
import { GameMode, HudSnapshot, SkillType, SkinId } from './game/types';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<BattleRoyaleEngine>(new BattleRoyaleEngine());
  const [selectedSkill, setSelectedSkill] = useState<SkillType>('SHIELD');
  const [selectedMode, setSelectedMode] = useState<GameMode>('ROYALE');
  const [showHelp, setShowHelp] = useState<boolean>(false);
  const [showShop, setShowShop] = useState<boolean>(false);
  const [hud, setHud] = useState<HudSnapshot>(() =>
    engineRef.current.getHudSnapshot(performance.now())
  );

  useEffect(() => {
    const keys = new Set<string>();
    const updateKeys = () => {
      const e = engineRef.current;
      e.moveInput.x =
        (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) -
        (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
      e.moveInput.y =
        (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) -
        (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0);
    };
    const onDown = (ev: KeyboardEvent) => {
      keys.add(ev.code);
      updateKeys();
      const e = engineRef.current;
      const p = e.getPlayer();
      if (!p) return;
      if (ev.code === 'Space' && e.phase === 'AIRDROP') e.dropFromPlane();
      if (ev.code === 'KeyF') e.toggleVehicle(p);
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

  useEffect(() => {
    let animId = 0;
    let lastHudSync = 0;
    if (canvasRef.current) {
      engineRef.current.attachCanvas(canvasRef.current);
    }

    const loop = (now: number) => {
      const engine = engineRef.current;
      engine.update(now);
      engine.render3D(window.innerWidth, window.innerHeight, now);
      if (now - lastHudSync > 100) {
        setHud(engine.getHudSnapshot(now));
        lastHudSync = now;
      }
      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, []);

  const handleTouchStick = (
    side: 'LEFT' | 'RIGHT',
    e: React.TouchEvent<HTMLDivElement>
  ) => {
    const touch = e.targetTouches[0];
    if (!touch) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = (touch.clientX - cx) / (rect.width / 2);
    const dy = (touch.clientY - cy) / (rect.height / 2);
    if (side === 'LEFT') {
      engineRef.current.moveInput = {
        x: Math.max(-1, Math.min(1, dx)),
        y: Math.max(-1, Math.min(1, dy)),
      };
    } else {
      engineRef.current.aimInput = {
        x: dx,
        y: dy,
        firing: Math.hypot(dx, dy) > 0.25,
      };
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
    setShowHelp(false);
    setShowShop(false);
    engineRef.current.startMatch(selectedSkill, selectedMode);
    setHud(engineRef.current.getHudSnapshot(performance.now()));
  };

  const skillsList: Array<{ id: SkillType; title: string; desc: string }> = [
    { id: 'SHIELD', title: 'Chrono Shield', desc: 'Blocks bullets (4s)' },
    { id: 'AURA', title: 'Alok Aura', desc: 'Heals + Speed (5s)' },
    { id: 'CAMO', title: 'Wukong Bush', desc: 'Stealth Camo (6s)' },
  ];

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', color: '#f8fafc' }}>
      <canvas
        ref={canvasRef}
        onMouseMove={handleMouseAim}
        onMouseDown={() => (engineRef.current.aimInput.firing = true)}
        onMouseUp={() => (engineRef.current.aimInput.firing = false)}
        style={{ display: 'block', width: '100%', height: '100%' }}
      />

      {hud.phase === 'LOBBY' && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.92)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20,
            gap: 14,
          }}
        >
          <div style={{ fontSize: 13, color: '#38bdf8', fontWeight: 800, letterSpacing: 1.5 }}>
            3D HUMAN COMBAT EDITION • COINS: {hud.coins}
          </div>
          <h1 style={{ fontSize: 30, fontWeight: 900, textAlign: 'center' }}>
            APEX ROYALE 3D HUMAN BATTLE
          </h1>

          <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
            <button
              onClick={() => setSelectedMode('ROYALE')}
              style={{
                padding: '10px 18px',
                borderRadius: 10,
                cursor: 'pointer',
                fontWeight: 800,
                border: selectedMode === 'ROYALE' ? '2px solid #22c55e' : '1px solid #334155',
                background: selectedMode === 'ROYALE' ? '#14532d' : '#0f172a',
                color: '#f8fafc',
              }}
            >
              25-PLAYER BATTLE ROYALE
            </button>
            <button
              onClick={() => setSelectedMode('SQUAD_4V4')}
              style={{
                padding: '10px 18px',
                borderRadius: 10,
                cursor: 'pointer',
                fontWeight: 800,
                border: selectedMode === 'SQUAD_4V4' ? '2px solid #ef4444' : '1px solid #334155',
                background: selectedMode === 'SQUAD_4V4' ? '#7f1d1d' : '#0f172a',
                color: '#f8fafc',
              }}
            >
              4v4 SQUAD CLASH ARENA
            </button>
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
            {skillsList.map((item) => (
              <button
                key={item.id}
                onClick={() => setSelectedSkill(item.id)}
                style={{
                  padding: '10px 14px',
                  borderRadius: 10,
                  cursor: 'pointer',
                  border: selectedSkill === item.id ? '2px solid #f59e0b' : '1px solid #334155',
                  background: selectedSkill === item.id ? '#1e293b' : '#0f172a',
                  color: '#f8fafc',
                  minWidth: 135,
                }}
              >
                <div style={{ fontWeight: 800, fontSize: 14 }}>{item.title}</div>
                <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 3 }}>{item.desc}</div>
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'center', marginTop: 4 }}>
            <button
              onClick={startNewGame}
              style={{
                padding: '14px 30px',
                fontSize: 16,
                fontWeight: 900,
                borderRadius: 12,
                border: 'none',
                background: '#f59e0b',
                color: '#0f172a',
                cursor: 'pointer',
              }}
            >
              START HUMAN BATTLE
            </button>
            <button
              onClick={() => setShowShop(true)}
              style={{
                padding: '14px 20px',
                fontSize: 15,
                fontWeight: 800,
                borderRadius: 12,
                border: 'none',
                background: '#38bdf8',
                color: '#0f172a',
                cursor: 'pointer',
              }}
            >
              SKIN SHOP ({hud.coins})
            </button>
            <button
              onClick={() => setShowHelp(true)}
              style={{
                padding: '14px 20px',
                fontSize: 15,
                fontWeight: 800,
                borderRadius: 12,
                border: '1px solid #475569',
                background: '#1e293b',
                color: '#f8fafc',
                cursor: 'pointer',
              }}
            >
              HOW TO PLAY
            </button>
          </div>
        </div>
      )}

      {hud.phase === 'AIRDROP' && (
        <div
          style={{
            position: 'absolute',
            bottom: 40,
            left: '50%',
            transform: 'translateX(-50%)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <div style={{ background: 'rgba(15,23,42,0.85)', padding: '6px 14px', borderRadius: 8, fontSize: 13 }}>
            Jump near roads to grab a Jeep/Buggy or buildings for loot!
          </div>
          <button
            onClick={() => engineRef.current.dropFromPlane()}
            style={{
              padding: '14px 32px',
              fontSize: 18,
              fontWeight: 900,
              borderRadius: 12,
              border: 'none',
              background: '#22c55e',
              color: '#052e16',
              cursor: 'pointer',
            }}
          >
            PARACHUTE DROP NOW (SPACE)
          </button>
        </div>
      )}

      {hud.phase === 'PLAYING' && (
        <>
          <div
            style={{
              position: 'absolute',
              top: 12,
              left: 12,
              right: 12,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              pointerEvents: 'none',
            }}
          >
            <div style={{ background: 'rgba(15,23,42,0.85)', padding: '8px 12px', borderRadius: 8, fontSize: 13 }}>
              <div style={{ fontWeight: 800, color: '#22c55e' }}>
                HP: {hud.hp}/100 | ARMOR: {hud.armor}
              </div>
              <div style={{ color: '#f59e0b', fontWeight: 700, marginTop: 2 }}>
                {hud.inVehicle
                  ? 'DRIVING VEHICLE'
                  : `${hud.weaponName}: ${hud.reloading ? 'RELOADING...' : `${hud.ammo}/${hud.maxAmmo}`}`}
              </div>
            </div>

            <div style={{ display: 'flex', gap: 8, pointerEvents: 'auto' }}>
              <button
                onClick={() => setShowHelp(true)}
                style={{
                  background: 'rgba(15,23,42,0.88)',
                  color: '#38bdf8',
                  border: '1px solid #334155',
                  padding: '8px 12px',
                  borderRadius: 8,
                  fontWeight: 900,
                  cursor: 'pointer',
                }}
              >
                ? HELP
              </button>
              {hud.mode === 'SQUAD_4V4' ? (
                <div style={{ background: 'rgba(15,23,42,0.85)', padding: '8px 14px', borderRadius: 8, textAlign: 'center' }}>
                  <div style={{ fontSize: 11, color: '#94a3b8' }}>BLUE vs RED</div>
                  <div style={{ fontSize: 18, fontWeight: 900 }}>
                    <span style={{ color: '#38bdf8' }}>{hud.blueAlive}</span> -{' '}
                    <span style={{ color: '#ef4444' }}>{hud.redAlive}</span>
                  </div>
                </div>
              ) : (
                <div style={{ background: 'rgba(15,23,42,0.85)', padding: '8px 14px', borderRadius: 8, textAlign: 'center' }}>
                  <div style={{ fontSize: 11, color: '#94a3b8' }}>ALIVE</div>
                  <div style={{ fontSize: 18, fontWeight: 900 }}>{hud.aliveCount}</div>
                </div>
              )}
              <div style={{ background: 'rgba(15,23,42,0.85)', padding: '8px 14px', borderRadius: 8, textAlign: 'center' }}>
                <div style={{ fontSize: 11, color: '#94a3b8' }}>KILLS</div>
                <div style={{ fontSize: 18, fontWeight: 900, color: '#ef4444' }}>{hud.kills}</div>
              </div>
            </div>
          </div>

          {hud.bannerText && (
            <div
              style={{
                position: 'absolute',
                top: 72,
                left: '50%',
                transform: 'translateX(-50%)',
                background: 'rgba(245, 158, 11, 0.92)',
                color: '#0f172a',
                padding: '6px 16px',
                borderRadius: 8,
                fontWeight: 900,
                fontSize: 13,
                pointerEvents: 'none',
              }}
            >
              {hud.bannerText}
            </div>
          )}

          <div
            style={{
              position: 'absolute',
              top: 72,
              right: 12,
              fontSize: 11,
              color: '#cbd5e1',
              textAlign: 'right',
              pointerEvents: 'none',
            }}
          >
            {hud.killFeed.map((msg, idx) => (
              <div
                key={idx}
                style={{
                  background: 'rgba(15,23,42,0.72)',
                  padding: '3px 8px',
                  borderRadius: 4,
                  marginBottom: 3,
                }}
              >
                {msg}
              </div>
            ))}
          </div>

          <div
            onTouchStart={(e) => handleTouchStick('LEFT', e)}
            onTouchMove={(e) => handleTouchStick('LEFT', e)}
            onTouchEnd={() => resetStick('LEFT')}
            style={{
              position: 'absolute',
              bottom: 24,
              left: 24,
              width: 110,
              height: 110,
              borderRadius: '50%',
              background: 'rgba(255,255,255,0.12)',
              border: '2px solid rgba(255,255,255,0.3)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 11,
              color: '#e2e8f0',
            }}
          >
            {hud.inVehicle ? 'DRIVE' : 'MOVE'}
          </div>

          <div
            onTouchStart={(e) => handleTouchStick('RIGHT', e)}
            onTouchMove={(e) => handleTouchStick('RIGHT', e)}
            onTouchEnd={() => resetStick('RIGHT')}
            style={{
              position: 'absolute',
              bottom: 24,
              right: 24,
              width: 110,
              height: 110,
              borderRadius: '50%',
              background: 'rgba(239,68,68,0.18)',
              border: '2px solid rgba(239,68,68,0.5)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 11,
              color: '#fecaca',
            }}
          >
            AIM / FIRE
          </div>

          <div
            style={{
              position: 'absolute',
              bottom: 24,
              left: '50%',
              transform: 'translateX(-50%)',
              display: 'flex',
              gap: 8,
              flexWrap: 'wrap',
              justifyContent: 'center',
            }}
          >
            {(hud.nearVehicle || hud.inVehicle) && (
              <button
                onClick={() => {
                  const p = engineRef.current.getPlayer();
                  if (p) engineRef.current.toggleVehicle(p);
                }}
                style={{
                  padding: '10px 14px',
                  borderRadius: 10,
                  border: 'none',
                  fontWeight: 900,
                  fontSize: 12,
                  background: '#facc15',
                  color: '#0f172a',
                }}
              >
                {hud.inVehicle ? 'EXIT CAR [F]' : 'DRIVE [F]'}
              </button>
            )}
            <button
              onClick={() => {
                const p = engineRef.current.getPlayer();
                if (p) engineRef.current.activateSkill(p, performance.now());
              }}
              style={{
                padding: '10px 12px',
                borderRadius: 10,
                border: 'none',
                fontWeight: 800,
                fontSize: 12,
                background: hud.skillReadyIn > 0 ? '#334155' : '#38bdf8',
                color: hud.skillReadyIn > 0 ? '#94a3b8' : '#0f172a',
              }}
            >
              {hud.skillReadyIn > 0 ? `SKILL (${hud.skillReadyIn}s)` : `${hud.skill} [E]`}
            </button>
            <button
              onClick={() => {
                const p = engineRef.current.getPlayer();
                if (p) engineRef.current.useMedkit(p);
              }}
              style={{
                padding: '10px 12px',
                borderRadius: 10,
                border: 'none',
                fontWeight: 800,
                fontSize: 12,
                background: '#10b981',
                color: '#052e16',
              }}
            >
              MED ({hud.medkits}) [H]
            </button>
            <button
              onClick={() => {
                const p = engineRef.current.getPlayer();
                if (p) engineRef.current.throwGrenade(p, performance.now());
              }}
              style={{
                padding: '10px 12px',
                borderRadius: 10,
                border: 'none',
                fontWeight: 800,
                fontSize: 12,
                background: '#f97316',
                color: '#fff',
              }}
            >
              FRAG ({hud.grenades}) [G]
            </button>
            <button
              onClick={() => {
                const p = engineRef.current.getPlayer();
                if (p) engineRef.current.reloadWeapon(p, performance.now());
              }}
              style={{
                padding: '10px 12px',
                borderRadius: 10,
                border: 'none',
                fontWeight: 800,
                fontSize: 12,
                background: '#e2e8f0',
                color: '#0f172a',
              }}
            >
              RELOAD [R]
            </button>
            <button
              onClick={() => (engineRef.current.scopeZoom = !engineRef.current.scopeZoom)}
              style={{
                padding: '10px 12px',
                borderRadius: 10,
                border: 'none',
                fontWeight: 800,
                fontSize: 12,
                background: '#a855f7',
                color: '#fff',
              }}
            >
              4X SCOPE
            </button>
          </div>
        </>
      )}

      {hud.phase === 'GAMEOVER' && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.92)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 14,
          }}
        >
          <h2 style={{ fontSize: 34, fontWeight: 900, color: '#f59e0b' }}>
            {hud.mode === 'SQUAD_4V4'
              ? hud.blueAlive > 0
                ? 'BLUE SQUAD VICTORY!'
                : 'RED SQUAD WINS'
              : hud.rank === 1
              ? 'BOOYAH! WINNER WINNER!'
              : `RANK #${hud.rank} / ${hud.totalCount}`}
          </h2>
          <div style={{ fontSize: 18, fontWeight: 700 }}>
            Kills: {hud.kills} • Total Offline Coins: {hud.coins}
          </div>
          <div style={{ display: 'flex', gap: 12, marginTop: 10 }}>
            <button
              onClick={startNewGame}
              style={{
                padding: '14px 28px',
                fontSize: 16,
                fontWeight: 900,
                borderRadius: 12,
                border: 'none',
                background: '#22c55e',
                color: '#052e16',
                cursor: 'pointer',
              }}
            >
              PLAY AGAIN
            </button>
            <button
              onClick={() => {
                engineRef.current.phase = 'LOBBY';
                setHud(engineRef.current.getHudSnapshot(performance.now()));
              }}
              style={{
                padding: '14px 22px',
                fontSize: 15,
                fontWeight: 800,
                borderRadius: 12,
                border: '1px solid #475569',
                background: '#1e293b',
                color: '#fff',
                cursor: 'pointer',
              }}
            >
              LOBBY & SHOP
            </button>
          </div>
        </div>
      )}

      {showShop && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: 'rgba(2, 6, 23, 0.92)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20,
            zIndex: 50,
          }}
        >
          <div
            style={{
              background: '#1e293b',
              border: '1px solid #475569',
              borderRadius: 14,
              maxWidth: 480,
              width: '100%',
              padding: 20,
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ fontSize: 20, fontWeight: 900, color: '#38bdf8' }}>
                3D HUMAN OUTFIT SHOP (COINS: {hud.coins})
              </h2>
              <button
                onClick={() => setShowShop(false)}
                style={{
                  background: '#ef4444',
                  color: '#fff',
                  border: 'none',
                  borderRadius: 8,
                  padding: '6px 12px',
                  fontWeight: 800,
                  cursor: 'pointer',
                }}
              >
                CLOSE
              </button>
            </div>
            {(Object.keys(SKIN_COLORS) as SkinId[]).map((skinKey) => {
              const skin = SKIN_COLORS[skinKey];
              const unlocked = hud.unlockedSkins.includes(skinKey);
              const equipped = hud.equippedSkin === skinKey;
              return (
                <div
                  key={skinKey}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    background: '#0f172a',
                    padding: '10px 14px',
                    borderRadius: 10,
                    border: equipped ? '2px solid #22c55e' : '1px solid #334155',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span
                      style={{
                        width: 22,
                        height: 22,
                        borderRadius: '50%',
                        background: skin.css,
                        display: 'inline-block',
                      }}
                    />
                    <div>
                      <div style={{ fontWeight: 800 }}>{skin.name}</div>
                      <div style={{ fontSize: 12, color: '#94a3b8' }}>
                        {unlocked ? 'Unlocked' : `${skin.price} Offline Coins`}
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      engineRef.current.buyOrEquipSkin(skinKey);
                      setHud(engineRef.current.getHudSnapshot(performance.now()));
                    }}
                    style={{
                      padding: '8px 14px',
                      borderRadius: 8,
                      border: 'none',
                      fontWeight: 800,
                      cursor: 'pointer',
                      background: equipped ? '#22c55e' : unlocked ? '#38bdf8' : '#f59e0b',
                      color: '#0f172a',
                    }}
                  >
                    {equipped ? 'EQUIPPED' : unlocked ? 'EQUIP' : `BUY (${skin.price})`}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {showHelp && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: 'rgba(2, 6, 23, 0.92)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20,
            zIndex: 50,
          }}
        >
          <div
            style={{
              background: '#1e293b',
              border: '1px solid #475569',
              borderRadius: 14,
              maxWidth: 500,
              width: '100%',
              padding: 22,
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ fontSize: 20, fontWeight: 900, color: '#f59e0b' }}>
                HOW TO PLAY (3D HUMAN EDITION)
              </h2>
              <button
                onClick={() => setShowHelp(false)}
                style={{
                  background: '#ef4444',
                  color: '#fff',
                  border: 'none',
                  borderRadius: 8,
                  padding: '6px 12px',
                  fontWeight: 800,
                  cursor: 'pointer',
                }}
              >
                CLOSE
              </button>
            </div>
            <div style={{ fontSize: 13, lineHeight: 1.55, color: '#e2e8f0' }}>
              <p>
                <strong>1. Two Modes:</strong> Choose <strong>25-Player Battle Royale</strong> (parachute drop, loot, vehicles, shrinking zone) or <strong>4v4 Squad Clash Arena</strong> (instant 4 vs 4 human team gunfight).
              </p>
              <p style={{ marginTop: 8 }}>
                <strong>2. Drive Vehicles:</strong> Walk near a green Jeep or yellow Buggy and tap <strong>DRIVE [F]</strong> to drive fast and run over enemies.
              </p>
              <p style={{ marginTop: 8 }}>
                <strong>3. Supply Airdrops and Skins:</strong> Loot red airdrop crates for an instant <strong>AWM Sniper + Lv3 Armor</strong>, and spend earned offline coins in the <strong>Skin Shop</strong>.
              </p>
              <p style={{ marginTop: 8 }}>
                <strong>4. Controls:</strong> Mobile uses Left Stick (Move/Drive) + Right Stick (Aim/Fire). PC uses <strong>W A S D</strong>, Mouse Click, <strong>F</strong> (Drive), <strong>E</strong> (Skill), <strong>H</strong> (Med), <strong>G</strong> (Frag), <strong>R</strong> (Reload).
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
