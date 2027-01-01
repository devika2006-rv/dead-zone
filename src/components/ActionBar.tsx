import {
  Sword,
  Crosshair,
  RotateCw,
  HeartPulse,
  Flashlight,
  FlashlightOff,
  Hand,
} from 'lucide-react';

export interface TargetedZombieInfo {
  id: string;
  name: string;
  hp: number;
  maxHp: number;
  dist: number;
  inMelee: boolean;
}

interface ActionBarProps {
  visible: boolean;
  characterSelected: boolean;
  hasFirearm: boolean;
  ammoInMag: number;
  magSize: number;
  reserveAmmo: number;
  medCount: number;
  flashlightOn: boolean;
  interactReady: boolean;
  interactHint?: string | null;
  targetZombie: TargetedZombieInfo | null;
  onAttack: () => void;
  onShoot: () => void;
  onReload: () => void;
  onHeal: () => void;
  onFlashlight: () => void;
  onInteract: () => void;
}

/**
 * Right-side vertical combat & survival action bar (Among Us-inspired layout).
 * Works cleanly on both desktop clicks and mobile touch without dragging the camera.
 */
export function ActionBar({
  visible,
  characterSelected,
  hasFirearm,
  ammoInMag,
  magSize,
  reserveAmmo,
  medCount,
  flashlightOn,
  interactReady,
  interactHint,
  targetZombie,
  onAttack,
  onShoot,
  onReload,
  onHeal,
  onFlashlight,
  onInteract,
}: ActionBarProps) {
  if (!visible) return null;

  const stopBubble = (e: React.PointerEvent | React.TouchEvent | React.MouseEvent) => {
    e.stopPropagation();
  };

  const canShoot = characterSelected && hasFirearm && ammoInMag > 0;
  const canReload = characterSelected && hasFirearm && ammoInMag < magSize && reserveAmmo > 0;
  const canAttack = characterSelected;
  const canHeal = characterSelected && medCount > 0;
  const meleeLit = Boolean(targetZombie?.inMelee);
  const shootLit = Boolean(targetZombie && canShoot);

  return (
    <div
      id="combat-action-bar"
      className="dz-action-bar"
      onPointerDown={stopBubble}
      onTouchStart={stopBubble}
      onTouchMove={stopBubble}
    >
      {targetZombie && (
        <div id="action-target-chip" className="dz-action-target">
          <div>{targetZombie.name}</div>
          <div style={{ color: '#ffb5ad', marginTop: 1 }}>
            {targetZombie.hp} HP · {targetZombie.dist.toFixed(1)}m
          </div>
        </div>
      )}

      <button
        id="action-btn-attack"
        type="button"
        disabled={!canAttack}
        onClick={(e) => {
          stopBubble(e);
          onAttack();
        }}
        title="Melee Attack / Shove (B)"
        className={`dz-action-btn dz-action-btn--attack ${meleeLit ? 'dz-action-btn--ready' : ''}`}
      >
        <Sword size={19} />
        <span>Attack</span>
      </button>

      <button
        id="action-btn-shoot"
        type="button"
        disabled={!canShoot}
        onClick={(e) => {
          stopBubble(e);
          onShoot();
        }}
        title={hasFirearm ? (ammoInMag > 0 ? 'Shoot Weapon (LMB / G) — Smart Aim Assist' : 'Magazine Empty — Reload (R)') : 'Equip Firearm to Shoot'}
        className={`dz-action-btn dz-action-btn--shoot ${shootLit ? 'dz-action-btn--ready' : ''}`}
      >
        {hasFirearm && (
          <span id="action-shoot-ammo" className="dz-action-badge">
            {ammoInMag}
          </span>
        )}
        <Crosshair size={19} />
        <span>Shoot</span>
      </button>

      <button
        id="action-btn-reload"
        type="button"
        disabled={!canReload}
        onClick={(e) => {
          stopBubble(e);
          onReload();
        }}
        title="Reload Equipped Firearm (R)"
        className={`dz-action-btn ${hasFirearm && ammoInMag === 0 && reserveAmmo > 0 ? 'dz-action-btn--ready' : ''}`}
      >
        {hasFirearm && (
          <span className="dz-action-badge">{reserveAmmo}</span>
        )}
        <RotateCw size={18} />
        <span>Reload</span>
      </button>

      <button
        id="action-btn-heal"
        type="button"
        disabled={!canHeal}
        onClick={(e) => {
          stopBubble(e);
          onHeal();
        }}
        title="Use Medical Supply (H)"
        className="dz-action-btn"
      >
        <span className="dz-action-badge">{medCount}</span>
        <HeartPulse size={18} color={canHeal ? '#8ce0a3' : undefined} />
        <span>Heal</span>
      </button>

      <button
        id="action-btn-flashlight"
        type="button"
        onClick={(e) => {
          stopBubble(e);
          onFlashlight();
        }}
        title="Toggle Flashlight (L)"
        className={`dz-action-btn ${flashlightOn ? 'dz-action-btn--on' : ''}`}
      >
        {flashlightOn ? <Flashlight size={18} /> : <FlashlightOff size={18} />}
        <span>{flashlightOn ? 'Light' : 'Dark'}</span>
      </button>

      <button
        id="action-btn-interact"
        type="button"
        onClick={(e) => {
          stopBubble(e);
          onInteract();
        }}
        title={interactHint || 'Interact (E)'}
        className={`dz-action-btn ${interactReady ? 'dz-action-btn--ready' : ''}`}
      >
        <Hand size={18} />
        <span>Use</span>
      </button>
    </div>
  );
}
