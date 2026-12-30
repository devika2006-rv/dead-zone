import { X, Heart, Package, Users, Save, MessageSquare, Skull, ArrowRightLeft } from 'lucide-react';
import { ITEM_CATALOG } from '../characters/characterRoster';
import { getCarryCapacity, getCarryWeight, useCharacters } from '../characters/CharacterStore';
import type { CompanionCommand, GroupRole } from '../characters/types';
import type { CharacterAudioManager } from '../characters/CharacterAudioManager';

export type ActivePanel = null | 'inventory' | 'status' | 'party' | 'save' | 'dialogue';

interface CharacterPanelsProps {
  panel: ActivePanel;
  dialogueTargetId: string | null;
  onClose: () => void;
  charAudio: CharacterAudioManager;
  onSwitchSuccess: (pos: [number, number, number], yaw: number, pitch: number) => void;
  onRespawn: (pos: [number, number, number], yaw: number, pitch: number) => void;
}

const COMMANDS: CompanionCommand[] = [
  'follow',
  'stay',
  'hide',
  'defend',
  'search',
  'heal',
  'regroup',
  'stop',
];

const ROLES: GroupRole[] = ['guard', 'medic', 'scavenger', 'fighter', 'collector'];

export function CharacterPanels({
  panel,
  dialogueTargetId,
  onClose,
  charAudio,
  onSwitchSuccess,
  onRespawn,
}: CharacterPanelsProps) {
  const {
    profiles,
    characters,
    activeId,
    activeProfile,
    activeState,
    useItem,
    dropItem,
    equipItem,
    transferItem,
    reloadActiveWeapon,
    switchCharacter,
    setCompanionCommand,
    setCompanionRole,
    chooseDialogueOption,
    saveGame,
    loadGame,
    resetSave,
    lastSaveTime,
    respawnActiveAtCheckpoint,
  } = useCharacters();

  // Death & Respawn Overlay
  if (activeState.injuries.dead) {
    return (
      <div className="dz-entry" style={{ zIndex: 48 }}>
        <div className="dz-entry-card">
          <Skull size={40} color="#cf6666" style={{ marginBottom: 14 }} />
          <h2 className="font-display dz-title" style={{ fontSize: 44, color: '#e6b4b4' }}>
            {activeProfile.name}
          </h2>
          <p className="dz-subtitle">
            Critical trauma overwhelmed your survivor. Respawn at your last saved checkpoint without losing world progress.
          </p>
          <button
            className="dz-enter-btn"
            onClick={() => {
              const pose = respawnActiveAtCheckpoint();
              onRespawn(pose.pos, pose.yaw, pose.pitch);
            }}
          >
            Respawn at Checkpoint
          </button>
        </div>
      </div>
    );
  }

  if (!panel) return null;

  const weight = getCarryWeight(activeState.inventory);
  const cap = getCarryCapacity(activeState);
  const recruitedOthers = profiles.filter((p) => p.id !== activeId && characters[p.id]?.isRecruited);

  const shellStyle: React.CSSProperties = {
    position: 'fixed',
    right: 16,
    top: 64,
    bottom: 52,
    width: 390,
    zIndex: 35,
    display: 'flex',
    flexDirection: 'column',
    background: 'rgba(8, 13, 20, 0.94)',
    border: '1px solid rgba(110, 136, 166, 0.5)',
    backdropFilter: 'blur(12px)',
    overflow: 'hidden',
  };

  if (panel === 'dialogue' && dialogueTargetId) {
    const prof = profiles.find((p) => p.id === dialogueTargetId);
    const st = characters[dialogueTargetId];
    if (!prof || !st) return null;
    return (
      <div style={{ ...shellStyle, left: '50%', right: 'auto', top: 'auto', bottom: 68, transform: 'translateX(-50%)', width: 540, height: 'auto', maxHeight: 380 }}>
        <div className="dz-drawer-head">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <MessageSquare size={12} /> {prof.name} · {prof.profession}
          </span>
          <button className="dz-tool-btn" style={{ height: 24, padding: '0 8px' }} onClick={onClose}>
            <X size={12} />
          </button>
        </div>
        <div style={{ padding: 16, fontSize: 12, lineHeight: 1.6, color: '#dce4ee' }}>
          <div style={{ fontSize: 10, color: '#8fa4bc', marginBottom: 8 }}>
            Trust {st.relationship.trust}% · Loyalty {st.relationship.loyalty}% · Opinion: {st.relationship.opinion}
          </div>
          <p style={{ margin: '0 0 10px' }}>&ldquo;{prof.dialogue.greeting}&rdquo;</p>
          <p style={{ margin: '0 0 14px', color: '#9fb0c4', fontSize: 11 }}>{prof.dialogue.hospitalMemory}</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {prof.dialogue.choices.map((ch) => (
              <button
                key={ch.id}
                className="dz-loc-btn"
                style={{ padding: '9px 12px', borderColor: 'rgba(110, 140, 174, 0.35)' }}
                onClick={() => {
                  chooseDialogueOption(prof.id, ch);
                  charAudio.speak(ch.response, prof.voiceProfile, true);
                  onClose();
                }}
              >
                <span>{ch.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <aside style={shellStyle}>
      <div className="dz-drawer-head">
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
          {panel === 'inventory' && <><Package size={13} /> Inventory · {weight}/{cap} kg</>}
          {panel === 'status' && <><Heart size={13} /> Health, Survival &amp; Skills</>}
          {panel === 'party' && <><Users size={13} /> Party, Switching &amp; Roles</>}
          {panel === 'save' && <><Save size={13} /> Save &amp; Checkpoints</>}
        </span>
        <button className="dz-tool-btn" style={{ height: 24, padding: '0 8px' }} onClick={onClose}>
          <X size={12} />
        </button>
      </div>

      <div style={{ flex: 1, overflowY: 'auto', padding: 14, fontSize: 11, color: '#d0dae6' }}>
        {panel === 'inventory' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ padding: 8, background: 'rgba(20, 32, 46, 0.65)', border: '1px solid rgba(90, 118, 148, 0.35)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span>
                Equipped: <strong>{activeState.equipped.weaponItemId ? ITEM_CATALOG[activeState.equipped.weaponItemId]?.name : 'Empty Hands'}</strong>
              </span>
              {activeState.equipped.weaponItemId === 'pistol_9mm' && (
                <button
                  className="dz-tool-btn"
                  style={{ height: 24, padding: '0 8px', fontSize: 9 }}
                  onClick={() => {
                    if (reloadActiveWeapon()) charAudio.playWeaponReload();
                  }}
                >
                  Reload (R)
                </button>
              )}
            </div>
            {activeState.inventory.map((entry) => {
              const def = ITEM_CATALOG[entry.itemId];
              if (!def) return null;
              const isEq = activeState.equipped.weaponItemId === entry.itemId || activeState.equipped.backpackItemId === entry.itemId;
              return (
                <div
                  key={entry.itemId}
                  style={{
                    padding: 9,
                    background: isEq ? 'rgba(34, 56, 78, 0.6)' : 'rgba(16, 24, 34, 0.72)',
                    border: isEq ? '1px solid rgba(150, 192, 232, 0.55)' : '1px solid rgba(72, 92, 114, 0.35)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <strong>{def.name} ×{entry.qty}</strong>
                    <span style={{ color: '#8295aa', fontSize: 10 }}>
                      {(def.weight * entry.qty).toFixed(2)} kg
                      {entry.ammoInMag !== undefined ? ` · Mag ${entry.ammoInMag}/${def.magSize}` : ''}
                    </span>
                  </div>
                  <div style={{ color: '#8fa4bc', fontSize: 10, margin: '4px 0 7px' }}>{def.description}</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                    {def.effects && (
                      <button className="dz-tool-btn" style={{ height: 24, fontSize: 9, padding: '0 8px' }} onClick={() => useItem(activeId, entry.itemId)}>
                        Use
                      </button>
                    )}
                    {(def.category === 'weapon' || def.category === 'tool' || def.category === 'backpack') && (
                      <button className="dz-tool-btn" style={{ height: 24, fontSize: 9, padding: '0 8px' }} onClick={() => equipItem(activeId, entry.itemId)}>
                        {isEq ? 'Unequip' : 'Equip'}
                      </button>
                    )}
                    {recruitedOthers[0] && (
                      <button
                        className="dz-tool-btn"
                        style={{ height: 24, fontSize: 9, padding: '0 8px' }}
                        onClick={() => transferItem(activeId, recruitedOthers[0].id, entry.itemId)}
                      >
                        <ArrowRightLeft size={10} /> Give to {recruitedOthers[0].name.replace(/^Dr\.\s+/i, '').split(' ')[0]}
                      </button>
                    )}
                    <button className="dz-tool-btn" style={{ height: 24, fontSize: 9, padding: '0 8px', color: '#df9a94' }} onClick={() => dropItem(activeId, entry.itemId)}>
                      Drop
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {panel === 'status' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div>
              <div style={{ fontSize: 10, letterSpacing: '0.2em', color: '#8fa4bc', marginBottom: 6 }}>
                HEALTH &amp; INJURIES ({Math.round(activeState.health)}%)
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, fontSize: 10 }}>
                <span>Head: {Math.round(activeState.injuries.head)}%</span>
                <span>Torso: {Math.round(activeState.injuries.torso)}%</span>
                <span>L-Arm: {Math.round(activeState.injuries.leftArm)}%</span>
                <span>R-Arm: {Math.round(activeState.injuries.rightArm)}%</span>
                <span>L-Leg: {Math.round(activeState.injuries.leftLeg)}%</span>
                <span>R-Leg: {Math.round(activeState.injuries.rightLeg)}%</span>
              </div>
              <div style={{ marginTop: 6, fontSize: 10, color: activeState.injuries.bleeding || activeState.injuries.fracture ? '#f0948a' : '#80b08a' }}>
                {activeState.injuries.bleeding ? 'BLEEDING · ' : ''}
                {activeState.injuries.fracture ? 'FRACTURE · ' : ''}
                Pain: {Math.round(activeState.injuries.pain)}%
              </div>
            </div>

            <div>
              <div style={{ fontSize: 10, letterSpacing: '0.2em', color: '#8fa4bc', marginBottom: 6 }}>SURVIVAL NEEDS</div>
              {(
                [
                  ['Hunger', activeState.needs.hunger, '#b89658'],
                  ['Thirst', activeState.needs.thirst, '#5e8eb8'],
                  ['Sleep', activeState.needs.sleep, '#7f78b3'],
                  ['Stamina', activeState.needs.stamina, '#70a87c'],
                  ['Infection', activeState.needs.infection, '#ba5b56'],
                  ['Fatigue', activeState.needs.fatigue, '#a88460'],
                  ['Sanity', activeState.needs.sanity, '#689ea8'],
                ] as const
              ).map(([lbl, val, col]) => (
                <div key={lbl} style={{ marginBottom: 6 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10 }}>
                    <span>{lbl}</span>
                    <span>{Math.round(val)}%</span>
                  </div>
                  <div style={{ height: 5, background: 'rgba(28, 38, 52, 0.9)' }}>
                    <div style={{ height: '100%', width: `${Math.max(0, Math.min(100, val))}%`, background: col }} />
                  </div>
                </div>
              ))}
              <div style={{ fontSize: 10, color: '#9ab0c7' }}>Body Temp: {activeState.needs.temperature.toFixed(1)} °C</div>
            </div>

            <div>
              <div style={{ fontSize: 10, letterSpacing: '0.2em', color: '#8fa4bc', marginBottom: 6 }}>SKILLS</div>
              {Object.entries(activeState.skills).map(([k, v]) => (
                <div key={k} style={{ marginBottom: 5 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, textTransform: 'uppercase' }}>
                    <span>{k}</span>
                    <span>{Math.round(v)}</span>
                  </div>
                  <div style={{ height: 4, background: 'rgba(28, 38, 52, 0.9)' }}>
                    <div style={{ height: '100%', width: `${v}%`, background: activeProfile.stageAccent }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {panel === 'party' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ fontSize: 10, letterSpacing: '0.18em', color: '#8fa4bc' }}>GROUP COMMANDS</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
              {COMMANDS.map((cmd) => (
                <button key={cmd} className="dz-tool-btn" style={{ height: 26, fontSize: 9, padding: '0 8px' }} onClick={() => setCompanionCommand('all', cmd)}>
                  {cmd}
                </button>
              ))}
            </div>

            <div style={{ fontSize: 10, letterSpacing: '0.18em', color: '#8fa4bc', marginTop: 6 }}>SURVIVORS &amp; SWITCHING</div>
            {profiles.map((p) => {
              const st = characters[p.id];
              const isAct = p.id === activeId;
              return (
                <div
                  key={p.id}
                  style={{
                    padding: 9,
                    background: isAct ? 'rgba(34, 56, 80, 0.65)' : 'rgba(16, 24, 34, 0.72)',
                    border: isAct ? `1px solid ${p.stageAccent}` : '1px solid rgba(72, 92, 114, 0.35)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong>{p.name}</strong>
                    <span style={{ fontSize: 9, color: '#94a9bf' }}>
                      {isAct ? 'ACTIVE' : st.injuries.dead ? 'DECEASED' : st.isRecruited ? st.command.toUpperCase() : 'UNRECRUITED'}
                    </span>
                  </div>
                  <div style={{ fontSize: 10, color: '#8295aa', margin: '3px 0 6px' }}>
                    HP {Math.round(st.health)}% · Trust {st.relationship.trust}% · Role: {st.role}
                  </div>
                  {!isAct && st.isRecruited && !st.injuries.dead && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                      <button
                        className="dz-tool-btn"
                        style={{ height: 24, fontSize: 9, padding: '0 8px' }}
                        onClick={() => {
                          const pose = switchCharacter(p.id);
                          if (pose) onSwitchSuccess(pose.pos, pose.yaw, pose.pitch);
                        }}
                      >
                        Switch
                      </button>
                      <select
                        value={st.role}
                        onChange={(e) => setCompanionRole(p.id, e.target.value as GroupRole)}
                        style={{ height: 24, background: '#0e1722', color: '#dbe4ee', border: '1px solid rgba(100,120,140,0.5)', fontSize: 10 }}
                      >
                        {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                      </select>
                      <button className="dz-tool-btn" style={{ height: 24, fontSize: 9, padding: '0 8px' }} onClick={() => {
                        setCompanionCommand(p.id, 'follow');
                        charAudio.playCompanionCallout('ack_follow', p.name, "Right behind you. Let's stay together.");
                      }}>
                        Follow
                      </button>
                      <button className="dz-tool-btn" style={{ height: 24, fontSize: 9, padding: '0 8px' }} onClick={() => {
                        setCompanionCommand(p.id, 'stay');
                        charAudio.playCompanionCallout('ack_stay', p.name, "Holding position here. Call when it's clear.");
                      }}>
                        Stay
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {panel === 'save' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ fontSize: 11, color: '#9ab0c7' }}>
              Last Saved: {lastSaveTime ?? 'Not saved yet'}
            </div>
            <button className="dz-tool-btn" style={{ height: 34 }} onClick={() => saveGame(false)}>
              Save Progress
            </button>
            <button className="dz-tool-btn" style={{ height: 34 }} onClick={() => saveGame(true)}>
              Set Checkpoint Here &amp; Save
            </button>
            <button
              className="dz-tool-btn"
              style={{ height: 34 }}
              onClick={() => {
                const pose = loadGame();
                if (pose) onSwitchSuccess(pose.pos, pose.yaw, pose.pitch);
              }}
            >
              Load Last Save
            </button>
            <button className="dz-tool-btn" style={{ height: 34, color: '#df9a94' }} onClick={() => resetSave()}>
              Reset Save Data
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
