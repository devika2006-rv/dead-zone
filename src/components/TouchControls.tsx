import { useEffect, useRef, useState } from 'react';
import {
  Crosshair,
  RotateCw,
  Hand,
  Flashlight,
  Heart,
  ArrowUp,
  Package,
  Map as MapIcon,
  Pause,
  Car,
} from 'lucide-react';

interface TouchControlsProps {
  visible: boolean;
  driving: boolean;
  onFire: () => void;
  onAimChange: (aiming: boolean) => void;
  onReload: () => void;
  onMelee: () => void;
  onInteract: () => void;
  onJump: () => void;
  onCrouch: () => void;
  onFlashlight: () => void;
  onHeal: () => void;
  onSwitchWeapon: () => void;
  onOpenInventory: () => void;
  onOpenMap: () => void;
  onPause: () => void;
}

/**
 * Adaptive multitouch overlay rendered strictly on coarse-pointer / touch devices
 * (hidden cleanly on desktop mouse+keyboard). Injects directly into FirstPersonController
 * and DrivableVehicle keyboard listeners so every button drives real gameplay.
 */
export function TouchControls({
  visible,
  driving,
  onFire,
  onAimChange,
  onReload,
  onMelee,
  onInteract,
  onJump,
  onCrouch,
  onFlashlight,
  onHeal,
  onSwitchWeapon,
  onOpenInventory,
  onOpenMap,
  onPause,
}: TouchControlsProps) {
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const joyOriginRef = useRef<{ x: number; y: number; id: number } | null>(null);
  const lookLastRef = useRef<{ x: number; y: number; id: number } | null>(null);

  const setKey = (code: string, down: boolean) => {
    window.__DEAD_ZONE_DEBUG__?.setKey(code, down);
    window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, bubbles: true }));
  };

  useEffect(() => {
    if (!visible) return;
    return () => {
      ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'Space'].forEach((c) => setKey(c, false));
    };
  }, [visible]);

  if (!visible) return null;

  const padBtn: React.CSSProperties = {
    width: 48,
    height: 48,
    borderRadius: '50%',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'column',
    background: 'rgba(10, 16, 26, 0.72)',
    border: '1px solid rgba(154, 186, 222, 0.48)',
    color: '#e6eff8',
    fontSize: 9,
    letterSpacing: '0.08em',
    touchAction: 'none',
    userSelect: 'none',
  };

  if (driving) {
    return (
      <div id="touch-vehicle-controls" style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 28 }}>
        {/* Steering left/right */}
        <div style={{ position: 'fixed', left: 22, bottom: 26, display: 'flex', gap: 14, pointerEvents: 'auto' }}>
          <button
            style={{ ...padBtn, width: 64, height: 64 }}
            onTouchStart={() => setKey('KeyA', true)}
            onTouchEnd={() => setKey('KeyA', false)}
          >
            LEFT
          </button>
          <button
            style={{ ...padBtn, width: 64, height: 64 }}
            onTouchStart={() => setKey('KeyD', true)}
            onTouchEnd={() => setKey('KeyD', false)}
          >
            RIGHT
          </button>
        </div>

        {/* Gas / Brake-Rev / Lights / Exit */}
        <div style={{ position: 'fixed', right: 22, bottom: 26, display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'flex-end', pointerEvents: 'auto' }}>
          <div style={{ display: 'flex', gap: 10 }}>
            <button style={padBtn} onClick={onFlashlight}>
              <Flashlight size={15} />
            </button>
            <button style={padBtn} onClick={onInteract}>
              <Car size={14} />
              <span>EXIT</span>
            </button>
          </div>
          <div style={{ display: 'flex', gap: 14 }}>
            <button
              style={{ ...padBtn, width: 64, height: 64, borderColor: 'rgba(220, 120, 110, 0.65)' }}
              onTouchStart={() => setKey('KeyS', true)}
              onTouchEnd={() => setKey('KeyS', false)}
            >
              REV
            </button>
            <button
              style={{ ...padBtn, width: 68, height: 68, borderColor: 'rgba(130, 210, 150, 0.72)' }}
              onTouchStart={() => setKey('KeyW', true)}
              onTouchEnd={() => setKey('KeyW', false)}
            >
              GAS
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div id="touch-controls-overlay" style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 28 }}>
      {/* Right-half touch camera look pad */}
      <div
        style={{ position: 'fixed', right: 0, top: 80, width: '50%', height: '55%', pointerEvents: 'auto', touchAction: 'none' }}
        onTouchStart={(e) => {
          const t = e.changedTouches[0];
          lookLastRef.current = { x: t.clientX, y: t.clientY, id: t.identifier };
        }}
        onTouchMove={(e) => {
          if (!lookLastRef.current) return;
          const t = Array.from(e.changedTouches).find((tt) => tt.identifier === lookLastRef.current?.id);
          if (!t) return;
          const dx = t.clientX - lookLastRef.current.x;
          const dy = t.clientY - lookLastRef.current.y;
          lookLastRef.current.x = t.clientX;
          lookLastRef.current.y = t.clientY;
          window.__DEAD_ZONE_DEBUG__?.adjustLook(dx * 0.0048, dy * 0.0038);
        }}
        onTouchEnd={() => {
          lookLastRef.current = null;
        }}
      />

      {/* Left-side virtual movement joystick + crouch */}
      <div
        style={{
          position: 'fixed',
          left: 24,
          bottom: 26,
          width: 118,
          height: 118,
          borderRadius: '50%',
          background: 'rgba(8, 14, 22, 0.56)',
          border: '1px solid rgba(140, 174, 210, 0.42)',
          pointerEvents: 'auto',
          touchAction: 'none',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
        onTouchStart={(e) => {
          const t = e.changedTouches[0];
          joyOriginRef.current = { x: t.clientX, y: t.clientY, id: t.identifier };
        }}
        onTouchMove={(e) => {
          const o = joyOriginRef.current;
          if (!o) return;
          const t = Array.from(e.changedTouches).find((tt) => tt.identifier === o.id);
          if (!t) return;
          const maxR = 42;
          const rx = t.clientX - o.x;
          const ry = t.clientY - o.y;
          const mag = Math.hypot(rx, ry);
          const cl = mag > maxR ? maxR / mag : 1;
          const nx = rx * cl;
          const ny = ry * cl;
          setKnob({ x: nx, y: ny });
          const normX = nx / maxR;
          const normY = ny / maxR;
          window.__DEAD_ZONE_DEBUG__?.setKey('KeyW', normY < -0.25);
          window.__DEAD_ZONE_DEBUG__?.setKey('KeyS', normY > 0.25);
          window.__DEAD_ZONE_DEBUG__?.setKey('KeyA', normX < -0.25);
          window.__DEAD_ZONE_DEBUG__?.setKey('KeyD', normX > 0.25);
          window.__DEAD_ZONE_DEBUG__?.setKey('ShiftLeft', mag > maxR * 0.78 && normY < -0.5);
        }}
        onTouchEnd={() => {
          joyOriginRef.current = null;
          setKnob({ x: 0, y: 0 });
          ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft'].forEach((c) => window.__DEAD_ZONE_DEBUG__?.setKey(c, false));
        }}
      >
        <div
          style={{
            width: 44,
            height: 44,
            borderRadius: '50%',
            background: 'rgba(148, 186, 224, 0.45)',
            border: '1px solid rgba(220, 236, 252, 0.75)',
            transform: `translate(${knob.x}px, ${knob.y}px)`,
          }}
        />
      </div>

      {/* Left quick utility buttons */}
      <div style={{ position: 'fixed', left: 26, bottom: 158, display: 'flex', gap: 10, pointerEvents: 'auto' }}>
        <button style={padBtn} onClick={onCrouch}>
          <span>CROUCH</span>
        </button>
        <button style={padBtn} onClick={onOpenInventory}>
          <Package size={15} />
        </button>
        <button style={padBtn} onClick={onOpenMap}>
          <MapIcon size={15} />
        </button>
      </div>

      {/* Compact left-bottom secondary controls (main 6 actions live in right-side ActionBar!) */}
      <div style={{ position: 'fixed', left: 158, bottom: 28, display: 'flex', flexDirection: 'column', gap: 8, pointerEvents: 'auto' }}>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            style={padBtn}
            onPointerDown={(e) => e.stopPropagation()}
            onTouchStart={() => onAimChange(true)}
            onTouchEnd={() => onAimChange(false)}
          >
            <Crosshair size={16} />
          </button>
          <button
            style={padBtn}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={onJump}
          >
            <ArrowUp size={16} />
          </button>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            style={padBtn}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={onSwitchWeapon}
          >
            <span>SWAP</span>
          </button>
          <button
            style={padBtn}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={onPause}
          >
            <Pause size={15} />
          </button>
        </div>
      </div>
    </div>
  );
}
