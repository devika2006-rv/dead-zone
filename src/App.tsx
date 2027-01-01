import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { DeadZoneScene } from './world/DeadZoneScene';
import { InspectionHUD } from './components/InspectionHUD';
import { CharacterSelectionScreen } from './components/CharacterSelectionScreen';
import { CharacterPanels } from './components/CharacterPanels';
import type { ActivePanel } from './components/CharacterPanels';
import { HelpGuideModal } from './components/HelpGuideModal';
import { AudioSettingsPanel } from './components/AudioSettingsPanel';
import { SubtitleOverlay } from './components/SubtitleOverlay';
import { CompassAndObjectiveHUD } from './components/CompassAndObjectiveHUD';
import { GameplayPanels } from './components/GameplayPanels';
import { PauseMenuModal } from './components/PauseMenuModal';
import { TouchControls } from './components/TouchControls';
import { ActionBar } from './components/ActionBar';
import type { TargetedZombieInfo } from './components/ActionBar';
import { useGameplay } from './gameplay/GameplayStore';
import type { GameplayTab } from './gameplay/types';
import type { VehicleTelemetry } from './gameplay/DrivableVehicle';
import { audioManager } from './audio/AudioManager';
import { SoundEngine } from './world/audio/SoundEngine';
import { CharacterAudioManager } from './characters/CharacterAudioManager';
import { ZombieAudioManager } from './zombies/zombieAudio';
import type { ZombieHitResult } from './zombies/types';
import { useCharacters } from './characters/CharacterStore';
import { ITEM_CATALOG } from './characters/characterRoster';
import type { NearbyAnchorInfo, PoseOverride } from './world/navigation/FirstPersonController';
import type { PlayerTelemetry } from './types/world';
import { PLAYER } from './world/config/layout';

const INITIAL_TELEMETRY: PlayerTelemetry = {
  x: PLAYER.spawn.position[0],
  y: PLAYER.spawn.position[1],
  z: PLAYER.spawn.position[2],
  yaw: PLAYER.spawn.yaw,
  pitch: PLAYER.spawn.pitch,
  floor: null,
  zoneName: 'Hospital Front Gate',
  acoustic: 'exterior',
  surface: 'asphalt',
  grounded: true,
  locked: false,
  state: 'IDLE',
  nearSeatLabel: null,
  headroomBlocked: false,
  flashlightOn: true,
};

export function App() {
  const {
    profiles,
    characters,
    activeId,
    activeProfile,
    activeState,
    collectedAnchors,
    toast,
    characterSelected,
    selectInitialCharacter,
    syncActiveTransform,
    setActiveMovementSnapshot,
    reloadActiveWeapon,
    fireActiveWeapon,
    quickSwitchWeapon,
    useItem,
    collectWorldAnchor,
    grantItemToActive,
    repairActiveWeapon,
    applyDamage,
    saveGame,
    loadGame,
    getHasSave,
    showToast,
    setSimulationPaused,
  } = useCharacters();

  const {
    weather,
    worldHour,
    settings: gameSettings,
    recordKill,
    recordDriveDistance,
    discoverZone,
    syncMissionProgress,
  } = useGameplay();

  // Exact game flow: landing -> hospital starting grounds -> Choose Your Character -> active survival
  const [entered, setEntered] = useState(false);
  const [selectionOpen, setSelectionOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [audioSettingsOpen, setAudioSettingsOpen] = useState(false);
  const [hubOpen, setHubOpen] = useState(false);
  const [hubTab, setHubTab] = useState<GameplayTab>('missions');
  const [pauseOpen, setPauseOpen] = useState(false);
  const [meleeSignal, setMeleeSignal] = useState(0);
  const [assistedFireSignal, setAssistedFireSignal] = useState(0);
  const [targetZombie, setTargetZombie] = useState<TargetedZombieInfo | null>(null);
  const [driving, setDriving] = useState(false);
  const [nearVehicle, setNearVehicle] = useState(false);
  const [vehicleTel, setVehicleTel] = useState<VehicleTelemetry | null>(null);
  const [decoyEvent, setDecoyEvent] = useState<{ x: number; y: number; z: number; rev: number } | null>(null);
  const [fadeOpacity, setFadeOpacity] = useState(0);
  const isTouchDevice = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia?.('(pointer: coarse)').matches ||
      navigator.maxTouchPoints > 0
    );
  }, []);

  const [muted, setMuted] = useState(false);
  const [flashlightOn, setFlashlightOn] = useState(true);
  const [aiming, setAiming] = useState(false);
  const [returnSignal, setReturnSignal] = useState(0);
  const [reloadSignal, setReloadSignal] = useState(0);
  const [interactSignal, setInteractSignal] = useState(0);
  const [fireSignal, setFireSignal] = useState(0);
  const [inspectSignal, setInspectSignal] = useState(0);
  const [poseOverride, setPoseOverride] = useState<PoseOverride | null>(null);
  const [panel, setPanel] = useState<ActivePanel>(null);
  const [dialogueTargetId, setDialogueTargetId] = useState<string | null>(null);
  const [nearAnchor, setNearAnchor] = useState<NearbyAnchorInfo | null>(null);
  const [nearCompanionId, setNearCompanionId] = useState<string | null>(null);
  const [nearSelectStation, setNearSelectStation] = useState(false);
  const [damageFlash, setDamageFlash] = useState(0);
  const [telemetry, setTelemetry] = useState<PlayerTelemetry>(INITIAL_TELEMETRY);

  const canvasWrapRef = useRef<HTMLDivElement>(null);
  const lockPendingRef = useRef(false);
  const poseRevRef = useRef(0);
  const decoyRevRef = useRef(0);
  const savedWorldPoseRef = useRef<{ pos: [number, number, number]; yaw: number; pitch: number } | null>(null);
  const nearAnchorRef = useRef<NearbyAnchorInfo | null>(null);
  nearAnchorRef.current = nearAnchor;
  const nearCompRef = useRef<string | null>(null);
  nearCompRef.current = nearCompanionId;
  const nearStationRef = useRef(false);
  nearStationRef.current = nearSelectStation;
  const nearVehicleRef = useRef(false);
  nearVehicleRef.current = nearVehicle;
  const drivingRef = useRef(false);
  drivingRef.current = driving;
  const vehicleTelRef = useRef<VehicleTelemetry | null>(null);
  vehicleTelRef.current = vehicleTel;

  const sound = useMemo(() => new SoundEngine(), []);
  const charAudio = useMemo(() => new CharacterAudioManager(), []);
  const zombieAudio = useMemo(() => new ZombieAudioManager(), []);

  useEffect(() => {
    return () => {
      sound.dispose();
      charAudio.dispose();
      zombieAudio.dispose();
    };
  }, [sound, charAudio, zombieAudio]);

  const requestCanvasPointerLock = useCallback(() => {
    const canvas = canvasWrapRef.current?.querySelector('canvas');
    if (!canvas || !canvas.requestPointerLock) return;
    if (document.pointerLockElement === canvas || lockPendingRef.current) return;
    lockPendingRef.current = true;
    try {
      const res = canvas.requestPointerLock() as unknown as Promise<void> | undefined;
      if (res && typeof res.then === 'function') {
        res
          .then(() => {
            lockPendingRef.current = false;
          })
          .catch(() => {
            lockPendingRef.current = false;
          });
      } else {
        window.setTimeout(() => {
          lockPendingRef.current = false;
        }, 250);
      }
    } catch {
      lockPendingRef.current = false;
    }
  }, []);

  useEffect(() => {
    const onLockError = () => {
      lockPendingRef.current = false;
    };
    const onLockClear = () => {
      lockPendingRef.current = false;
    };
    document.addEventListener('pointerlockerror', onLockError);
    document.addEventListener('pointerlockchange', onLockClear);
    return () => {
      document.removeEventListener('pointerlockerror', onLockError);
      document.removeEventListener('pointerlockchange', onLockClear);
    };
  }, []);

  const releasePointerLock = useCallback(() => {
    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }
  }, []);

  const applyPoseOverride = useCallback((pos: [number, number, number], yaw: number, pitch: number) => {
    poseRevRef.current += 1;
    setPoseOverride({ pos, yaw, pitch, rev: poseRevRef.current });
  }, []);

  // Subtle cinematic fade transition when entering hospital or switching views
  const triggerFade = useCallback(() => {
    setFadeOpacity(0.92);
    window.setTimeout(() => setFadeOpacity(0), 60);
  }, []);

  const handleStartGame = useCallback(() => {
    triggerFade();
    setEntered(true);
    audioManager.unlock();
    audioManager.setMusicMood('exploration');
    sound.start();
    showToast('Approach the St. Jude Field Locker to choose your character.');
    window.setTimeout(requestCanvasPointerLock, 180);
  }, [triggerFade, sound, showToast, requestCanvasPointerLock]);

  const handleContinueSave = useCallback(() => {
    const pose = loadGame();
    triggerFade();
    if (pose) {
      savedWorldPoseRef.current = pose;
      applyPoseOverride(pose.pos, pose.yaw, pose.pitch);
    }
    setEntered(true);
    sound.start();
    window.setTimeout(requestCanvasPointerLock, 180);
  }, [loadGame, triggerFade, applyPoseOverride, sound, requestCanvasPointerLock]);

  const handleOpenCharacterSelect = useCallback(() => {
    releasePointerLock();
    setAiming(false);
    setPanel(null);
    audioManager.setMusicMood('story');
    savedWorldPoseRef.current = {
      pos: [telemetry.x, Math.max(0, telemetry.y - PLAYER.eyeHeight), telemetry.z],
      yaw: telemetry.yaw,
      pitch: telemetry.pitch,
    };
    setSelectionOpen(true);
  }, [releasePointerLock, telemetry.x, telemetry.y, telemetry.z, telemetry.yaw, telemetry.pitch]);

  const handleConfirmCharacter = useCallback(
    (charId: string) => {
      const keep = savedWorldPoseRef.current;
      selectInitialCharacter(charId, Boolean(keep));
      setSelectionOpen(false);
      setNearSelectStation(false);
      triggerFade();
      if (keep) {
        applyPoseOverride(keep.pos, keep.yaw, keep.pitch);
      }
      const prof = profiles.find((p) => p.id === charId);
      if (prof) {
        charAudio.speak(`${prof.name}. Stay alert.`, prof.voiceProfile, true);
      }
      window.setTimeout(requestCanvasPointerLock, 180);
    },
    [selectInitialCharacter, triggerFade, applyPoseOverride, profiles, charAudio, requestCanvasPointerLock]
  );

  const handleBackFromSelection = useCallback(() => {
    setSelectionOpen(false);
    const keep = savedWorldPoseRef.current;
    if (keep) applyPoseOverride(keep.pos, keep.yaw, keep.pitch);
    window.setTimeout(requestCanvasPointerLock, 150);
  }, [applyPoseOverride, requestCanvasPointerLock]);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      sound.setMuted(next);
      charAudio.setMuted(next);
      zombieAudio.setMuted(next);
      return next;
    });
  }, [sound, charAudio, zombieAudio]);

  const handleLockChange = useCallback((locked: boolean) => {
    setTelemetry((prev) => (prev.locked === locked ? prev : { ...prev, locked }));
  }, []);

  const handleFlashlightChange = useCallback((on: boolean) => {
    setFlashlightOn(on);
    setTelemetry((prev) => (prev.flashlightOn === on ? prev : { ...prev, flashlightOn: on }));
  }, []);

  const handleToggleFlashlightClick = useCallback(() => {
    sound.start();
    window.__DEAD_ZONE_DEBUG__?.triggerKey('KeyL');
  }, [sound]);

  const handleConfirmReturnToStart = useCallback(() => {
    setReturnSignal((n) => n + 1);
  }, []);

  const handleTogglePanel = useCallback(
    (target: Exclude<ActivePanel, null | 'dialogue'>) => {
      setAiming(false);
      setPanel((prev) => {
        const next = prev === target ? null : target;
        if (next) releasePointerLock();
        return next;
      });
    },
    [releasePointerLock]
  );

  const handleReloadTrigger = useCallback(() => {
    if (!characterSelected) return;
    setReloadSignal((n) => n + 1);
    if (reloadActiveWeapon()) {
      charAudio.playWeaponReload();
    }
  }, [characterSelected, reloadActiveWeapon, charAudio]);

  const handleFireTrigger = useCallback(() => {
    if (!characterSelected) return;
    const res = fireActiveWeapon();
    if (res.fired) {
      setFireSignal((n) => n + 1);
      const indoors = telemetry.floor !== null || telemetry.acoustic === 'town_interior';
      if (res.isMelee) charAudio.playMeleeSwing();
      else charAudio.playGunshot(indoors);
    } else if (res.empty) {
      charAudio.playEmptyClick();
    }
  }, [characterSelected, fireActiveWeapon, charAudio, telemetry.floor, telemetry.acoustic]);

  const handleInspectTrigger = useCallback(() => {
    if (!characterSelected) return;
    setInspectSignal((n) => n + 1);
  }, [characterSelected]);

  const handleQuickSwitchTrigger = useCallback(
    (slotIndex: number) => {
      if (!characterSelected) return;
      if (quickSwitchWeapon(slotIndex)) charAudio.playWeaponSwitch();
    },
    [characterSelected, quickSwitchWeapon, charAudio]
  );

  const handleCycleWeapon = useCallback(
    (dir: 1 | -1) => {
      if (!characterSelected) return;
      const carryable = activeState.inventory.filter((it) => {
        const d = ITEM_CATALOG[it.itemId];
        return d && (d.category === 'weapon' || d.category === 'tool');
      });
      if (carryable.length < 2) return;
      const curIdx = Math.max(
        0,
        carryable.findIndex((i) => i.itemId === activeState.equipped.weaponItemId)
      );
      const nextIdx = (curIdx + dir + carryable.length) % carryable.length;
      if (quickSwitchWeapon(nextIdx)) charAudio.playWeaponSwitch();
    },
    [characterSelected, activeState.inventory, activeState.equipped.weaponItemId, quickSwitchWeapon, charAudio]
  );

  const handleQuickMelee = useCallback(() => {
    if (!characterSelected || drivingRef.current || activeState.injuries.dead) return;
    setMeleeSignal((n) => n + 1);
    charAudio.playMeleeSwing();
  }, [characterSelected, activeState.injuries.dead, charAudio]);

  const handleAssistedShoot = useCallback(() => {
    if (!characterSelected || drivingRef.current || activeState.injuries.dead) return;
    const res = fireActiveWeapon();
    if (res.fired) {
      const indoors = telemetry.floor !== null || telemetry.acoustic === 'town_interior';
      if (res.isMelee) {
        setMeleeSignal((n) => n + 1);
        charAudio.playMeleeSwing();
      } else {
        setAssistedFireSignal((n) => n + 1);
        charAudio.playGunshot(indoors);
      }
    } else if (res.empty) {
      charAudio.playEmptyClick();
    }
  }, [characterSelected, activeState.injuries.dead, fireActiveWeapon, charAudio, telemetry.floor, telemetry.acoustic]);

  const handleQuickHeal = useCallback(() => {
    if (!characterSelected || activeState.injuries.dead) return;
    const needsMed =
      activeState.injuries.bleeding ||
      activeState.injuries.fracture ||
      activeState.health < 98 ||
      activeState.needs.infection > 5 ||
      activeState.injuries.pain > 10;
    if (!needsMed) {
      showToast('No medical treatment needed right now.');
      return;
    }
    const inv = activeState.inventory;
    const has = (id: string) => inv.some((i) => i.itemId === id && i.qty > 0);
    let pick: string | null = null;
    if (activeState.injuries.bleeding && has('bandage')) pick = 'bandage';
    else if (activeState.health < 72 && has('first_aid_kit')) pick = 'first_aid_kit';
    else if (activeState.needs.infection > 18 && has('antibiotics')) pick = 'antibiotics';
    else if (activeState.injuries.pain > 20 && has('painkillers')) pick = 'painkillers';
    else if (has('bandage')) pick = 'bandage';
    else if (has('first_aid_kit')) pick = 'first_aid_kit';
    else if (has('painkillers')) pick = 'painkillers';
    else if (has('antibiotics')) pick = 'antibiotics';
    if (!pick) {
      showToast('No medical supplies available in inventory.');
      return;
    }
    if (useItem(activeId, pick)) {
      charAudio.playPickup();
      showToast(`Used ${ITEM_CATALOG[pick]?.name ?? pick}.`);
    }
  }, [characterSelected, activeState.injuries.dead, activeState.injuries.bleeding, activeState.injuries.pain, activeState.health, activeState.needs.infection, activeState.inventory, activeId, useItem, charAudio, showToast]);

  const handleOpenPause = useCallback(() => {
    releasePointerLock();
    setAiming(false);
    setPanel(null);
    setHubOpen(false);
    setPauseOpen(true);
  }, [releasePointerLock]);

  const handleResumeFromPause = useCallback(() => {
    setPauseOpen(false);
    // Request pointer lock synchronously inside the fresh Resume button click gesture
    requestCanvasPointerLock();
  }, [requestCanvasPointerLock]);

  const handleReturnToMainMenu = useCallback(() => {
    releasePointerLock();
    setPauseOpen(false);
    setHubOpen(false);
    setPanel(null);
    setDriving(false);
    setEntered(false);
  }, [releasePointerLock]);

  const handleToggleVehicle = useCallback(() => {
    if (drivingRef.current) {
      const vt = vehicleTelRef.current;
      setDriving(false);
      if (vt) {
        const exitX = vt.x - Math.cos(vt.yaw) * 2.2;
        const exitZ = vt.z + Math.sin(vt.yaw) * 2.2;
        applyPoseOverride([exitX, 0, exitZ], vt.yaw, -0.05);
      }
      showToast('Exited Utility SUV.');
      window.setTimeout(requestCanvasPointerLock, 120);
      return;
    }
    if (nearVehicleRef.current) {
      setAiming(false);
      setPanel(null);
      setDriving(true);
      showToast('Utility SUV: W/S drive · A/D steer · Space brake · L lights · E exit');
    }
  }, [applyPoseOverride, showToast, requestCanvasPointerLock]);

  const handleOpenHub = useCallback(
    (tab: GameplayTab = 'missions') => {
      releasePointerLock();
      setAiming(false);
      setPanel(null);
      setHubTab(tab);
      setHubOpen(true);
    },
    [releasePointerLock]
  );

  const handleInteractTrigger = useCallback(() => {
    if (drivingRef.current || nearVehicleRef.current) {
      handleToggleVehicle();
      return;
    }
    if (nearStationRef.current) {
      handleOpenCharacterSelect();
      return;
    }
    setInteractSignal((n) => n + 1);
    const anchor = nearAnchorRef.current;
    if (anchor) {
      if (collectWorldAnchor(anchor.id, anchor.category, anchor.label)) {
        charAudio.playPickup();
        setNearAnchor(null);
      }
    }
  }, [handleToggleVehicle, handleOpenCharacterSelect, collectWorldAnchor, charAudio]);

  const handleOpenDialogue = useCallback(
    (targetId: string) => {
      releasePointerLock();
      setAiming(false);
      setDialogueTargetId(targetId);
      setPanel('dialogue');
      const prof = profiles.find((p) => p.id === targetId);
      if (prof) charAudio.speak(prof.dialogue.greeting, prof.voiceProfile, true);
    },
    [releasePointerLock, profiles, charAudio]
  );

  const handleOpenHelp = useCallback(() => {
    releasePointerLock();
    setAiming(false);
    setHelpOpen(true);
  }, [releasePointerLock]);

  const handleCloseHelp = useCallback(() => {
    setHelpOpen(false);
  }, []);

  const handleOpenAudioSettings = useCallback(() => {
    releasePointerLock();
    setAiming(false);
    setAudioSettingsOpen(true);
  }, [releasePointerLock]);

  const handleCloseAudioSettings = useCallback(() => {
    setAudioSettingsOpen(false);
  }, []);

  // Freeze survival tick & simulation whenever Pause, Help, Audio Settings, Survival Hub, or Selection is open during active gameplay
  useEffect(() => {
    setSimulationPaused(entered && (pauseOpen || helpOpen || audioSettingsOpen || hubOpen || selectionOpen));
    return () => setSimulationPaused(false);
  }, [entered, pauseOpen, helpOpen, audioSettingsOpen, hubOpen, selectionOpen, setSimulationPaused]);

  // Sync dynamic weather audio bed with GameplayStore weather + indoor muffling
  useEffect(() => {
    if (!entered) return;
    const indoors = telemetry.floor !== null || telemetry.acoustic === 'town_interior';
    audioManager.setWeather(weather === 'storm' ? 'rain_heavy' : weather, indoors);
  }, [entered, weather, telemetry.floor, telemetry.acoustic]);

  // Track landmark discovery & mission progression cleanly on state updates
  const recruitedIds = useMemo(
    () => Object.keys(characters).filter((id) => characters[id]?.isRecruited),
    [characters]
  );

  useEffect(() => {
    if (!entered) return;
    discoverZone(telemetry.zoneName);
    syncMissionProgress({
      zoneName: telemetry.zoneName,
      collectedCount: collectedAnchors.length,
      recruitedIds,
      grantItem: grantItemToActive,
      notify: showToast,
    });
  }, [entered, telemetry.zoneName, collectedAnchors.length, recruitedIds, discoverZone, syncMissionProgress, grantItemToActive, showToast]);

  // Global hotkeys
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape' && audioSettingsOpen) {
        e.preventDefault();
        setAudioSettingsOpen(false);
        return;
      }
      if (e.code === 'Escape' && helpOpen) {
        e.preventDefault();
        setHelpOpen(false);
        return;
      }
      if (e.code === 'Escape' && hubOpen) {
        e.preventDefault();
        setHubOpen(false);
        return;
      }
      if (e.code === 'Escape' && panel !== null) {
        e.preventDefault();
        setPanel(null);
        return;
      }
      if (e.code === 'Escape' && pauseOpen) {
        e.preventDefault();
        setPauseOpen(false);
        return;
      }
      if (!entered || selectionOpen || helpOpen || audioSettingsOpen) return;
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName)) return;
      if (e.repeat) return;

      // Dedicated F shortcut: resume from pause or exit free-cursor mode & restore first-person mouse look
      if (e.code === 'KeyF' && !hubOpen && panel === null) {
        e.preventDefault();
        if (pauseOpen) {
          setPauseOpen(false);
        }
        requestCanvasPointerLock();
        return;
      }

      if (e.code === 'Escape') {
        e.preventDefault();
        handleOpenPause();
        return;
      }
      if (pauseOpen) return;

      if (e.code === 'Enter' || e.code === 'Backspace') {
        e.preventDefault();
      }

      if (e.code === 'KeyB' && !drivingRef.current) {
        handleQuickMelee();
        return;
      }
      if (e.code === 'KeyH') {
        handleQuickHeal();
        return;
      }

      if (e.code === 'KeyJ') {
        if (hubOpen && hubTab === 'missions') setHubOpen(false);
        else handleOpenHub('missions');
        return;
      }
      if (e.code === 'KeyM') {
        if (hubOpen && hubTab === 'map') setHubOpen(false);
        else handleOpenHub('map');
        return;
      }
      if (hubOpen) return;

      if (e.code === 'KeyE' && (drivingRef.current || nearVehicleRef.current)) {
        e.preventDefault();
        handleToggleVehicle();
        return;
      }

      if (e.code === 'KeyZ' && !drivingRef.current) {
        const dx = telemetry.x - Math.sin(telemetry.yaw) * 8;
        const dz = telemetry.z - Math.cos(telemetry.yaw) * 8;
        const dy = Math.max(0, telemetry.y - PLAYER.eyeHeight);
        decoyRevRef.current += 1;
        setDecoyEvent({ x: dx, y: dy, z: dz, rev: decoyRevRef.current });
        audioManager.playFile('/audio/events/metal_slam.wav', {
          bus: 'weapons',
          pos: [dx, dy + 0.3, dz],
          volume: 0.72,
          reverb: telemetry.floor !== null,
        });
        showToast('Stealth decoy tossed — nearby infected distracted.');
        return;
      }

      if (characterSelected && !drivingRef.current) {
        if (e.code === 'KeyI') handleTogglePanel('inventory');
        else if (e.code === 'KeyU') handleTogglePanel('status');
        else if (e.code === 'KeyP') handleTogglePanel('party');
        else if (e.code === 'KeyK') handleTogglePanel('save');
        else if (e.code === 'KeyT') {
          const nearId = nearCompRef.current;
          if (nearId) handleOpenDialogue(nearId);
          else showToast('Move closer to a survivor or companion to talk.');
        }
      }
      if (e.code === 'Escape' && panel !== null) {
        setPanel(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    entered,
    selectionOpen,
    helpOpen,
    audioSettingsOpen,
    hubOpen,
    hubTab,
    pauseOpen,
    characterSelected,
    panel,
    telemetry.x,
    telemetry.y,
    telemetry.z,
    telemetry.yaw,
    telemetry.floor,
    handleOpenHub,
    handleOpenPause,
    handleQuickMelee,
    handleQuickHeal,
    handleToggleVehicle,
    handleTogglePanel,
    handleOpenDialogue,
    showToast,
  ]);

  // Breathing audio feedback tied to exertion/injury (paused while Help or Selection is open)
  useEffect(() => {
    if (!entered || !characterSelected || selectionOpen || helpOpen || muted || activeState.injuries.dead) return;
    const interval = window.setInterval(() => {
      if (activeState.injuries.bleeding || activeState.health < 45) {
        charAudio.playBreath('injured');
      } else if (activeState.needs.stamina < 30) {
        charAudio.playBreath('heavy');
      }
    }, 3600);
    return () => clearInterval(interval);
  }, [entered, characterSelected, selectionOpen, helpOpen, muted, activeState.injuries.dead, activeState.injuries.bleeding, activeState.health, activeState.needs.stamina, charAudio]);

  // Gentle periodic autosave every 90s while active
  useEffect(() => {
    if (!entered || !characterSelected || selectionOpen || helpOpen || activeState.injuries.dead) return;
    const id = window.setInterval(() => {
      saveGame(false);
    }, 90000);
    return () => clearInterval(id);
  }, [entered, characterSelected, selectionOpen, helpOpen, activeState.injuries.dead, saveGame]);

  const legHurt = characterSelected && (activeState.injuries.leftLeg < 60 || activeState.injuries.rightLeg < 60 || activeState.injuries.fracture);
  const armInjured = characterSelected && (activeState.injuries.leftArm < 65 || activeState.injuries.rightArm < 65);
  const speedMult = legHurt ? 0.62 : characterSelected && (activeState.needs.fatigue > 80 || activeState.injuries.pain > 65) ? 0.82 : 1.0;
  const canRun = !legHurt && (!characterSelected || activeState.needs.stamina > 8) && !activeState.injuries.dead;
  const simPaused = pauseOpen || helpOpen || audioSettingsOpen || hubOpen;
  const controlsEnabled = entered && !selectionOpen && !simPaused && !driving && panel === null && !activeState.injuries.dead;

  const nearCompanionName = useMemo(() => {
    if (!nearCompanionId || !characterSelected) return null;
    return profiles.find((p) => p.id === nearCompanionId)?.name ?? null;
  }, [nearCompanionId, characterSelected, profiles]);

  const handlePlayerDamaged = useCallback(
    (damage: number, part: 'torso' | 'leftArm' | 'rightArm' | 'leftLeg' | 'rightLeg', bleed: boolean, infection: number) => {
      const diffMult = gameSettings.difficulty === 'easy' ? 0.65 : gameSettings.difficulty === 'hardcore' ? 1.45 : 1.0;
      const scaled = Math.round(damage * diffMult);
      applyDamage(activeId, bleed ? Math.max(12, scaled) : scaled, part, infection);
      charAudio.playPain();
      setDamageFlash(0.65);
      window.setTimeout(() => setDamageFlash(0), 220);
    },
    [gameSettings.difficulty, applyDamage, activeId, charAudio]
  );

  const handleZombieHit = useCallback(
    (res: ZombieHitResult) => {
      if (!res.hit) {
        showToast('Missed — no target in range.');
        return;
      }
      if (res.killed) {
        const isBoss =
          res.archetypeName === 'The Chief Surgeon' || res.archetypeName === 'Sergeant Hollow';
        recordKill(res.part === 'head', isBoss ? res.archetypeName : undefined);
        showToast(`${res.archetypeName ?? 'Infected'} neutralized.`);
      } else if (res.part === 'head') {
        showToast(`HEADSHOT · -${res.damage}`);
      } else {
        showToast(`HIT ${res.archetypeName ?? 'Infected'} · -${res.damage} HP`);
      }
    },
    [recordKill, showToast]
  );

  const medCount = useMemo(() => {
    if (!characterSelected) return 0;
    return activeState.inventory
      .filter((i) => ['bandage', 'first_aid_kit', 'antibiotics', 'painkillers'].includes(i.itemId))
      .reduce((sum, i) => sum + i.qty, 0);
  }, [characterSelected, activeState.inventory]);

  const colorblindFilter =
    gameSettings.colorblindMode === 'deuteranopia'
      ? 'hue-rotate(-14deg) saturate(1.12)'
      : gameSettings.colorblindMode === 'protanopia'
      ? 'hue-rotate(12deg) contrast(1.06)'
      : gameSettings.colorblindMode === 'tritanopia'
      ? 'hue-rotate(18deg) saturate(0.95)'
      : undefined;

  const activeWeaponDamage = useMemo(() => {
    const wId = activeState.equipped.weaponItemId;
    if (!wId) return 0;
    return ITEM_CATALOG[wId]?.damage ?? 18;
  }, [activeState.equipped.weaponItemId]);

  const weaponHud = useMemo(() => {
    if (!characterSelected) return null;
    const wId = activeState.equipped.weaponItemId;
    if (!wId) return null;
    const def = ITEM_CATALOG[wId];
    if (!def) return null;
    const entry = activeState.inventory.find((i) => i.itemId === wId);
    const reserve = def.ammoItemId
      ? activeState.inventory.find((i) => i.itemId === def.ammoItemId)?.qty ?? 0
      : undefined;
    return {
      name: def.name,
      ammoInMag: def.magSize ? entry?.ammoInMag ?? 0 : undefined,
      magSize: def.magSize,
      reserveAmmo: reserve,
      condition: entry?.condition,
    };
  }, [characterSelected, activeState.equipped.weaponItemId, activeState.inventory]);

  // Swap cleanly into the 3D GTA-style Character Selection stage (single WebGL context!)
  if (selectionOpen) {
    return (
      <>
        <CharacterSelectionScreen
          charAudio={charAudio}
          onDeploy={handleConfirmCharacter}
          onBackToHospital={handleBackFromSelection}
          onOpenHelp={handleOpenHelp}
          initialSelectedId={activeId}
        />
        <HelpGuideModal open={helpOpen} onClose={handleCloseHelp} isGameplayPaused={true} />
      </>
    );
  }

  const gfxQuality = gameSettings.graphicsQuality ?? 'medium';
  const canvasDpr: number | [number, number] =
    gfxQuality === 'low' ? 0.85 : gfxQuality === 'medium' ? 1.0 : gfxQuality === 'high' ? [1, 1.35] : [1, 1.75];

  return (
    <div ref={canvasWrapRef} className="dz-root" style={colorblindFilter ? { filter: colorblindFilter } : undefined}>
      <Canvas
        shadows={gfxQuality !== 'low'}
        dpr={canvasDpr}
        camera={{ fov: 66, near: 0.12, far: 540, position: PLAYER.spawn.position }}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.56,
        }}
      >
        <DeadZoneScene
          sound={sound}
          active={entered}
          controlsEnabled={controlsEnabled}
          onTelemetry={setTelemetry}
          onLockChange={handleLockChange}
          onFlashlightChange={handleFlashlightChange}
          returnSignal={returnSignal}
          poseOverride={poseOverride}
          speedMult={speedMult}
          canRun={canRun}
          mouseSensitivity={gameSettings.mouseSensitivity ?? 1}
          collectedAnchors={collectedAnchors}
          onPoseSync={syncActiveTransform}
          onMovementSnapshot={setActiveMovementSnapshot}
          onNearAnchorChange={setNearAnchor}
          onReloadTrigger={handleReloadTrigger}
          onInteractTrigger={handleInteractTrigger}
          onFireTrigger={handleFireTrigger}
          onAimChange={setAiming}
          onInspectTrigger={handleInspectTrigger}
          onQuickSwitchTrigger={handleQuickSwitchTrigger}
          onCycleWeapon={handleCycleWeapon}
          onPointerUnlockByUser={handleOpenPause}
          profiles={profiles}
          characters={characters}
          activeId={activeId}
          activeSkinColor={characterSelected ? activeProfile.skinColor : '#b59277'}
          activeJacketColor={characterSelected ? activeState.customization.jacketColor : '#2c3338'}
          activeGloveColor={characterSelected ? activeState.customization.gloveColor : '#1e2022'}
          activeWeaponItemId={characterSelected ? activeState.equipped.weaponItemId : null}
          activeWeaponDamage={activeWeaponDamage}
          characterSelected={characterSelected}
          flashlightOn={flashlightOn}
          movementState={telemetry.state}
          armInjured={armInjured}
          aiming={aiming}
          reloadSignal={reloadSignal}
          interactSignal={interactSignal}
          fireSignal={fireSignal}
          assistedFireSignal={assistedFireSignal}
          meleeSignal={meleeSignal}
          inspectSignal={inspectSignal}
          paused={simPaused}
          zombieAudio={zombieAudio}
          onNearCompanionChange={setNearCompanionId}
          onNearSelectStationChange={setNearSelectStation}
          onPlayerDamaged={handlePlayerDamaged}
          onZombieHit={handleZombieHit}
          onTargetZombieChange={setTargetZombie}
          driving={driving}
          onNearVehicleChange={setNearVehicle}
          onVehicleTelemetry={setVehicleTel}
          onDriveDistance={recordDriveDistance}
          worldHour={worldHour}
          weather={weather}
          graphicsQuality={gfxQuality}
          decoyEvent={decoyEvent}
        />
      </Canvas>

      {/* Brief blood-red vignette flash when hit by a zombie */}
      <div
        style={{
          pointerEvents: 'none',
          position: 'fixed',
          inset: 0,
          zIndex: 18,
          background: 'radial-gradient(ellipse at center, rgba(140, 12, 12, 0) 42%, rgba(128, 12, 12, 0.85) 100%)',
          opacity: damageFlash,
          transition: 'opacity 0.28s ease-out',
        }}
      />

      {/* Smooth cinematic fade overlay between landing/selection/hospital */}
      <div
        style={{
          pointerEvents: 'none',
          position: 'fixed',
          inset: 0,
          zIndex: 45,
          background: '#05080d',
          opacity: fadeOpacity,
          transition: 'opacity 0.65s ease',
        }}
      />

      <InspectionHUD
        entered={entered}
        onEnter={handleStartGame}
        hasSave={getHasSave()}
        onContinueSave={handleContinueSave}
        characterSelected={characterSelected}
        telemetry={telemetry}
        muted={muted}
        onToggleMute={handleToggleMute}
        flashlightOn={flashlightOn}
        onToggleFlashlight={handleToggleFlashlightClick}
        onConfirmReturnToStart={handleConfirmReturnToStart}
        activeCharacterName={characterSelected ? activeProfile.name : undefined}
        health={activeState.health}
        stamina={activeState.needs.stamina}
        hunger={activeState.needs.hunger}
        thirst={activeState.needs.thirst}
        infection={activeState.needs.infection}
        temperature={activeState.needs.temperature}
        bleeding={activeState.injuries.bleeding}
        activePanel={panel}
        onTogglePanel={characterSelected ? handleTogglePanel : undefined}
        nearAnchorLabel={nearAnchor?.label ?? null}
        nearCompanionName={nearCompanionName}
        nearSelectStation={nearSelectStation}
        nearVehicle={nearVehicle}
        driving={driving}
        onEnterVehicle={handleToggleVehicle}
        onOpenCharacterSelect={handleOpenCharacterSelect}
        weaponHud={weaponHud}
        toast={toast}
        onOpenHelp={handleOpenHelp}
        onOpenAudioSettings={handleOpenAudioSettings}
        onOpenHub={() => handleOpenHub('missions')}
        onOpenPause={handleOpenPause}
      />

      <ActionBar
        visible={entered && !selectionOpen && !simPaused && !driving && panel === null && !activeState.injuries.dead}
        characterSelected={characterSelected}
        hasFirearm={activeState.equipped.weaponItemId === 'pistol_9mm'}
        ammoInMag={weaponHud?.ammoInMag ?? 0}
        magSize={weaponHud?.magSize ?? 12}
        reserveAmmo={weaponHud?.reserveAmmo ?? 0}
        medCount={medCount}
        flashlightOn={flashlightOn}
        interactReady={Boolean(nearSelectStation || nearAnchor || nearVehicle || nearCompanionId)}
        interactHint={
          nearSelectStation
            ? 'Choose Your Character (E)'
            : nearVehicle
            ? 'Drive Utility SUV (E)'
            : nearAnchor
            ? `Collect ${nearAnchor.label} (E)`
            : nearCompanionName
            ? `Talk to ${nearCompanionName} (T)`
            : 'Interact (E)'
        }
        targetZombie={targetZombie}
        onAttack={handleQuickMelee}
        onShoot={handleAssistedShoot}
        onReload={handleReloadTrigger}
        onHeal={handleQuickHeal}
        onFlashlight={handleToggleFlashlightClick}
        onInteract={handleInteractTrigger}
      />

      <TouchControls
        visible={isTouchDevice && entered && !selectionOpen && !simPaused && panel === null && !activeState.injuries.dead}
        driving={driving}
        onFire={handleFireTrigger}
        onAimChange={setAiming}
        onReload={handleReloadTrigger}
        onMelee={handleQuickMelee}
        onInteract={handleInteractTrigger}
        onJump={() => window.__DEAD_ZONE_DEBUG__?.triggerKey('Space')}
        onCrouch={() => window.__DEAD_ZONE_DEBUG__?.triggerKey('ControlLeft')}
        onFlashlight={handleToggleFlashlightClick}
        onHeal={handleQuickHeal}
        onSwitchWeapon={() => handleCycleWeapon(1)}
        onOpenInventory={() => characterSelected && handleTogglePanel('inventory')}
        onOpenMap={() => handleOpenHub('map')}
        onPause={handleOpenPause}
      />

      <PauseMenuModal
        open={pauseOpen}
        characterSelected={characterSelected}
        characterName={activeProfile.name}
        zoneName={telemetry.zoneName}
        onResume={handleResumeFromPause}
        onOpenInventory={() => { setPauseOpen(false); handleTogglePanel('inventory'); }}
        onOpenMap={() => { setPauseOpen(false); handleOpenHub('map'); }}
        onOpenMissions={() => { setPauseOpen(false); handleOpenHub('missions'); }}
        onOpenStatus={() => { setPauseOpen(false); handleTogglePanel('status'); }}
        onOpenParty={() => { setPauseOpen(false); handleTogglePanel('party'); }}
        onOpenAudio={() => { setPauseOpen(false); handleOpenAudioSettings(); }}
        onOpenHelp={() => { setPauseOpen(false); handleOpenHelp(); }}
        onSaveGame={() => { saveGame(true); setPauseOpen(false); }}
        onMainMenu={handleReturnToMainMenu}
      />

      {entered && (
        <CompassAndObjectiveHUD
          playerX={driving && vehicleTel ? vehicleTel.x : telemetry.x}
          playerZ={driving && vehicleTel ? vehicleTel.z : telemetry.z}
          playerYaw={driving && vehicleTel ? vehicleTel.yaw : telemetry.yaw}
          driving={driving}
          vehicleTel={vehicleTel}
        />
      )}

      <GameplayPanels
        open={hubOpen}
        tab={hubTab}
        onTabChange={setHubTab}
        onClose={() => setHubOpen(false)}
        playerX={driving && vehicleTel ? vehicleTel.x : telemetry.x}
        playerZ={driving && vehicleTel ? vehicleTel.z : telemetry.z}
        characterName={characterSelected ? activeProfile.name : 'Unassigned'}
        zoneName={telemetry.zoneName}
        grantItem={grantItemToActive}
        repairWeapon={repairActiveWeapon}
        notify={showToast}
      />

      <SubtitleOverlay />

      {characterSelected && (
        <CharacterPanels
          panel={panel}
          dialogueTargetId={dialogueTargetId}
          onClose={() => setPanel(null)}
          charAudio={charAudio}
          onSwitchSuccess={(pos, yaw, pitch) => {
            applyPoseOverride(pos, yaw, pitch);
            setPanel(null);
          }}
          onRespawn={(pos, yaw, pitch) => {
            applyPoseOverride(pos, yaw, pitch);
            setPanel(null);
          }}
        />
      )}

      <HelpGuideModal open={helpOpen} onClose={handleCloseHelp} isGameplayPaused={entered} />
      <AudioSettingsPanel open={audioSettingsOpen} onClose={handleCloseAudioSettings} />
    </div>
  );
}

export default App;
