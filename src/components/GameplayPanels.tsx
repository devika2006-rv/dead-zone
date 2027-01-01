import { X, Flag, Map as MapIcon, Hammer, Shield, ShoppingBag, Settings, Trophy } from 'lucide-react';
import {
  ACHIEVEMENTS,
  BASE_UPGRADES,
  CRAFTING_RECIPES,
  MAP_LANDMARKS,
  MISSIONS,
  TRADE_OFFERS,
} from '../gameplay/gameData';
import { useGameplay } from '../gameplay/GameplayStore';
import type { ColorblindMode, DifficultyMode, DynamicWeather, GameplayTab, GraphicsQuality, ResourceStock } from '../gameplay/types';

interface GameplayPanelsProps {
  open: boolean;
  tab: GameplayTab;
  onTabChange: (t: GameplayTab) => void;
  onClose: () => void;
  playerX: number;
  playerZ: number;
  characterName: string;
  zoneName: string;
  grantItem: (id: string, qty: number) => void;
  repairWeapon: () => boolean;
  notify: (msg: string) => void;
}

const TABS: { id: GameplayTab; label: string; icon: typeof Flag }[] = [
  { id: 'missions', label: 'Missions', icon: Flag },
  { id: 'map', label: 'Map', icon: MapIcon },
  { id: 'crafting', label: 'Craft', icon: Hammer },
  { id: 'base', label: 'Base', icon: Shield },
  { id: 'trade', label: 'Trade', icon: ShoppingBag },
  { id: 'settings', label: 'Settings', icon: Settings },
  { id: 'achievements', label: 'Awards', icon: Trophy },
];

function formatCost(cost: Partial<ResourceStock>): string {
  return (Object.keys(cost) as (keyof ResourceStock)[])
    .filter((k) => (cost[k] ?? 0) > 0)
    .map((k) => `${cost[k]} ${k}`)
    .join(', ');
}

export function GameplayPanels({
  open,
  tab,
  onTabChange,
  onClose,
  playerX,
  playerZ,
  characterName,
  zoneName,
  grantItem,
  repairWeapon,
  notify,
}: GameplayPanelsProps) {
  const g = useGameplay();
  if (!open) return null;

  // Map coords transform: X [-105..70], Z [-30..105] -> SVG [0..420] x [0..320]
  const toSvgX = (x: number) => ((x + 105) / 175) * 420;
  const toSvgY = (z: number) => ((z + 30) / 135) * 320;

  return (
    <div
      id="gameplay-hub-modal"
      className="dz-help-backdrop"
      style={{ zIndex: 82 }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="dz-help-window" style={{ width: 'min(920px, 100%)', height: 'min(640px, calc(100vh - 40px))' }}>
        <div className="dz-help-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <h2 className="font-display" style={{ margin: 0, fontSize: 20, letterSpacing: '0.16em', color: '#f1f5f9' }}>
              SURVIVAL OPERATIONS
            </h2>
            <span className="dz-help-paused-badge">{g.settings.difficulty.toUpperCase()}</span>
          </div>
          <button id="gameplay-hub-close-btn" className="dz-tool-btn" style={{ height: 32, padding: '0 12px' }} onClick={onClose}>
            <X size={13} />
            <span>Close</span>
          </button>
        </div>

        {/* Resource strip */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 14,
            padding: '7px 20px',
            borderBottom: '1px solid rgba(72, 92, 114, 0.4)',
            background: 'rgba(6, 11, 18, 0.9)',
            fontSize: 10,
            letterSpacing: '0.14em',
            color: '#9fb4cb',
          }}
        >
          <span>WOOD: <strong style={{ color: '#e6eff8' }}>{g.resources.wood}</strong></span>
          <span>METAL: <strong style={{ color: '#e6eff8' }}>{g.resources.metal}</strong></span>
          <span>CLOTH: <strong style={{ color: '#e6eff8' }}>{g.resources.cloth}</strong></span>
          <span>CHEM: <strong style={{ color: '#e6eff8' }}>{g.resources.chemicals}</strong></span>
          <span>COMP: <strong style={{ color: '#e6eff8' }}>{g.resources.components}</strong></span>
          <span>FUEL: <strong style={{ color: '#e6eff8' }}>{g.resources.fuel}</strong></span>
          <span style={{ marginLeft: 'auto', color: '#e6be7a' }}>BASE DEF: {g.baseDefense}%</span>
        </div>

        <div className="dz-help-body">
          <nav className="dz-help-nav" style={{ width: 168 }}>
            {TABS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                id={`hub-tab-${id}`}
                onClick={() => onTabChange(id)}
                className="dz-help-nav-btn"
                style={{
                  borderColor: tab === id ? 'rgba(148, 190, 232, 0.55)' : 'transparent',
                  background: tab === id ? 'rgba(28, 44, 64, 0.85)' : 'transparent',
                  color: tab === id ? '#fff' : '#96a9be',
                }}
              >
                <Icon size={13} />
                <span>{label}</span>
              </button>
            ))}
          </nav>

          <div className="dz-help-content" style={{ gap: 12 }}>
            {tab === 'missions' && (
              <>
                {g.ending && (
                  <div className="dz-help-note" style={{ borderColor: 'rgba(130, 210, 150, 0.55)', color: '#c4eccd' }}>
                    <strong>ENDING REACHED: {g.ending.replace('_', ' ').toUpperCase()}</strong> — New Game+ unlocked!
                  </div>
                )}
                {MISSIONS.map((m) => {
                  const st = g.missionStatus[m.id];
                  const isAct = m.id === g.activeMissionId;
                  return (
                    <div
                      key={m.id}
                      className="dz-help-card"
                      style={{
                        borderColor: st === 'completed' ? 'rgba(105, 168, 120, 0.5)' : isAct ? 'rgba(235, 190, 110, 0.65)' : undefined,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <strong>{m.title} ({m.category.toUpperCase()})</strong>
                        <span style={{ fontSize: 9, color: st === 'completed' ? '#88ca97' : '#e6be7a' }}>
                          {st.toUpperCase()}
                        </span>
                      </div>
                      <p style={{ marginTop: 4 }}>{m.description}</p>
                      <div style={{ marginTop: 6, fontSize: 10, color: '#9bc0e6' }}>
                        Objective: {m.objectiveLabel} · Reward: {m.rewardText}
                      </div>
                      {st !== 'completed' && m.trigger.kind !== 'finale_choice' && (
                        <button
                          id={`track-btn-${m.id}`}
                          className="dz-tool-btn"
                          style={{ height: 24, fontSize: 9, padding: '0 10px', marginTop: 7 }}
                          onClick={() => {
                            g.setActiveMissionId(m.id);
                            g.setWaypoint(m.targetCoords);
                            notify(`Tracking: ${m.title}`);
                          }}
                        >
                          Track Waypoint
                        </button>
                      )}
                      {st !== 'completed' && m.trigger.kind === 'finale_choice' && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                          <button className="dz-tool-btn" style={{ height: 26, fontSize: 9 }} onClick={() => g.chooseEnding('expose_truth', notify)}>
                            Ending: Expose the Truth
                          </button>
                          <button className="dz-tool-btn" style={{ height: 26, fontSize: 9 }} onClick={() => g.chooseEnding('seal_district', notify)}>
                            Ending: Seal the District
                          </button>
                          <button className="dz-tool-btn" style={{ height: 26, fontSize: 9 }} onClick={() => g.chooseEnding('rebuild_haven', notify)}>
                            Ending: Rebuild Safe Zone
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </>
            )}

            {tab === 'map' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ fontSize: 10.5, color: '#9ab0c7' }}>
                  Click anywhere on the map to set a custom compass waypoint. Undiscovered secrets stay concealed until explored.
                </div>
                <svg
                  id="tactical-map-svg"
                  viewBox="0 0 420 320"
                  style={{ width: '100%', maxHeight: 360, background: '#0c131d', border: '1px solid rgba(100, 130, 162, 0.45)', cursor: 'crosshair' }}
                  onClick={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const sx = ((e.clientX - rect.left) / rect.width) * 420;
                    const sy = ((e.clientY - rect.top) / rect.height) * 320;
                    const wx = Number(((sx / 420) * 175 - 105).toFixed(1));
                    const wz = Number(((sy / 320) * 135 - 30).toFixed(1));
                    g.setWaypoint([wx, wz]);
                    notify(`Custom waypoint placed at (${wx}m, ${wz}m)`);
                  }}
                >
                  {/* Main Road & streets */}
                  <line x1={0} y1={toSvgY(56)} x2={420} y2={toSvgY(56)} stroke="#283444" strokeWidth={10} />
                  <line x1={toSvgX(0)} y1={toSvgY(42)} x2={toSvgX(0)} y2={toSvgY(95)} stroke="#283444" strokeWidth={8} />
                  {/* Hospital U-shape footprint */}
                  <path
                    d={`M ${toSvgX(-28)} ${toSvgY(-12)} H ${toSvgX(28)} V ${toSvgY(22)} H ${toSvgX(14)} V ${toSvgY(4)} H ${toSvgX(-14)} V ${toSvgY(22)} H ${toSvgX(-28)} Z`}
                    fill="#263342"
                    stroke="#597494"
                    strokeWidth={1.5}
                  />
                  {/* Landmarks */}
                  {MAP_LANDMARKS.map((lm) => {
                    const disc = g.discoveredLandmarks.includes(lm.id);
                    if (lm.secret && !disc) return null;
                    const alignLeft = lm.id === 'pharmacy' || lm.id === 'lab' || lm.id === 'petrol' || lm.id === 'grocery1';
                    const dy = lm.id === 'pharmacy' ? -4 : lm.id === 'lab' ? 8 : lm.id === 'courtyard' ? 12 : 3;
                    return (
                      <g key={lm.id}>
                        <circle cx={toSvgX(lm.x)} cy={toSvgY(lm.z)} r={disc ? 4 : 3} fill={disc ? '#8db8e6' : '#4a5c70'} />
                        <text
                          x={toSvgX(lm.x) + (alignLeft ? -7 : 7)}
                          y={toSvgY(lm.z) + dy}
                          textAnchor={alignLeft ? 'end' : 'start'}
                          fontSize={8.5}
                          fill={disc ? '#d8e6f5' : '#6c8096'}
                        >
                          {lm.label}
                        </text>
                      </g>
                    );
                  })}
                  {/* Custom / Mission Waypoint */}
                  {g.waypoint && (
                    <polygon
                      points={`${toSvgX(g.waypoint[0])},${toSvgY(g.waypoint[1]) - 6} ${toSvgX(g.waypoint[0]) + 5},${toSvgY(g.waypoint[1])} ${toSvgX(g.waypoint[0])},${toSvgY(g.waypoint[1]) + 6} ${toSvgX(g.waypoint[0]) - 5},${toSvgY(g.waypoint[1])}`}
                      fill="#f0c36d"
                    />
                  )}
                  {/* Player marker */}
                  <circle cx={toSvgX(playerX)} cy={toSvgY(playerZ)} r={5} fill="#6ed691" stroke="#08120c" strokeWidth={1.5} />
                </svg>
                <div style={{ fontSize: 10, color: '#8ea5bd' }}>
                  Discovered: {g.discoveredLandmarks.length} / {MAP_LANDMARKS.length} landmarks · Player: ({playerX.toFixed(0)}m, {playerZ.toFixed(0)}m)
                </div>
              </div>
            )}

            {tab === 'crafting' && (
              <div className="dz-help-grid">
                {CRAFTING_RECIPES.map((r) => {
                  const ok = g.canAfford(r.cost);
                  return (
                    <div key={r.id} className="dz-help-card">
                      <strong>{r.name}</strong>
                      <p>{r.description}</p>
                      <div style={{ marginTop: 6, fontSize: 10, color: ok ? '#8ec499' : '#d68f89' }}>
                        Cost: {formatCost(r.cost)}
                      </div>
                      <button
                        id={`craft-btn-${r.id}`}
                        className="dz-tool-btn"
                        disabled={!ok}
                        style={{ height: 26, fontSize: 9, padding: '0 10px', marginTop: 7, opacity: ok ? 1 : 0.45 }}
                        onClick={() => g.craftRecipe(r.id, grantItem, repairWeapon, notify)}
                      >
                        Craft
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {tab === 'base' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div className="dz-help-note">
                  <span>St. Jude Courtyard Safe Zone · Current Defense Rating: <strong>{g.baseDefense}%</strong></span>
                </div>
                <div className="dz-help-grid">
                  {BASE_UPGRADES.map((u) => {
                    const built = g.baseUpgrades.includes(u.id);
                    const ok = !built && g.canAfford(u.cost);
                    return (
                      <div key={u.id} className="dz-help-card" style={{ borderColor: built ? 'rgba(110, 178, 128, 0.55)' : undefined }}>
                        <strong>{u.name} {built ? '✓ BUILT' : ''}</strong>
                        <p>{u.description}</p>
                        <div style={{ marginTop: 5, fontSize: 10, color: '#9bc0e6' }}>{u.bonusText}</div>
                        {!built && (
                          <>
                            <div style={{ marginTop: 4, fontSize: 10, color: ok ? '#8ec499' : '#d68f89' }}>
                              Cost: {formatCost(u.cost)}
                            </div>
                            <button
                              id={`base-btn-${u.id}`}
                              className="dz-tool-btn"
                              disabled={!ok}
                              style={{ height: 26, fontSize: 9, marginTop: 7, opacity: ok ? 1 : 0.45 }}
                              onClick={() => g.buyBaseUpgrade(u.id, notify)}
                            >
                              Construct
                            </button>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {tab === 'trade' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', gap: 12, fontSize: 11, color: '#cbd8e6' }}>
                  <span>St. Jude Survivors Rep: <strong>{g.factionRep.st_jude}</strong></span>
                  <span>Precinct Remnants Rep: <strong>{g.factionRep.precinct}</strong></span>
                </div>
                <div className="dz-help-grid">
                  {TRADE_OFFERS.map((o) => {
                    const repOk = g.factionRep[o.factionId] >= o.minReputation;
                    const resOk = g.canAfford(o.give);
                    const ok = repOk && resOk;
                    return (
                      <div key={o.id} className="dz-help-card">
                        <strong>{o.label}</strong>
                        <div style={{ marginTop: 5, fontSize: 10, color: resOk ? '#8ec499' : '#d68f89' }}>
                          Give: {formatCost(o.give)}
                        </div>
                        <div style={{ fontSize: 9.5, color: '#8ea5bd', marginTop: 2 }}>
                          Min Rep: {o.minReputation} ({o.factionId === 'st_jude' ? 'St. Jude' : 'Precinct'})
                        </div>
                        <button
                          id={`trade-btn-${o.id}`}
                          className="dz-tool-btn"
                          disabled={!ok}
                          style={{ height: 26, fontSize: 9, marginTop: 7, opacity: ok ? 1 : 0.45 }}
                          onClick={() => g.executeTrade(o.id, grantItem, notify)}
                        >
                          Trade
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {tab === 'settings' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div>
                  <div style={{ fontSize: 9, letterSpacing: '0.2em', color: '#8fa4bc', marginBottom: 5 }}>DIFFICULTY</div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    {(['easy', 'normal', 'hardcore'] as DifficultyMode[]).map((d) => (
                      <button
                        key={d}
                        className="dz-tool-btn"
                        style={{ flex: 1, height: 28, borderColor: g.settings.difficulty === d ? '#e2e8f0' : undefined }}
                        onClick={() => g.updateSettings({ difficulty: d })}
                      >
                        {d}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: 9, letterSpacing: '0.2em', color: '#8fa4bc', marginBottom: 5 }}>GRAPHICS QUALITY</div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    {(['low', 'medium', 'high', 'ultra'] as GraphicsQuality[]).map((q) => (
                      <button
                        key={q}
                        id={`gfx-btn-${q}`}
                        className="dz-tool-btn"
                        style={{ flex: 1, height: 28, borderColor: (g.settings.graphicsQuality ?? 'medium') === q ? '#e2e8f0' : undefined }}
                        onClick={() => g.updateSettings({ graphicsQuality: q })}
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: 9, letterSpacing: '0.2em', color: '#8fa4bc', marginBottom: 5 }}>WEATHER &amp; TIME</div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {(['fog', 'rain_light', 'rain_heavy', 'storm'] as DynamicWeather[]).map((w) => (
                      <button
                        key={w}
                        className="dz-tool-btn"
                        style={{ height: 26, fontSize: 9, borderColor: g.weather === w ? '#e2e8f0' : undefined }}
                        onClick={() => g.setWeatherManual(w)}
                      >
                        {w.replace('_', ' ')}
                      </button>
                    ))}
                    <button className="dz-tool-btn" style={{ height: 26, fontSize: 9 }} onClick={() => g.setWorldHourManual(6.5)}>Dawn</button>
                    <button className="dz-tool-btn" style={{ height: 26, fontSize: 9 }} onClick={() => g.setWorldHourManual(13.0)}>Day</button>
                    <button className="dz-tool-btn" style={{ height: 26, fontSize: 9 }} onClick={() => g.setWorldHourManual(23.2)}>Night</button>
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 9, letterSpacing: '0.2em', color: '#8fa4bc' }}>
                    <span>MOUSE SENSITIVITY</span>
                    <span style={{ color: '#e6eff8' }}>{(g.settings.mouseSensitivity ?? 1).toFixed(2)}×</span>
                  </div>
                  <input
                    id="settings-mouse-sens"
                    type="range"
                    min={0.4}
                    max={2.2}
                    step={0.05}
                    value={g.settings.mouseSensitivity ?? 1}
                    onChange={(e) => g.updateSettings({ mouseSensitivity: Number(e.target.value) })}
                    style={{ width: '100%', accentColor: '#88b6e6' }}
                  />
                </div>

                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button className="dz-tool-btn" style={{ height: 28, fontSize: 9 }} onClick={() => g.updateSettings({ showCompass: !g.settings.showCompass })}>
                    Compass: {g.settings.showCompass ? 'ON' : 'OFF'}
                  </button>
                  <button className="dz-tool-btn" style={{ height: 28, fontSize: 9 }} onClick={() => g.updateSettings({ showObjectiveHud: !g.settings.showObjectiveHud })}>
                    Objectives: {g.settings.showObjectiveHud ? 'ON' : 'OFF'}
                  </button>
                  <button className="dz-tool-btn" style={{ height: 28, fontSize: 9 }} onClick={() => g.updateSettings({ permadeath: !g.settings.permadeath })}>
                    Permadeath: {g.settings.permadeath ? 'ON' : 'OFF'}
                  </button>
                </div>

                <div>
                  <div style={{ fontSize: 9, letterSpacing: '0.2em', color: '#8fa4bc', marginBottom: 5 }}>COLOR-BLIND ACCESSIBILITY</div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    {(['none', 'deuteranopia', 'protanopia', 'tritanopia'] as ColorblindMode[]).map((cb) => (
                      <button
                        key={cb}
                        className="dz-tool-btn"
                        style={{ height: 26, fontSize: 9, borderColor: g.settings.colorblindMode === cb ? '#e2e8f0' : undefined }}
                        onClick={() => g.updateSettings({ colorblindMode: cb })}
                      >
                        {cb}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: 9, letterSpacing: '0.2em', color: '#8fa4bc', marginBottom: 5 }}>MULTI-SLOT WORLD SAVES</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {([1, 2, 3] as const).map((slot) => {
                      const info = g.saveSlots.find((s) => s.slot === slot);
                      return (
                        <div key={slot} className="dz-help-row" style={{ gridTemplateColumns: '1fr auto' }}>
                          <div style={{ fontSize: 10 }}>
                            <strong>Slot {slot}:</strong>{' '}
                            {info ? `${info.characterName} · ${info.missionCount} done · ${info.zoneName} (${info.savedAt})` : 'Empty'}
                          </div>
                          <div style={{ display: 'flex', gap: 5 }}>
                            <button className="dz-tool-btn" style={{ height: 24, fontSize: 9 }} onClick={() => g.saveToSlot(slot, characterName, zoneName, notify)}>
                              Save
                            </button>
                            <button className="dz-tool-btn" style={{ height: 24, fontSize: 9 }} disabled={!info} onClick={() => g.loadFromSlot(slot, notify)}>
                              Load
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {tab === 'achievements' && (
              <>
                <div className="dz-help-note">
                  <span>Kills: <strong>{g.kills}</strong> · Headshots: <strong>{g.headshots}</strong> · Bosses Defeated: <strong>{g.bossesKilled.length}/2</strong> · Crafted: <strong>{g.craftedCount}</strong> · Driven: <strong>{Math.round(g.driveDistance)}m</strong></span>
                </div>
                <div className="dz-help-grid">
                  {ACHIEVEMENTS.map((a) => {
                    const done = g.achievements.includes(a.id);
                    return (
                      <div key={a.id} className="dz-help-card" style={{ borderColor: done ? 'rgba(235, 190, 110, 0.65)' : undefined, opacity: done ? 1 : 0.62 }}>
                        <strong>{done ? '🏆 ' : '○ '}{a.title}</strong>
                        <p>{a.description}</p>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
