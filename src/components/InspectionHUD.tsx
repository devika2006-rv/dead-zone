import { useState } from 'react';
import {
  Compass,
  MapPin,
  Volume2,
  VolumeX,
  Eye,
  X,
  Footprints,
  Flashlight,
  FlashlightOff,
  RotateCcw,
  Package,
  Heart,
  Users,
  Save,
  HelpCircle,
  UserCheck,
  SlidersHorizontal,
  Flag,
  Car,
  Pause,
} from 'lucide-react';
import type { PlayerTelemetry, TeleportPreset } from '../types/world';
import { TELEPORT_PRESETS } from '../world/config/layout';
import type { ActivePanel } from './CharacterPanels';

interface WeaponHudInfo {
  name: string;
  ammoInMag?: number;
  magSize?: number;
  reserveAmmo?: number;
  condition?: number;
}

interface InspectionHUDProps {
  entered: boolean;
  onEnter: () => void;
  hasSave?: boolean;
  onContinueSave?: () => void;
  characterSelected?: boolean;
  telemetry: PlayerTelemetry;
  muted: boolean;
  onToggleMute: () => void;
  flashlightOn: boolean;
  onToggleFlashlight: () => void;
  onConfirmReturnToStart: () => void;
  activeCharacterName?: string;
  health?: number;
  stamina?: number;
  hunger?: number;
  thirst?: number;
  infection?: number;
  temperature?: number;
  bleeding?: boolean;
  activePanel?: ActivePanel;
  onTogglePanel?: (p: Exclude<ActivePanel, null | 'dialogue'>) => void;
  nearAnchorLabel?: string | null;
  nearCompanionName?: string | null;
  nearSelectStation?: boolean;
  nearVehicle?: boolean;
  driving?: boolean;
  onEnterVehicle?: () => void;
  onOpenCharacterSelect?: () => void;
  weaponHud?: WeaponHudInfo | null;
  toast?: string | null;
  onOpenHelp?: () => void;
  onOpenAudioSettings?: () => void;
  onOpenHub?: () => void;
  onOpenPause?: () => void;
}

const GROUPS: TeleportPreset['group'][] = [
  'Exterior',
  'Ground Floor',
  'First Floor',
  'Second Floor',
  'Town',
];

export function InspectionHUD({
  entered,
  onEnter,
  hasSave = false,
  onContinueSave,
  characterSelected = false,
  telemetry,
  muted,
  onToggleMute,
  flashlightOn,
  onToggleFlashlight,
  onConfirmReturnToStart,
  activeCharacterName,
  health = 100,
  stamina = 100,
  hunger = 100,
  thirst = 100,
  infection = 0,
  temperature = 36.8,
  bleeding = false,
  activePanel = null,
  onTogglePanel,
  nearAnchorLabel = null,
  nearCompanionName = null,
  nearSelectStation = false,
  nearVehicle = false,
  driving = false,
  onEnterVehicle,
  onOpenCharacterSelect,
  weaponHud = null,
  toast = null,
  onOpenHelp,
  onOpenAudioSettings,
  onOpenHub,
  onOpenPause,
}: InspectionHUDProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const floorLabel =
    telemetry.floor === null
      ? 'EXTERIOR'
      : telemetry.floor === 0
      ? 'GROUND FLOOR'
      : telemetry.floor === 1
      ? 'FIRST FLOOR'
      : 'SECOND FLOOR';

  if (!entered) {
    return (
      <div className="dz-entry">
        <div className="dz-entry-card">
          <p className="dz-kicker">Survival Horror · St. Jude District</p>
          <h1 className="font-display dz-title">DEAD ZONE</h1>
          <p className="dz-subtitle">
            St. Jude Government Hospital &amp; surrounding abandoned town — fifty years after
            evacuation. Dark night, dense fog, natural moonlight.
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
            <button onClick={onEnter} className="dz-enter-btn" id="enter-world-btn">
              <Eye size={16} />
              Start Game
            </button>
            <div style={{ display: 'flex', gap: 10 }}>
              {hasSave && onContinueSave && (
                <button
                  id="menu-continue-btn"
                  onClick={onContinueSave}
                  className="dz-tool-btn"
                  style={{ height: 36, padding: '0 18px' }}
                >
                  Continue
                </button>
              )}
              {onOpenHelp && (
                <button
                  id="menu-help-btn"
                  onClick={onOpenHelp}
                  className="dz-tool-btn"
                  style={{ height: 36, padding: '0 18px', borderColor: 'rgba(130, 168, 206, 0.5)', color: '#dce7f3' }}
                >
                  <HelpCircle size={14} />
                  <span>Help &amp; Guide</span>
                </button>
              )}
              {onOpenAudioSettings && (
                <button
                  id="menu-audio-btn"
                  onClick={onOpenAudioSettings}
                  className="dz-tool-btn"
                  style={{ height: 36, padding: '0 16px' }}
                >
                  <SlidersHorizontal size={14} />
                  <span>Audio</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="dz-vignette" />
      <div className="dz-reticle" />

      <div className="dz-zone-box">
        <div className="dz-zone-floor">
          <Compass size={12} />
          <span>{floorLabel}</span>
          <span
            style={{
              marginLeft: 6,
              padding: '1px 5px',
              background: 'rgba(130, 165, 205, 0.2)',
              border: '1px solid rgba(130, 165, 205, 0.38)',
              fontSize: 9,
              letterSpacing: '0.18em',
              color: '#c7dcf2',
            }}
          >
            {telemetry.state}
          </span>
        </div>
        <div className="font-display dz-zone-name">{telemetry.zoneName}</div>
        <div className="dz-zone-coords">
          {telemetry.x.toFixed(1)}m, {telemetry.y.toFixed(1)}m, {telemetry.z.toFixed(1)}m ·{' '}
          {telemetry.surface}
        </div>
        {characterSelected && activeCharacterName ? (
          <div style={{ marginTop: 8, paddingTop: 7, borderTop: '1px solid rgba(72, 92, 114, 0.45)', minWidth: 185 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: '#d8e3f0', marginBottom: 4 }}>
              <span>{activeCharacterName}</span>
              <span style={{ color: '#9ab0c7' }}>{Math.round(health)}% HP</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
              <div style={{ height: 4, background: 'rgba(22, 32, 44, 0.9)' }}>
                <div
                  style={{
                    height: '100%',
                    width: `${Math.max(0, Math.min(100, health))}%`,
                    background: health < 35 ? '#cf6666' : '#73a87f',
                    transition: 'width 0.25s ease',
                  }}
                />
              </div>
              <div style={{ height: 3, background: 'rgba(22, 32, 44, 0.9)' }}>
                <div
                  style={{
                    height: '100%',
                    width: `${Math.max(0, Math.min(100, stamina))}%`,
                    background: '#6ca0d1',
                    transition: 'width 0.2s ease',
                  }}
                />
              </div>
              <div
                id="survival-vitals-row"
                style={{
                  display: 'flex',
                  gap: 8,
                  marginTop: 4,
                  fontSize: 9,
                  letterSpacing: '0.1em',
                  color: '#95adc6',
                }}
              >
                <span style={{ color: hunger < 25 ? '#e69884' : undefined }}>HG {Math.round(hunger)}</span>
                <span style={{ color: thirst < 25 ? '#e6a87c' : undefined }}>TH {Math.round(thirst)}</span>
                <span style={{ color: infection > 25 ? '#d97676' : undefined }}>IF {Math.round(infection)}%</span>
                <span>{temperature.toFixed(1)}°C</span>
                {bleeding && <span style={{ color: '#e66c6c', fontWeight: 700 }}>BLEED</span>}
              </div>
            </div>
          </div>
        ) : (
          <div style={{ marginTop: 7, paddingTop: 6, borderTop: '1px solid rgba(72, 92, 114, 0.4)', fontSize: 9.5, color: '#e6be7a', letterSpacing: '0.14em' }}>
            APPROACH FIELD LOCKER TO CHOOSE CHARACTER
          </div>
        )}
      </div>

      {/* Subtle toast notification positioned cleanly below the toolbar */}
      {toast && (
        <div
          id="dz-toast"
          style={{
            position: 'fixed',
            left: '50%',
            top: 96,
            transform: 'translateX(-50%)',
            zIndex: 42,
            padding: '7px 16px',
            background: 'rgba(10, 18, 28, 0.9)',
            border: '1px solid rgba(150, 188, 224, 0.48)',
            fontSize: 11,
            letterSpacing: '0.1em',
            color: '#e6eff8',
            pointerEvents: 'none',
          }}
        >
          {toast}
        </div>
      )}

      {/* Prominent interactive prompt when standing near the in-world Choose Your Character locker */}
      {nearSelectStation && onOpenCharacterSelect && (
        <button
          id="choose-character-prompt"
          onClick={() => {
            if (document.pointerLockElement) document.exitPointerLock?.();
            onOpenCharacterSelect();
          }}
          style={{
            position: 'fixed',
            left: '50%',
            bottom: 92,
            transform: 'translateX(-50%)',
            zIndex: 25,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 10,
            padding: '10px 20px',
            background: 'rgba(22, 18, 12, 0.92)',
            border: '1px solid rgba(235, 190, 110, 0.72)',
            boxShadow: '0 8px 28px rgba(0,0,0,0.6)',
            color: '#f5dfb3',
            fontFamily: 'inherit',
            fontSize: 11,
            letterSpacing: '0.2em',
            textTransform: 'uppercase',
            cursor: 'pointer',
          }}
        >
          <UserCheck size={15} />
          <span>E · Choose Your Character</span>
        </button>
      )}

      {/* Subtle compact Weapon / Ammo readout bottom-right during active survival */}
      {characterSelected && weaponHud && (
        <div
          id="weapon-hud"
          style={{
            position: 'fixed',
            right: 18,
            bottom: 18,
            zIndex: 20,
            padding: '8px 14px',
            background: 'rgba(8, 13, 20, 0.78)',
            borderRight: '2px solid rgba(154, 188, 224, 0.58)',
            backdropFilter: 'blur(4px)',
            textAlign: 'right',
            pointerEvents: 'none',
          }}
        >
          <div className="font-display" style={{ fontSize: 13, letterSpacing: '0.14em', color: '#e6eff8' }}>
            {weaponHud.name}
          </div>
          <div style={{ fontSize: 10.5, color: '#9ab0c7', marginTop: 2 }}>
            {weaponHud.ammoInMag !== undefined && weaponHud.magSize !== undefined ? (
              <>
                <strong style={{ color: weaponHud.ammoInMag === 0 ? '#e89088' : '#f1f5f9', fontSize: 13 }}>
                  {weaponHud.ammoInMag}
                </strong>{' '}
                / {weaponHud.magSize} · Reserve {weaponHud.reserveAmmo ?? 0}
              </>
            ) : (
              'Melee Weapon'
            )}
            {weaponHud.condition !== undefined ? ` · ${Math.round(weaponHud.condition)}%` : ''}
          </div>
        </div>
      )}

      {/* Drive Utility SUV prompt when near vehicle */}
      {nearVehicle && !driving && onEnterVehicle && (
        <button
          id="vehicle-enter-prompt"
          onClick={onEnterVehicle}
          style={{
            position: 'fixed',
            left: '50%',
            bottom: nearSelectStation ? 156 : 108,
            transform: 'translateX(-50%)',
            zIndex: 25,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 10,
            padding: '9px 18px',
            background: 'rgba(12, 20, 28, 0.92)',
            border: '1px solid rgba(130, 178, 224, 0.68)',
            boxShadow: '0 8px 26px rgba(0,0,0,0.55)',
            color: '#d8e8f8',
            fontFamily: 'inherit',
            fontSize: 11,
            letterSpacing: '0.18em',
            textTransform: 'uppercase',
            cursor: 'pointer',
          }}
        >
          <Car size={15} />
          <span>E · Drive Utility SUV</span>
        </button>
      )}

      {/* Subtle contextual prompt when standing beside a chair/bench, loot, companion, or blocked overhead */}
      {!driving && (telemetry.nearSeatLabel || telemetry.headroomBlocked || nearAnchorLabel || nearCompanionName) && (
        <div
          style={{
            position: 'fixed',
            left: '50%',
            bottom: 58,
            transform: 'translateX(-50%)',
            zIndex: 20,
            padding: '6px 14px',
            background: 'rgba(8, 13, 20, 0.82)',
            border: '1px solid rgba(130, 165, 205, 0.4)',
            fontSize: 10,
            letterSpacing: '0.18em',
            textTransform: 'uppercase',
            color: telemetry.headroomBlocked ? '#f2b880' : '#cddcee',
            pointerEvents: 'none',
          }}
        >
          {telemetry.headroomBlocked
            ? 'Insufficient Headroom'
            : nearCompanionName
            ? `T · Talk to ${nearCompanionName}`
            : nearAnchorLabel
            ? `E · Collect ${nearAnchorLabel}`
            : `X · Sit on ${telemetry.nearSeatLabel}`}
        </div>
      )}

      <div className="dz-toolbar">
        {onTogglePanel && (
          <>
            <button
              id="hud-btn-inventory"
              onClick={() => onTogglePanel('inventory')}
              title="Inventory (I)"
              className="dz-tool-btn"
              style={{
                borderColor: activePanel === 'inventory' ? 'rgba(168, 204, 240, 0.75)' : undefined,
                color: activePanel === 'inventory' ? '#ffffff' : undefined,
                padding: '0 10px',
              }}
            >
              <Package size={14} />
              <span>I</span>
            </button>
            <button
              id="hud-btn-status"
              onClick={() => onTogglePanel('status')}
              title="Health, Survival & Skills (U)"
              className="dz-tool-btn"
              style={{
                borderColor: activePanel === 'status' ? 'rgba(168, 204, 240, 0.75)' : undefined,
                color: activePanel === 'status' ? '#ffffff' : undefined,
                padding: '0 10px',
              }}
            >
              <Heart size={14} />
              <span>U</span>
            </button>
            <button
              id="hud-btn-party"
              onClick={() => onTogglePanel('party')}
              title="Party, Switching & Roles (P)"
              className="dz-tool-btn"
              style={{
                borderColor: activePanel === 'party' ? 'rgba(168, 204, 240, 0.75)' : undefined,
                color: activePanel === 'party' ? '#ffffff' : undefined,
                padding: '0 10px',
              }}
            >
              <Users size={14} />
              <span>P</span>
            </button>
            <button
              id="hud-btn-save"
              onClick={() => onTogglePanel('save')}
              title="Save & Checkpoints (K)"
              className="dz-tool-btn"
              style={{
                borderColor: activePanel === 'save' ? 'rgba(168, 204, 240, 0.75)' : undefined,
                color: activePanel === 'save' ? '#ffffff' : undefined,
                padding: '0 10px',
              }}
            >
              <Save size={14} />
              <span>K</span>
            </button>
          </>
        )}
        <button
          id="flashlight-btn"
          onClick={onToggleFlashlight}
          title="Toggle flashlight (F)"
          className="dz-tool-btn"
          style={{
            borderColor: flashlightOn ? 'rgba(255, 224, 150, 0.58)' : 'rgba(100, 118, 138, 0.48)',
            color: flashlightOn ? '#ffe7ad' : '#8b99ab',
          }}
        >
          {flashlightOn ? <Flashlight size={14} /> : <FlashlightOff size={14} />}
          <span>{flashlightOn ? 'ON' : 'OFF'}</span>
        </button>
        <button
          id="return-start-btn"
          onClick={() => {
            if (document.pointerLockElement) document.exitPointerLock?.();
            setConfirmOpen(true);
          }}
          title="Return to original starting location"
          className="dz-tool-btn"
        >
          <RotateCcw size={13} />
          <span>Return to Start</span>
        </button>
        <button
          onClick={onToggleMute}
          title={muted ? 'Unmute atmospheric audio' : 'Mute atmospheric audio'}
          className="dz-tool-btn"
          style={{ width: 36, padding: 0 }}
        >
          {muted ? <VolumeX size={16} color="#f87171" /> : <Volume2 size={16} />}
        </button>
        {onOpenAudioSettings && (
          <button
            id="hud-btn-audio"
            onClick={() => {
              if (document.pointerLockElement) document.exitPointerLock?.();
              onOpenAudioSettings();
            }}
            title="Audio Settings & Subtitles"
            aria-label="Audio Settings"
            className="dz-tool-btn"
            style={{ width: 36, padding: 0 }}
          >
            <SlidersHorizontal size={15} />
          </button>
        )}
        <button onClick={() => setDrawerOpen((v) => !v)} className="dz-tool-btn">
          {drawerOpen ? <X size={14} /> : <MapPin size={14} />}
          <span>Locations</span>
        </button>
        {onOpenHub && (
          <button
            id="hud-btn-hub"
            onClick={() => {
              if (document.pointerLockElement) document.exitPointerLock?.();
              onOpenHub();
            }}
            title="Missions, Map, Crafting, Base & Settings (J / M)"
            className="dz-tool-btn"
            style={{ padding: '0 10px', borderColor: 'rgba(235, 190, 110, 0.45)', color: '#f2dba8' }}
          >
            <Flag size={14} />
            <span>J</span>
          </button>
        )}
        {onOpenHelp && (
          <button
            id="hud-btn-help"
            onClick={() => {
              if (document.pointerLockElement) document.exitPointerLock?.();
              onOpenHelp();
            }}
            title="Help & Controls Guide"
            aria-label="Help & Controls Guide"
            className="dz-tool-btn"
            style={{ width: 36, padding: 0, borderColor: 'rgba(130, 168, 206, 0.55)', color: '#e2edf8' }}
          >
            <HelpCircle size={16} />
          </button>
        )}
        {onOpenPause && (
          <button
            id="hud-btn-pause"
            onClick={() => {
              if (document.pointerLockElement) document.exitPointerLock?.();
              onOpenPause();
            }}
            title="Pause Game (Esc)"
            aria-label="Pause Game"
            className="dz-tool-btn"
            style={{ width: 36, padding: 0 }}
          >
            <Pause size={15} />
          </button>
        )}
      </div>

      {/* Confirmation dialog for dedicated Return to Start action */}
      {confirmOpen && (
        <div
          id="return-start-modal"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 40,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'rgba(4, 7, 12, 0.62)',
            backdropFilter: 'blur(4px)',
          }}
        >
          <div
            style={{
              width: 340,
              padding: '22px 24px',
              background: 'rgba(10, 16, 24, 0.95)',
              border: '1px solid rgba(140, 166, 194, 0.45)',
              textAlign: 'center',
            }}
          >
            <div className="font-display" style={{ fontSize: 17, letterSpacing: '0.16em', color: '#edf2f7', marginBottom: 10 }}>
              RETURN TO START
            </div>
            <p style={{ margin: '0 0 20px', fontSize: 12, lineHeight: 1.6, color: '#9fb0c4' }}>
              Return to your starting location?
            </p>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
              <button
                id="return-confirm-btn"
                className="dz-tool-btn"
                style={{
                  borderColor: 'rgba(168, 198, 232, 0.65)',
                  background: 'rgba(30, 48, 70, 0.85)',
                  color: '#f1f5f9',
                  padding: '0 18px',
                }}
                onClick={() => {
                  setConfirmOpen(false);
                  onConfirmReturnToStart();
                }}
              >
                Confirm
              </button>
              <button
                id="return-cancel-btn"
                className="dz-tool-btn"
                style={{ padding: '0 18px' }}
                onClick={() => setConfirmOpen(false)}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Keyboard hints are kept cleanly inside the Help & Controls Guide (?) modal */}

      {/* Informational directory ONLY — clicking never teleports or moves the player */}
      {drawerOpen && (
        <aside className="dz-drawer">
          <div className="dz-drawer-head">
            <span>World Directory</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, opacity: 0.72, fontSize: 9 }}>
              <Footprints size={11} /> Walk Only
            </span>
          </div>
          <div
            style={{
              padding: '8px 14px',
              borderBottom: '1px solid rgba(72, 86, 104, 0.4)',
              fontSize: 10,
              lineHeight: 1.5,
              color: '#8b99ab',
            }}
          >
            Informational guide only. Use doorways and staircases to reach every floor and town building on foot.
          </div>
          <div className="dz-drawer-body">
            {GROUPS.map((grp) => {
              const items = TELEPORT_PRESETS.filter((p) => p.group === grp);
              return (
                <div key={grp} className="dz-group">
                  <div className="dz-group-title">{grp}</div>
                  {items.map((loc) => {
                    const isHere = telemetry.zoneName.toLowerCase().includes(loc.label.split(' ')[0].toLowerCase()) &&
                      ((grp === 'Ground Floor' && telemetry.floor === 0) ||
                        (grp === 'First Floor' && telemetry.floor === 1) ||
                        (grp === 'Second Floor' && telemetry.floor === 2) ||
                        (grp === 'Exterior' && telemetry.floor === null) ||
                        (grp === 'Town' && telemetry.floor === null));
                    return (
                      <div
                        key={loc.id}
                        className="dz-loc-btn"
                        style={{
                          cursor: 'default',
                          borderColor: isHere ? 'rgba(148, 184, 224, 0.55)' : 'transparent',
                          background: isHere ? 'rgba(34, 54, 78, 0.72)' : 'rgba(18, 28, 40, 0.42)',
                        }}
                      >
                        <span>{loc.label}</span>
                        {isHere && (
                          <span style={{ fontSize: 9, letterSpacing: '0.16em', color: '#9cc0e8' }}>HERE</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </aside>
      )}
    </>
  );
}
