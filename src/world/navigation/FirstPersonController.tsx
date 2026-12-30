import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { CollisionWorld } from '../collision/CollisionWorld';
import type { WorldRegistry } from '../collision/WorldRegistry';
import type { SoundEngine } from '../audio/SoundEngine';
import type { MovementState, PlayerTelemetry } from '../../types/world';
import { PLAYER } from '../config/layout';

export interface PoseOverride {
  pos: [number, number, number];
  yaw: number;
  pitch: number;
  rev: number;
}

export interface NearbyAnchorInfo {
  id: string;
  category: string;
  label: string;
}

interface FirstPersonControllerProps {
  collision: CollisionWorld;
  registry: WorldRegistry;
  sound: SoundEngine;
  onTelemetry: (t: PlayerTelemetry) => void;
  onLockChange: (locked: boolean) => void;
  onFlashlightChange: (on: boolean) => void;
  returnSignal: number;
  active: boolean;
  controlsEnabled?: boolean;
  poseOverride?: PoseOverride | null;
  speedMult?: number;
  canRun?: boolean;
  mouseSensitivity?: number;
  collectedAnchors?: string[];
  onPoseSync?: (x: number, feetY: number, z: number, yaw: number, pitch: number) => void;
  onMovementSnapshot?: (
    moving: boolean,
    running: boolean,
    stealth: boolean,
    sitting: boolean,
    indoors: boolean,
    flashlightOn: boolean
  ) => void;
  onNearAnchorChange?: (anchor: NearbyAnchorInfo | null) => void;
  onReloadTrigger?: () => void;
  onInteractTrigger?: () => void;
  onFireTrigger?: () => void;
  onAimChange?: (aiming: boolean) => void;
  onInspectTrigger?: () => void;
  onQuickSwitchTrigger?: (slotIndex: number) => void;
  onCycleWeapon?: (dir: 1 | -1) => void;
  onPointerUnlockByUser?: () => void;
}

declare global {
  interface Window {
    __DEAD_ZONE_DEBUG__?: {
      /** Look direction only — player ALWAYS moves physically via WASD/collisions */
      setLook: (yaw: number, pitch?: number) => void;
      adjustLook: (dyaw: number, dpitch: number) => void;
      setKey: (code: string, down: boolean) => void;
      triggerKey: (code: string) => void;
      getTelemetry: () => PlayerTelemetry;
      getStats: () => {
        colliders: number;
        ramps: number;
        zones: number;
        anchors: number;
        seats: number;
      };
    };
  }
}

type Posture = 'stand' | 'crouch' | 'crawl' | 'sit';

export function FirstPersonController({
  collision,
  registry,
  sound,
  onTelemetry,
  onLockChange,
  onFlashlightChange,
  returnSignal,
  active,
  controlsEnabled = true,
  poseOverride = null,
  speedMult = 1,
  canRun = true,
  mouseSensitivity = 1,
  collectedAnchors = [],
  onPoseSync,
  onMovementSnapshot,
  onNearAnchorChange,
  onReloadTrigger,
  onInteractTrigger,
  onFireTrigger,
  onAimChange,
  onInspectTrigger,
  onQuickSwitchTrigger,
  onCycleWeapon,
  onPointerUnlockByUser,
}: FirstPersonControllerProps) {
  const { camera, scene, gl } = useThree();

  // Original starting pose stored immutably on initial load for Return to Start
  const startPoseRef = useRef({
    x: PLAYER.spawn.position[0],
    feetY: PLAYER.spawn.position[1] - PLAYER.eyeHeight,
    z: PLAYER.spawn.position[2],
    yaw: PLAYER.spawn.yaw,
    pitch: PLAYER.spawn.pitch,
  });

  const feetYRef = useRef<number>(startPoseRef.current.feetY);
  const posXRef = useRef<number>(startPoseRef.current.x);
  const posZRef = useRef<number>(startPoseRef.current.z);
  const currentEyeRef = useRef<number>(PLAYER.eyeHeight);
  const currentCapsuleHRef = useRef<number>(PLAYER.height);
  const yawRef = useRef<number>(startPoseRef.current.yaw);
  const pitchRef = useRef<number>(startPoseRef.current.pitch);
  const velYRef = useRef<number>(0);
  const groundedRef = useRef<boolean>(true);
  const lockedRef = useRef<boolean>(false);
  const dragRef = useRef<boolean>(false);
  const dragDistRef = useRef<number>(0);
  const keysRef = useRef<Record<string, boolean>>({});

  // Smooth Return-to-Start transition state (dedicated feature, NOT general teleportation)
  const returningRef = useRef<boolean>(false);
  const lastReturnSignalRef = useRef<number>(returnSignal);

  // Flashlight attached to player's visible left-hand torch in FirstPersonHands
  const flashlightOnRef = useRef<boolean>(true);
  const spotLightRef = useRef<THREE.SpotLight | null>(null);
  const beamMeshRef = useRef<THREE.Mesh | null>(null);
  const lightOffsetVec = useRef(new THREE.Vector3());
  const lightForwardVec = useRef(new THREE.Vector3());
  const lightTargetVec = useRef(new THREE.Vector3());
  const localRightVec = useRef(new THREE.Vector3(-0.21, -0.18, -0.52));
  const localFwdVec = useRef(new THREE.Vector3(0, 0, -1));
  const lastPoseRevRef = useRef<number>(-1);
  const lastNearAnchorIdRef = useRef<string | null>(null);
  const collectedSetRef = useRef<Set<string>>(new Set(collectedAnchors));
  collectedSetRef.current = new Set(collectedAnchors);
  const speedMultRef = useRef(speedMult);
  speedMultRef.current = speedMult;
  const canRunRef = useRef(canRun);
  canRunRef.current = canRun;
  const mouseSensRef = useRef(mouseSensitivity);
  mouseSensRef.current = mouseSensitivity;
  const wasLockedRef = useRef(false);

  // Posture & movement state machine
  const postureRef = useRef<Posture>('stand');
  const stateRef = useRef<MovementState>('IDLE');
  const jumpPressedLockRef = useRef<boolean>(false);
  const seatEyeYRef = useRef<number>(PLAYER.sitFloorEyeHeight);
  const seatedOnFurnitureRef = useRef<boolean>(false);
  const headroomBlockedRef = useRef<boolean>(false);
  const nearSeatLabelRef = useRef<string | null>(null);

  // Realistic camera feedback refs
  const bobPhaseRef = useRef<number>(0);
  const idlePhaseRef = useRef<number>(0);
  const landingDipRef = useRef<number>(0);
  const landingDipVelRef = useRef<number>(0);
  const stepAccumRef = useRef<number>(0);
  const telTimerRef = useRef<number>(0);
  const surfaceRef = useRef<PlayerTelemetry['surface']>('asphalt');

  // Create optimized handheld flashlight SpotLight + faint fog beam cone once & dispose cleanly
  useEffect(() => {
    const light = new THREE.SpotLight('#fff0d2', 44, 38, Math.PI / 5.4, 0.72, 1.55);
    light.castShadow = false; // Zero second shadow-map pass — maintains blazing FPS!
    light.visible = flashlightOnRef.current;
    scene.add(light);
    scene.add(light.target);
    spotLightRef.current = light;

    const beamGeo = new THREE.ConeGeometry(1.05, 7.2, 16, 1, true);
    beamGeo.translate(0, -3.6, 0);
    beamGeo.rotateX(-Math.PI / 2); // wide end points along +Z so Mesh.lookAt(target) aims beam forward!
    const beamMat = new THREE.MeshBasicMaterial({
      color: '#ffe9c2',
      transparent: true,
      opacity: 0.02,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.frustumCulled = false;
    beam.visible = flashlightOnRef.current;
    scene.add(beam);
    beamMeshRef.current = beam;

    return () => {
      scene.remove(light);
      scene.remove(light.target);
      scene.remove(beam);
      light.dispose();
      beamGeo.dispose();
      beamMat.dispose();
      spotLightRef.current = null;
      beamMeshRef.current = null;
    };
  }, [scene]);

  // Trigger smooth validated Return-to-Start when user confirms dialog
  useEffect(() => {
    if (returnSignal === lastReturnSignalRef.current) return;
    lastReturnSignalRef.current = returnSignal;
    returningRef.current = true;
    postureRef.current = 'stand';
    seatedOnFurnitureRef.current = false;
    headroomBlockedRef.current = false;
    velYRef.current = 0;
    groundedRef.current = true;
    keysRef.current = {};
    sound.playClothShift();
  }, [returnSignal, sound]);

  // Sync camera/feet when switching characters, loading a save, or respawning at checkpoint
  useEffect(() => {
    if (!poseOverride || poseOverride.rev === lastPoseRevRef.current) return;
    lastPoseRevRef.current = poseOverride.rev;
    const g = collision.getGroundHeight(poseOverride.pos[0], poseOverride.pos[2], poseOverride.pos[1]);
    const safe = collision.resolveHorizontal(poseOverride.pos[0], poseOverride.pos[2], g.y, PLAYER.radius, PLAYER.height);
    posXRef.current = safe.x;
    posZRef.current = safe.z;
    feetYRef.current = g.y;
    yawRef.current = poseOverride.yaw;
    pitchRef.current = poseOverride.pitch;
    postureRef.current = 'stand';
    seatedOnFurnitureRef.current = false;
    headroomBlockedRef.current = false;
    currentEyeRef.current = PLAYER.eyeHeight;
    currentCapsuleHRef.current = PLAYER.height;
    velYRef.current = 0;
    groundedRef.current = true;
    returningRef.current = false;
    keysRef.current = {};
  }, [poseOverride, collision]);

  // Clear stuck keys when UI panel opens
  useEffect(() => {
    if (!controlsEnabled) {
      keysRef.current = {};
      dragRef.current = false;
      jumpPressedLockRef.current = false;
    }
  }, [controlsEnabled]);

  // Helper to toggle posture safely with headroom & grounded validation
  const handlePostureAction = (code: string) => {
    if (!active || !controlsEnabled) return;

    const px = posXRef.current;
    const pz = posZRef.current;
    const fy = feetYRef.current;

    if (code === 'KeyR' || code === 'Backspace') {
      onReloadTrigger?.();
      return;
    }

    if (code === 'KeyE') {
      onInteractTrigger?.();
      return;
    }

    if (code === 'KeyQ') {
      onInspectTrigger?.();
      return;
    }

    if (code === 'KeyG' || code === 'Enter') {
      onFireTrigger?.();
      return;
    }

    if (code === 'Digit1') {
      onQuickSwitchTrigger?.(0);
      return;
    }
    if (code === 'Digit2') {
      onQuickSwitchTrigger?.(1);
      return;
    }
    if (code === 'Digit3') {
      onQuickSwitchTrigger?.(2);
      return;
    }

    if (code === 'KeyV') {
      onAimChange?.(true);
      return;
    }

    if (code === 'KeyF') {
      const next = !flashlightOnRef.current;
      flashlightOnRef.current = next;
      if (spotLightRef.current) spotLightRef.current.visible = next;
      if (beamMeshRef.current) beamMeshRef.current.visible = next;
      onFlashlightChange(next);
      sound.playFlashlightClick(next);
      return;
    }

    if (code === 'ControlLeft' || code === 'ControlRight') {
      if (postureRef.current === 'crouch') {
        if (collision.hasHeadroom(px, pz, fy, PLAYER.height)) {
          postureRef.current = 'stand';
          headroomBlockedRef.current = false;
          sound.playClothShift();
        } else {
          headroomBlockedRef.current = true;
        }
      } else if (postureRef.current === 'crawl') {
        if (collision.hasHeadroom(px, pz, fy, PLAYER.crouchHeight)) {
          postureRef.current = 'crouch';
          headroomBlockedRef.current = false;
          sound.playClothShift();
        } else {
          headroomBlockedRef.current = true;
        }
      } else if (postureRef.current === 'sit') {
        if (collision.hasHeadroom(px, pz, fy, PLAYER.crouchHeight)) {
          postureRef.current = 'crouch';
          sound.playSitCreak(seatedOnFurnitureRef.current);
          seatedOnFurnitureRef.current = false;
        }
      } else {
        postureRef.current = 'crouch';
        headroomBlockedRef.current = false;
        sound.playClothShift();
      }
    }

    if (code === 'KeyC') {
      if (keysRef.current['ShiftLeft'] || keysRef.current['ShiftRight']) {
        // Shift + C toggles prone crawling
        if (postureRef.current === 'crawl') {
          if (collision.hasHeadroom(px, pz, fy, PLAYER.height)) {
            postureRef.current = 'stand';
            headroomBlockedRef.current = false;
            sound.playClothShift();
          } else {
            headroomBlockedRef.current = true;
          }
        } else {
          postureRef.current = 'crawl';
          headroomBlockedRef.current = false;
          sound.playCrawlScrape(surfaceRef.current);
        }
      } else if (postureRef.current === 'crouch' || postureRef.current === 'crawl') {
        if (collision.hasHeadroom(px, pz, fy, PLAYER.height)) {
          postureRef.current = 'stand';
          headroomBlockedRef.current = false;
          sound.playClothShift();
        } else {
          headroomBlockedRef.current = true;
        }
      } else if (postureRef.current === 'sit') {
        if (collision.hasHeadroom(px, pz, fy, PLAYER.crouchHeight)) {
          postureRef.current = 'crouch';
          sound.playSitCreak(seatedOnFurnitureRef.current);
          seatedOnFurnitureRef.current = false;
        }
      } else {
        postureRef.current = 'crouch';
        headroomBlockedRef.current = false;
        sound.playClothShift();
      }
    }

    if (code === 'KeyX') {
      if (postureRef.current === 'sit') {
        if (collision.hasHeadroom(px, pz, fy, PLAYER.height)) {
          postureRef.current = 'stand';
          headroomBlockedRef.current = false;
          sound.playSitCreak(seatedOnFurnitureRef.current);
          seatedOnFurnitureRef.current = false;
        } else {
          headroomBlockedRef.current = true;
        }
      } else if (groundedRef.current) {
        const seat = collision.findNearbySeat(px, fy, pz, 1.9);
        if (seat) {
          seatEyeYRef.current = seat.seatEyeY;
          seatedOnFurnitureRef.current = true;
        } else {
          seatEyeYRef.current = PLAYER.sitFloorEyeHeight;
          seatedOnFurnitureRef.current = false;
        }
        postureRef.current = 'sit';
        headroomBlockedRef.current = false;
        sound.playSitCreak(Boolean(seat));
      }
    }

    if (code === 'Space') {
      // Cannot jump while airborne or sitting; crouch/crawl require headroom to jump!
      if (!groundedRef.current || jumpPressedLockRef.current || postureRef.current === 'sit') {
        return;
      }
      if (postureRef.current === 'crouch' || postureRef.current === 'crawl') {
        if (!collision.hasHeadroom(px, pz, fy, PLAYER.height)) {
          headroomBlockedRef.current = true;
          return;
        }
        postureRef.current = 'stand';
      }
      velYRef.current = PLAYER.jumpVelocity;
      groundedRef.current = false;
      jumpPressedLockRef.current = true;
      stateRef.current = 'JUMPING';
      sound.playJump();
    }
  };

  // Set initial camera orientation
  useEffect(() => {
    camera.rotation.order = 'YXZ';
    camera.position.set(posXRef.current, feetYRef.current + currentEyeRef.current, posZRef.current);
    camera.rotation.y = yawRef.current;
    camera.rotation.x = pitchRef.current;
  }, [camera]);

  // Clear held keys & drag state immediately whenever controls disable (prevents stuck movement/firing)
  useEffect(() => {
    if (!controlsEnabled) {
      keysRef.current = {};
      dragRef.current = false;
      jumpPressedLockRef.current = false;
    }
  }, [controlsEnabled]);

  // Keyboard, Pointer Lock & drag-look fallback listeners
  useEffect(() => {
    const dom = gl.domElement;

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName)) return;
      if (
        controlsEnabled &&
        [
          'Space',
          'ControlLeft',
          'ControlRight',
          'ArrowUp',
          'ArrowDown',
          'ArrowLeft',
          'ArrowRight',
          'Enter',
          'Backspace',
        ].includes(e.code)
      ) {
        e.preventDefault();
      }
      if (!controlsEnabled) return;
      const alreadyDown = Boolean(keysRef.current[e.code]);
      keysRef.current[e.code] = true;
      if (!alreadyDown && !e.repeat) {
        sound.start();
        handlePostureAction(e.code);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.code] = false;
      if (e.code === 'Space') {
        jumpPressedLockRef.current = false;
      }
      if (e.code === 'KeyV') {
        onAimChange?.(false);
      }
    };
    const onPointerLockChange = () => {
      const locked = document.pointerLockElement === dom;
      const unlockedByUser = wasLockedRef.current && !locked;
      wasLockedRef.current = locked;
      lockedRef.current = locked;
      onLockChange(locked);
      if (unlockedByUser && active && controlsEnabled) {
        keysRef.current = {};
        dragRef.current = false;
        onPointerUnlockByUser?.();
      }
    };
    const onMouseMove = (e: MouseEvent) => {
      if (!active || !controlsEnabled) return;
      if (lockedRef.current || dragRef.current) {
        if (dragRef.current) dragDistRef.current += Math.hypot(e.movementX, e.movementY);
        const sens = 0.0022 * Math.max(0.35, Math.min(2.4, mouseSensRef.current));
        yawRef.current -= e.movementX * sens;
        pitchRef.current = Math.max(-1.32, Math.min(1.32, pitchRef.current - e.movementY * sens));
      }
    };
    const onMouseDown = (e: MouseEvent) => {
      if (!active || !controlsEnabled) return;
      sound.start();
      if (e.button === 0) {
        dragRef.current = true;
        dragDistRef.current = 0;
        if (lockedRef.current) {
          onFireTrigger?.();
        }
      } else if (e.button === 2) {
        onAimChange?.(true);
      }
    };
    const onMouseUp = (e: MouseEvent) => {
      if (e.button === 0) {
        // Click without dragging fires weapon even when Pointer Lock is released!
        if (!lockedRef.current && dragRef.current && dragDistRef.current < 6 && active && controlsEnabled) {
          onFireTrigger?.();
        }
        dragRef.current = false;
      }
      if (e.button === 2) onAimChange?.(false);
    };
    const onContextMenu = (e: MouseEvent) => {
      if (active && controlsEnabled) e.preventDefault();
    };
    const onWheel = (e: WheelEvent) => {
      if (!active || !controlsEnabled || Math.abs(e.deltaY) < 4) return;
      onCycleWeapon?.(e.deltaY > 0 ? 1 : -1);
    };
    const onBlur = () => {
      keysRef.current = {};
      dragRef.current = false;
      jumpPressedLockRef.current = false;
    };

    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);
    document.addEventListener('pointerlockchange', onPointerLockChange);
    window.addEventListener('mousemove', onMouseMove);
    dom.addEventListener('mousedown', onMouseDown);
    dom.addEventListener('contextmenu', onContextMenu);
    dom.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('blur', onBlur);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      window.removeEventListener('mousemove', onMouseMove);
      dom.removeEventListener('mousedown', onMouseDown);
      dom.removeEventListener('contextmenu', onContextMenu);
      dom.removeEventListener('wheel', onWheel);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('blur', onBlur);
    };
  });

  // Expose read-only telemetry + input helpers (NO teleportation!) for QA verification
  useEffect(() => {
    window.__DEAD_ZONE_DEBUG__ = {
      setLook: (yaw, pitch = 0) => {
        yawRef.current = yaw;
        pitchRef.current = Math.max(-1.32, Math.min(1.32, pitch));
        camera.rotation.order = 'YXZ';
        camera.rotation.y = yawRef.current;
        camera.rotation.x = pitchRef.current;
      },
      adjustLook: (dyaw, dpitch) => {
        yawRef.current -= dyaw;
        pitchRef.current = Math.max(-1.32, Math.min(1.32, pitchRef.current - dpitch));
        camera.rotation.order = 'YXZ';
        camera.rotation.y = yawRef.current;
        camera.rotation.x = pitchRef.current;
      },
      setKey: (code, down) => {
        keysRef.current[code] = down;
        if (!down && code === 'Space') jumpPressedLockRef.current = false;
      },
      triggerKey: (code) => {
        handlePostureAction(code);
      },
      getTelemetry: () => {
        const y = feetYRef.current + currentEyeRef.current;
        const z = registry.queryZone(posXRef.current, y, posZRef.current);
        return {
          x: Number(posXRef.current.toFixed(2)),
          y: Number(y.toFixed(2)),
          z: Number(posZRef.current.toFixed(2)),
          yaw: Number(yawRef.current.toFixed(3)),
          pitch: Number(pitchRef.current.toFixed(3)),
          floor: z.floor,
          zoneName: z.name,
          acoustic: z.acoustic,
          surface: surfaceRef.current,
          grounded: groundedRef.current,
          locked: lockedRef.current,
          state: stateRef.current,
          nearSeatLabel: nearSeatLabelRef.current,
          headroomBlocked: headroomBlockedRef.current,
          flashlightOn: flashlightOnRef.current,
        };
      },
      getStats: () => ({
        colliders: collision.boxes.length,
        ramps: collision.ramps.length,
        zones: registry.zones.length,
        anchors: registry.anchors.length,
        seats: collision.seats.length,
      }),
    };
    return () => {
      delete window.__DEAD_ZONE_DEBUG__;
    };
  });

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const k = keysRef.current;

    // Handle smooth Return-to-Start transition if triggered
    if (returningRef.current) {
      const s = startPoseRef.current;
      const gStart = collision.getGroundHeight(s.x, s.z, s.feetY);
      const safeStart = collision.resolveHorizontal(s.x, s.z, gStart.y, PLAYER.radius, PLAYER.height);
      const alpha = 1 - Math.exp(-8.5 * dt);
      posXRef.current += (safeStart.x - posXRef.current) * alpha;
      posZRef.current += (safeStart.z - posZRef.current) * alpha;
      feetYRef.current += (gStart.y - feetYRef.current) * alpha;
      yawRef.current += (s.yaw - yawRef.current) * alpha;
      pitchRef.current += (s.pitch - pitchRef.current) * alpha;
      currentEyeRef.current += (PLAYER.eyeHeight - currentEyeRef.current) * alpha;
      currentCapsuleHRef.current += (PLAYER.height - currentCapsuleHRef.current) * alpha;

      const distRem = Math.hypot(safeStart.x - posXRef.current, safeStart.z - posZRef.current) + Math.abs(gStart.y - feetYRef.current);
      if (distRem < 0.08) {
        posXRef.current = safeStart.x;
        posZRef.current = safeStart.z;
        feetYRef.current = gStart.y;
        yawRef.current = s.yaw;
        pitchRef.current = s.pitch;
        currentEyeRef.current = PLAYER.eyeHeight;
        currentCapsuleHRef.current = PLAYER.height;
        velYRef.current = 0;
        groundedRef.current = true;
        returningRef.current = false;
      }
    }

    // Determine target eye & collision capsule height smoothly from posture
    let targetEye: number = PLAYER.eyeHeight;
    let targetCapH: number = PLAYER.height;
    if (postureRef.current === 'crouch') {
      targetEye = PLAYER.crouchEyeHeight;
      targetCapH = PLAYER.crouchHeight;
    } else if (postureRef.current === 'crawl') {
      targetEye = PLAYER.crawlEyeHeight;
      targetCapH = PLAYER.crawlHeight;
    } else if (postureRef.current === 'sit') {
      targetEye = seatEyeYRef.current;
      targetCapH = PLAYER.sitHeight;
    }

    const lerpRate = 1 - Math.exp(-10.5 * dt);
    currentEyeRef.current += (targetEye - currentEyeRef.current) * lerpRate;
    currentCapsuleHRef.current += (targetCapH - currentCapsuleHRef.current) * lerpRate;

    // Directional input (disabled while sitting or when UI panel is open!)
    let forwardInput = 0;
    let rightInput = 0;
    if (active && controlsEnabled && postureRef.current !== 'sit') {
      if (k['KeyW'] || k['ArrowUp']) forwardInput += 1;
      if (k['KeyS'] || k['ArrowDown']) forwardInput -= 1;
      if (k['KeyD'] || k['ArrowRight']) rightInput += 1;
      if (k['KeyA'] || k['ArrowLeft']) rightInput -= 1;
    }

    const moving = forwardInput !== 0 || rightInput !== 0;
    const wantsRun = Boolean(k['ShiftLeft'] || k['ShiftRight']);
    const isRunning = moving && wantsRun && postureRef.current === 'stand' && canRunRef.current;

    let speed: number = PLAYER.walkSpeed;
    if (postureRef.current === 'crawl') speed = PLAYER.crawlSpeed;
    else if (postureRef.current === 'crouch') speed = PLAYER.crouchSpeed;
    else if (isRunning) speed = PLAYER.fastSpeed;
    speed *= speedMultRef.current;

    const fwdX = -Math.sin(yawRef.current);
    const fwdZ = -Math.cos(yawRef.current);
    const rightX = Math.cos(yawRef.current);
    const rightZ = -Math.sin(yawRef.current);

    let dx = fwdX * forwardInput + rightX * rightInput;
    let dz = fwdZ * forwardInput + rightZ * rightInput;
    const mag = Math.hypot(dx, dz);
    if (mag > 0.001) {
      dx = (dx / mag) * speed * dt;
      dz = (dz / mag) * speed * dt;
    }

    // Horizontal spatial-hashed sweep using active posture capsule height
    const next = collision.resolveHorizontal(
      posXRef.current + dx,
      posZRef.current + dz,
      feetYRef.current,
      PLAYER.radius,
      currentCapsuleHRef.current
    );
    posXRef.current = next.x;
    posZRef.current = next.z;

    // Ground & ceiling physics with gravity + realistic stair glue + landing dip feedback
    const feetY = feetYRef.current;
    const g = collision.getGroundHeight(posXRef.current, posZRef.current, feetY);
    surfaceRef.current = g.surface;

    const wasGrounded = groundedRef.current;
    if (feetY > g.y + 0.02 && velYRef.current <= 0 && wasGrounded && feetY - g.y <= 0.48) {
      feetYRef.current = g.y;
      velYRef.current = 0;
      groundedRef.current = true;
    } else if (feetY <= g.y + 0.06 && velYRef.current <= 0) {
      if (!wasGrounded && velYRef.current < -2.2) {
        const impact = Math.min(1.0, Math.abs(velYRef.current) / 9.5);
        landingDipVelRef.current -= impact * 2.2;
        sound.playLand(impact, surfaceRef.current);
      }
      feetYRef.current = g.y;
      velYRef.current = 0;
      groundedRef.current = true;
    } else {
      velYRef.current -= PLAYER.gravity * dt;
      let ny = feetY + velYRef.current * dt;

      // Ceiling collision check while jumping upward
      if (velYRef.current > 0) {
        const ceilY = collision.getCeilingHeight(posXRef.current, posZRef.current, feetY);
        if (ny + currentCapsuleHRef.current > ceilY) {
          ny = Math.max(feetY, ceilY - currentCapsuleHRef.current);
          velYRef.current = -0.5;
        }
      }

      if (ny <= g.y) {
        const impact = Math.min(1.0, Math.abs(velYRef.current) / 9.5);
        if (impact > 0.22) {
          landingDipVelRef.current -= impact * 2.2;
          sound.playLand(impact, surfaceRef.current);
        }
        feetYRef.current = g.y;
        velYRef.current = 0;
        groundedRef.current = true;
      } else {
        feetYRef.current = ny;
        groundedRef.current = false;
      }
    }

    // Update unified movement state machine
    if (!groundedRef.current) {
      stateRef.current = velYRef.current > 0.2 ? 'JUMPING' : 'FALLING';
    } else if (postureRef.current === 'sit') {
      stateRef.current = 'SITTING';
    } else if (postureRef.current === 'crawl') {
      stateRef.current = 'CRAWLING';
    } else if (postureRef.current === 'crouch') {
      stateRef.current = 'CROUCHING';
    } else if (isRunning) {
      stateRef.current = 'RUNNING';
    } else if (moving) {
      stateRef.current = 'WALKING';
    } else {
      stateRef.current = 'IDLE';
    }

    // Damped spring landing feedback dip
    const springK = 85;
    const damp = 14;
    landingDipVelRef.current += (-springK * landingDipRef.current - damp * landingDipVelRef.current) * dt;
    landingDipRef.current += landingDipVelRef.current * dt;

    // Subtle posture-specific camera animation & movement audio
    let bobY = 0;
    let rollZ = 0;
    idlePhaseRef.current += dt;

    if (postureRef.current === 'sit') {
      // Natural slow breathing idle while seated
      bobY = Math.sin(idlePhaseRef.current * 1.45) * 0.008;
    } else if (moving && groundedRef.current) {
      if (postureRef.current === 'crawl') {
        bobPhaseRef.current += dt * 3.8;
        bobY = Math.abs(Math.sin(bobPhaseRef.current)) * 0.028;
        rollZ = Math.sin(bobPhaseRef.current) * 0.038; // realistic prone pull sway
        stepAccumRef.current += dt * 0.72;
        if (stepAccumRef.current >= 0.56) {
          stepAccumRef.current = 0;
          sound.playCrawlScrape(surfaceRef.current);
        }
      } else if (postureRef.current === 'crouch') {
        bobPhaseRef.current += dt * 5.6;
        bobY = Math.sin(bobPhaseRef.current) * 0.024;
        rollZ = Math.sin(bobPhaseRef.current * 0.5) * 0.009;
        stepAccumRef.current += dt * 0.8;
        if (stepAccumRef.current >= 0.52) {
          stepAccumRef.current = 0;
          sound.playFootstep(surfaceRef.current, 0.52);
        }
      } else if (isRunning) {
        bobPhaseRef.current += dt * 11.2;
        bobY = Math.sin(bobPhaseRef.current) * 0.056;
        rollZ = Math.sin(bobPhaseRef.current * 0.5) * 0.015;
        stepAccumRef.current += dt * 1.55;
        if (stepAccumRef.current >= 0.5) {
          stepAccumRef.current = 0;
          sound.playFootstep(surfaceRef.current, 1.38);
        }
      } else {
        bobPhaseRef.current += dt * 7.6;
        bobY = Math.sin(bobPhaseRef.current) * 0.036;
        rollZ = Math.sin(bobPhaseRef.current * 0.5) * 0.007;
        stepAccumRef.current += dt * 1.0;
        if (stepAccumRef.current >= 0.52) {
          stepAccumRef.current = 0;
          sound.playFootstep(surfaceRef.current, 0.95);
        }
      }
    } else {
      bobPhaseRef.current = 0;
      // Very gentle standing breathing micro-motion
      bobY = Math.sin(idlePhaseRef.current * 1.15) * 0.004;
    }

    const eyeY = feetYRef.current + currentEyeRef.current + bobY + landingDipRef.current;
    camera.position.set(posXRef.current, eyeY, posZRef.current);
    camera.rotation.order = 'YXZ';
    camera.rotation.y = yawRef.current;
    camera.rotation.x = pitchRef.current;
    camera.rotation.z = rollZ;

    // Update camera-attached handheld flashlight position & aim direction (zero allocations!)
    const light = spotLightRef.current;
    const beam = beamMeshRef.current;
    if (light && beam) {
      lightOffsetVec.current.copy(localRightVec.current).applyQuaternion(camera.quaternion);
      lightForwardVec.current.copy(localFwdVec.current).applyQuaternion(camera.quaternion);
      light.position.copy(camera.position).add(lightOffsetVec.current);
      lightTargetVec.current.copy(light.position).addScaledVector(lightForwardVec.current, 14);
      light.target.position.copy(lightTargetVec.current);
      light.target.updateMatrixWorld();

      beam.position.copy(light.position);
      beam.lookAt(lightTargetVec.current);
    }

    // Throttled telemetry & spatial audio listener (~8 Hz — prevents excessive React re-renders!)
    telTimerRef.current += dt;
    if (telTimerRef.current >= 0.125) {
      telTimerRef.current = 0;
      const zn = registry.queryZone(posXRef.current, eyeY, posZRef.current);
      const seat = groundedRef.current && postureRef.current !== 'sit'
        ? collision.findNearbySeat(posXRef.current, feetYRef.current, posZRef.current, 1.9)
        : null;
      nearSeatLabelRef.current = seat ? seat.label : null;
      sound.updateListener(posXRef.current, eyeY, posZRef.current, yawRef.current, zn.acoustic, zn.name);

      onPoseSync?.(posXRef.current, feetYRef.current, posZRef.current, yawRef.current, pitchRef.current);
      onMovementSnapshot?.(
        moving,
        isRunning,
        postureRef.current === 'crouch' || postureRef.current === 'crawl',
        postureRef.current === 'sit',
        zn.floor !== null || zn.acoustic === 'town_interior',
        flashlightOnRef.current
      );

      if (onNearAnchorChange) {
        let bestAnchor: NearbyAnchorInfo | null = null;
        let bestDist = 2.6;
        for (const a of registry.anchors) {
          if (a.category === 'locked_door' || collectedSetRef.current.has(a.id)) continue;
          const d = Math.hypot(posXRef.current - a.position[0], eyeY - a.position[1], posZRef.current - a.position[2]);
          if (d < bestDist) {
            bestDist = d;
            bestAnchor = { id: a.id, category: a.category, label: a.label };
          }
        }
        const nextId = bestAnchor ? bestAnchor.id : null;
        if (nextId !== lastNearAnchorIdRef.current) {
          lastNearAnchorIdRef.current = nextId;
          onNearAnchorChange(bestAnchor);
        }
      }

      onTelemetry({
        x: posXRef.current,
        y: eyeY,
        z: posZRef.current,
        yaw: yawRef.current,
        pitch: pitchRef.current,
        floor: zn.floor,
        zoneName: zn.name,
        acoustic: zn.acoustic,
        surface: surfaceRef.current,
        grounded: groundedRef.current,
        locked: lockedRef.current,
        state: stateRef.current,
        nearSeatLabel: nearSeatLabelRef.current,
        headroomBlocked: headroomBlockedRef.current,
        flashlightOn: flashlightOnRef.current,
      });
    }
  });

  return null;
}
