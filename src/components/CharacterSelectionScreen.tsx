import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { Volume2, Play, RotateCw, Shield, Sparkles, BookOpen, Shirt, HelpCircle, ArrowLeft } from 'lucide-react';
import {
  GLOVE_OPTIONS,
  JACKET_OPTIONS,
  MAIN_CHARACTERS,
  SHIRT_OPTIONS,
  SHOE_OPTIONS,
  TROUSER_OPTIONS,
} from '../characters/characterRoster';
import { animateCharacterRig, buildCharacterRig } from '../characters/CharacterModelBuilder';
import type { CharacterRig } from '../characters/CharacterModelBuilder';
import type { AccessoryKind, BackpackKind, CharacterRuntimeState } from '../characters/types';
import { useCharacters } from '../characters/CharacterStore';
import type { CharacterAudioManager } from '../characters/CharacterAudioManager';

interface SelectionStageProps {
  characters: Record<string, CharacterRuntimeState>;
  selectedId: string;
  onPickCharacter: (id: string) => void;
  spinOffset: number;
  introPulse: number;
}

const STAGE_SLOTS: { x: number; z: number; yaw: number }[] = [
  { x: -3.8, z: -0.9, yaw: 0.42 },
  { x: -2.25, z: -0.25, yaw: 0.22 },
  { x: -0.78, z: 0.15, yaw: 0.08 },
  { x: 0.78, z: 0.15, yaw: -0.08 },
  { x: 2.25, z: -0.25, yaw: -0.22 },
  { x: 3.8, z: -0.9, yaw: -0.42 },
];

function SelectionStageScene({
  characters,
  selectedId,
  onPickCharacter,
  spinOffset,
  introPulse,
}: SelectionStageProps) {
  const { camera } = useThree();
  const camPosRef = useRef(new THREE.Vector3(0, 2.0, 6.2));
  const camLookRef = useRef(new THREE.Vector3(0, 1.2, 0));
  const introTimerRef = useRef(0);
  const lastPulseRef = useRef(introPulse);

  const rigs = useMemo(() => {
    const map = new Map<string, CharacterRig>();
    MAIN_CHARACTERS.forEach((prof, idx) => {
      const rig = buildCharacterRig(prof, characters[prof.id]?.customization);
      const slot = STAGE_SLOTS[idx];
      rig.root.position.set(slot.x, 0, slot.z);
      rig.root.rotation.y = slot.yaw;
      rig.setHeldWeapon(characters[prof.id]?.equipped.weaponItemId ?? null);
      map.set(prof.id, rig);
    });
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Live-update customization on 3D rigs
  useEffect(() => {
    MAIN_CHARACTERS.forEach((prof) => {
      const rig = rigs.get(prof.id);
      const st = characters[prof.id];
      if (rig && st) {
        rig.applyCustomization(st.customization);
      }
    });
  }, [characters, rigs]);

  useEffect(() => {
    if (introPulse !== lastPulseRef.current) {
      lastPulseRef.current = introPulse;
      introTimerRef.current = 1.6;
    }
  }, [introPulse]);

  useEffect(() => {
    return () => {
      for (const r of rigs.values()) r.dispose();
    };
  }, [rigs]);

  const selIdx = Math.max(0, MAIN_CHARACTERS.findIndex((p) => p.id === selectedId));
  const selProfile = MAIN_CHARACTERS[selIdx];

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;
    const slot = STAGE_SLOTS[selIdx];
    introTimerRef.current = Math.max(0, introTimerRef.current - dt);

    // Smooth GTA-style camera dolly & framing on the selected character
    const targetCamPos = new THREE.Vector3(slot.x + 0.55, 1.56, slot.z + 2.85);
    const targetLook = new THREE.Vector3(slot.x + 0.35, 1.24, slot.z);
    camPosRef.current.lerp(targetCamPos, 1 - Math.exp(-4.5 * dt));
    camLookRef.current.lerp(targetLook, 1 - Math.exp(-5.0 * dt));
    camera.position.copy(camPosRef.current);
    camera.lookAt(camLookRef.current);

    MAIN_CHARACTERS.forEach((prof, idx) => {
      const rig = rigs.get(prof.id);
      if (!rig) return;
      const isSel = prof.id === selectedId;
      const s = STAGE_SLOTS[idx];
      rig.root.rotation.y = isSel ? s.yaw + spinOffset : s.yaw;
      const wave = isSel ? Math.sin(Math.min(1, introTimerRef.current) * Math.PI) : 0;
      animateCharacterRig(rig, t, 'IDLE', idx * 1.37, wave);
    });
  });

  const accent = selProfile?.stageAccent ?? '#6c8eb2';

  return (
    <>
      <color attach="background" args={['#141e2b']} />
      <fogExp2 attach="fog" args={['#141e2b', 0.055]} />
      <ambientLight intensity={0.85} color="#8ba6c4" />
      <hemisphereLight args={['#a4c0df', '#2d3436', 1.35]} />
      {/* Front cool moonlight fill so dark outfits & faces read cleanly */}
      <directionalLight position={[1.5, 4.2, 6.8]} intensity={1.4} color="#d6e5f5" />
      {/* Hero rim spotlight illuminating selected character */}
      <spotLight
        position={[STAGE_SLOTS[selIdx].x - 1.4, 5.2, 4.4]}
        intensity={68}
        angle={0.55}
        penumbra={0.8}
        color="#f5f1e8"
        castShadow
      />
      <pointLight
        position={[STAGE_SLOTS[selIdx].x + 1.8, 2.1, -1.5]}
        intensity={26}
        distance={10}
        color={accent}
      />

      {/* Abandoned concrete diorama floor & background wall slabs */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[28, 18]} />
        <meshStandardMaterial color="#273038" roughness={0.92} metalness={0.05} />
      </mesh>
      <mesh position={[0, 2.8, -3.6]} receiveShadow>
        <boxGeometry args={[18, 5.8, 0.4]} />
        <meshStandardMaterial color="#222d36" roughness={0.94} />
      </mesh>
      {/* Subtle cracked selection ring beneath active character */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[STAGE_SLOTS[selIdx].x, 0.015, STAGE_SLOTS[selIdx].z]}>
        <ringGeometry args={[0.48, 0.56, 32]} />
        <meshBasicMaterial color={accent} transparent opacity={0.75} />
      </mesh>

      {MAIN_CHARACTERS.map((prof) => {
        const rig = rigs.get(prof.id);
        return rig ? (
          <primitive
            key={prof.id}
            object={rig.root}
            onClick={(e: { stopPropagation: () => void }) => {
              e.stopPropagation();
              onPickCharacter(prof.id);
            }}
          />
        ) : null;
      })}
    </>
  );
}

interface CharacterSelectionScreenProps {
  charAudio: CharacterAudioManager;
  onDeploy: (charId: string) => void;
  onBackToHospital?: () => void;
  onOpenHelp: () => void;
  initialSelectedId?: string;
}

const BACKPACK_OPTS: { id: BackpackKind; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'satchel', label: 'Satchel' },
  { id: 'field_pack', label: 'Field Pack' },
  { id: 'tactical_rucksack', label: 'Rucksack' },
];

const ACCESSORY_OPTS: { id: AccessoryKind; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'stethoscope', label: 'Stethoscope' },
  { id: 'camera', label: 'Camera' },
  { id: 'badge', label: 'Badge' },
  { id: 'headset', label: 'Headset' },
  { id: 'scarf', label: 'Scarf' },
  { id: 'goggles', label: 'Goggles' },
];

export function CharacterSelectionScreen({
  charAudio,
  onDeploy,
  onBackToHospital,
  onOpenHelp,
  initialSelectedId,
}: CharacterSelectionScreenProps) {
  const { characters, updateCustomization } = useCharacters();
  const [selectedId, setSelectedId] = useState<string>(initialSelectedId ?? MAIN_CHARACTERS[0].id);
  const [tab, setTab] = useState<'story' | 'skills' | 'gear'>('story');
  const [spinOffset, setSpinOffset] = useState(0);
  const [introPulse, setIntroPulse] = useState(0);
  const draggingRef = useRef(false);
  const lastXRef = useRef(0);

  const profile = MAIN_CHARACTERS.find((p) => p.id === selectedId) ?? MAIN_CHARACTERS[0];
  const cust = characters[selectedId]?.customization ?? profile.defaultCustomization;

  const pickCharacter = (id: string) => {
    setSelectedId(id);
    setSpinOffset(0);
    setIntroPulse((p) => p + 1);
    const prof = MAIN_CHARACTERS.find((p) => p.id === id);
    if (prof) charAudio.playCharacterIntro(prof.id, prof.name, prof.voiceSample, prof.voiceProfile);
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 50,
        background: '#090e15',
        overflow: 'hidden',
      }}
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest('button, .sel-panel, .sel-strip')) return;
        draggingRef.current = true;
        lastXRef.current = e.clientX;
      }}
      onPointerMove={(e) => {
        if (!draggingRef.current) return;
        const dx = e.clientX - lastXRef.current;
        lastXRef.current = e.clientX;
        setSpinOffset((v) => v + dx * 0.012);
      }}
      onPointerUp={() => {
        draggingRef.current = false;
      }}
    >
      <Canvas
        shadows
        dpr={[1, 1.5]}
        camera={{ fov: 44, near: 0.1, far: 80, position: [0, 1.9, 6.2] }}
        gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.3 }}
      >
        <SelectionStageScene
          characters={characters}
          selectedId={selectedId}
          onPickCharacter={pickCharacter}
          spinOffset={spinOffset}
          introPulse={introPulse}
        />
      </Canvas>

      {/* Top-left Branding */}
      <div style={{ position: 'fixed', left: 26, top: 22, zIndex: 52, pointerEvents: 'none' }}>
        <div style={{ fontSize: 10, letterSpacing: '0.38em', color: '#8295aa', textTransform: 'uppercase' }}>
          Select Survivor · St. Jude District
        </div>
        <h1 className="font-display" style={{ margin: '4px 0 0', fontSize: 44, letterSpacing: '0.2em', color: '#f1f5f9' }}>
          DEAD ZONE
        </h1>
        <div style={{ marginTop: 6, display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 10, color: '#6e8196', letterSpacing: '0.16em' }}>
          <RotateCw size={12} /> DRAG TO ROTATE 3D MODEL
        </div>
      </div>

      {/* Main Menu Help & Guide access point */}
      <button
        id="menu-help-btn"
        onClick={onOpenHelp}
        className="dz-tool-btn"
        title="Open Help & Controls Guide"
        style={{
          position: 'fixed',
          right: 400,
          top: 22,
          zIndex: 53,
          height: 36,
          padding: '0 14px',
          borderColor: 'rgba(130, 168, 206, 0.5)',
          color: '#dce7f3',
        }}
      >
        <HelpCircle size={14} />
        <span>Help &amp; Guide</span>
      </button>

      {/* Right Dossier & Gear Customization Panel */}
      <aside
        className="sel-panel"
        style={{
          position: 'fixed',
          right: 24,
          top: 22,
          bottom: 108,
          width: 360,
          zIndex: 53,
          display: 'flex',
          flexDirection: 'column',
          background: 'rgba(8, 13, 20, 0.88)',
          border: '1px solid rgba(110, 136, 166, 0.4)',
          backdropFilter: 'blur(12px)',
          overflow: 'hidden',
        }}
      >
        <div style={{ padding: '16px 18px 12px', borderBottom: '1px solid rgba(72, 92, 114, 0.5)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <div className="font-display" style={{ fontSize: 22, letterSpacing: '0.1em', color: '#f1f5f9' }}>
                {profile.name}
              </div>
              <div style={{ fontSize: 11, color: '#8fa4bc', marginTop: 2 }}>
                {profile.age} · {profile.gender === 'female' ? 'Female' : 'Male'} · {profile.profession}
              </div>
            </div>
            <button
              className="dz-tool-btn"
              title="Play voice sample"
              onClick={() => charAudio.playCharacterIntro(profile.id, profile.name, profile.voiceSample, profile.voiceProfile)}
              style={{ height: 32, padding: '0 10px' }}
            >
              <Volume2 size={14} />
              <span>Voice</span>
            </button>
          </div>
          <div style={{ display: 'flex', gap: 6, marginTop: 12 }}>
            {(
              [
                ['story', 'Story', BookOpen],
                ['skills', 'Skills', Shield],
                ['gear', 'Gear', Shirt],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                onClick={() => setTab(id)}
                className="dz-tool-btn"
                style={{
                  flex: 1,
                  height: 30,
                  borderColor: tab === id ? 'rgba(170, 202, 236, 0.7)' : 'rgba(72, 92, 114, 0.45)',
                  background: tab === id ? 'rgba(30, 48, 70, 0.85)' : 'rgba(12, 19, 28, 0.6)',
                  color: tab === id ? '#ffffff' : '#8fa4bc',
                }}
              >
                <Icon size={12} />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '14px 18px', fontSize: 11, lineHeight: 1.55, color: '#cbd5e1' }}>
          {tab === 'story' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <div style={{ fontSize: 9, letterSpacing: '0.2em', color: '#7890aa', textTransform: 'uppercase' }}>Personality</div>
                <p style={{ margin: '4px 0 0' }}>{profile.personality}</p>
              </div>
              <div>
                <div style={{ fontSize: 9, letterSpacing: '0.2em', color: '#7890aa', textTransform: 'uppercase' }}>Background</div>
                <p style={{ margin: '4px 0 0' }}>{profile.background}</p>
              </div>
              <div>
                <div style={{ fontSize: 9, letterSpacing: '0.2em', color: '#7890aa', textTransform: 'uppercase' }}>Hospital Connection</div>
                <p style={{ margin: '4px 0 0', color: '#dbe7f3' }}>{profile.hospitalConnection}</p>
              </div>
              <div style={{ padding: 10, background: 'rgba(110, 45, 42, 0.18)', border: '1px solid rgba(168, 76, 72, 0.35)' }}>
                <div style={{ fontSize: 9, letterSpacing: '0.2em', color: '#df9a94', textTransform: 'uppercase' }}>Hidden Secret</div>
                <p style={{ margin: '4px 0 0', color: '#e6cfc9' }}>{profile.secret}</p>
              </div>
              <div style={{ fontSize: 10, color: '#7a8fa5' }}>
                Voice Tone: {profile.voiceProfile.toneTag}
              </div>
            </div>
          )}

          {tab === 'skills' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: 8, background: 'rgba(54, 92, 128, 0.2)', border: '1px solid rgba(110, 160, 210, 0.35)', fontSize: 11 }}>
                <Sparkles size={13} color="#a4ccf5" />
                <span>{profile.specialSkill}</span>
              </div>
              {Object.entries(profile.baseSkills).map(([key, val]) => (
                <div key={key}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.16em', color: '#9ab0c7', marginBottom: 4 }}>
                    <span>{key}</span>
                    <span>{val}</span>
                  </div>
                  <div style={{ height: 5, background: 'rgba(30, 42, 56, 0.9)' }}>
                    <div style={{ height: '100%', width: `${val}%`, background: profile.stageAccent }} />
                  </div>
                </div>
              ))}
              <div>
                <div style={{ fontSize: 9, letterSpacing: '0.2em', color: '#7eb588', textTransform: 'uppercase' }}>Strengths</div>
                <ul style={{ margin: '4px 0 0', paddingLeft: 16 }}>
                  {profile.strengths.map((s) => <li key={s}>{s}</li>)}
                </ul>
              </div>
              <div>
                <div style={{ fontSize: 9, letterSpacing: '0.2em', color: '#cf8b84', textTransform: 'uppercase' }}>Weaknesses</div>
                <ul style={{ margin: '4px 0 0', paddingLeft: 16 }}>
                  {profile.weaknesses.map((w) => <li key={w}>{w}</li>)}
                </ul>
              </div>
            </div>
          )}

          {tab === 'gear' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ fontSize: 10, color: '#8295aa' }}>
                Customize clothing &amp; survival gear. Face, body shape, and hairstyle are locked to each character.
              </div>
              {[
                { label: 'Jacket', opts: JACKET_OPTIONS, key: 'jacketColor' as const },
                { label: 'Shirt', opts: SHIRT_OPTIONS, key: 'shirtColor' as const },
                { label: 'Trousers', opts: TROUSER_OPTIONS, key: 'trousersColor' as const },
                { label: 'Boots', opts: SHOE_OPTIONS, key: 'shoesColor' as const },
              ].map((row) => (
                <div key={row.key}>
                  <div style={{ fontSize: 9, letterSpacing: '0.2em', color: '#8fa4bc', textTransform: 'uppercase', marginBottom: 5 }}>
                    {row.label}
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {row.opts.map((opt) => (
                      <button
                        key={opt.id}
                        onClick={() => updateCustomization(selectedId, { [row.key]: opt.value })}
                        title={opt.label}
                        style={{
                          width: 28,
                          height: 28,
                          background: opt.value,
                          border: cust[row.key] === opt.value ? '2px solid #f1f5f9' : '1px solid rgba(255,255,255,0.2)',
                          cursor: 'pointer',
                        }}
                      />
                    ))}
                  </div>
                </div>
              ))}
              <div>
                <div style={{ fontSize: 9, letterSpacing: '0.2em', color: '#8fa4bc', textTransform: 'uppercase', marginBottom: 5 }}>Gloves</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                  {GLOVE_OPTIONS.map((g) => (
                    <button
                      key={g.id}
                      onClick={() => updateCustomization(selectedId, { gloveColor: g.value })}
                      className="dz-tool-btn"
                      style={{ height: 26, fontSize: 9, padding: '0 8px', borderColor: cust.gloveColor === g.value ? '#e2e8f0' : undefined }}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <div style={{ fontSize: 9, letterSpacing: '0.2em', color: '#8fa4bc', textTransform: 'uppercase', marginBottom: 5 }}>Backpack</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                  {BACKPACK_OPTS.map((b) => (
                    <button
                      key={b.id}
                      onClick={() => updateCustomization(selectedId, { backpack: b.id })}
                      className="dz-tool-btn"
                      style={{ height: 26, fontSize: 9, padding: '0 8px', borderColor: cust.backpack === b.id ? '#e2e8f0' : undefined }}
                    >
                      {b.label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <div style={{ fontSize: 9, letterSpacing: '0.2em', color: '#8fa4bc', textTransform: 'uppercase', marginBottom: 5 }}>Accessory</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                  {ACCESSORY_OPTS.map((a) => (
                    <button
                      key={a.id}
                      onClick={() => updateCustomization(selectedId, { accessory: a.id })}
                      className="dz-tool-btn"
                      style={{ height: 26, fontSize: 9, padding: '0 8px', borderColor: cust.accessory === a.id ? '#e2e8f0' : undefined }}
                    >
                      {a.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* Bottom 6-character selector strip + Deploy action */}
      <div
        className="sel-strip"
        style={{
          position: 'fixed',
          left: 24,
          right: 24,
          bottom: 20,
          zIndex: 54,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', gap: 6, flexWrap: 'nowrap' }}>
          {MAIN_CHARACTERS.map((p) => {
            const active = p.id === selectedId;
            return (
              <button
                key={p.id}
                id={`select-char-${p.id}`}
                onClick={() => pickCharacter(p.id)}
                style={{
                  minWidth: 108,
                  padding: '8px 10px',
                  textAlign: 'left',
                  background: active ? 'rgba(26, 40, 58, 0.94)' : 'rgba(8, 13, 20, 0.82)',
                  border: active ? `1px solid ${p.stageAccent}` : '1px solid rgba(90, 110, 132, 0.4)',
                  borderTopWidth: active ? 3 : 1,
                  color: '#e6edf5',
                  fontFamily: 'inherit',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                <div className="font-display" style={{ fontSize: 12, letterSpacing: '0.08em' }}>
                  {p.name.split(' ').slice(-1)[0]}
                </div>
                <div style={{ fontSize: 9, color: '#8fa4bc', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 118 }}>
                  {p.profession}
                </div>
              </button>
            );
          })}
        </div>

        <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
          {onBackToHospital && (
            <button
              id="back-to-hospital-btn"
              className="dz-tool-btn"
              style={{ height: 46, padding: '0 14px' }}
              onClick={onBackToHospital}
            >
              <ArrowLeft size={14} />
              <span>Back</span>
            </button>
          )}
          <button
            id="confirm-character-btn"
            className="dz-enter-btn"
            style={{ height: 46, padding: '0 22px', whiteSpace: 'nowrap' }}
            onClick={() => onDeploy(selectedId)}
          >
            <Play size={14} />
            Confirm {profile.name.split(' ')[0]}
          </button>
        </div>
      </div>
    </div>
  );
}
