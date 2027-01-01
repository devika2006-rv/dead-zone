import { memo, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { createMaterialLibrary } from './materials/materialLibrary';
import { CollisionWorld } from './collision/CollisionWorld';
import { WorldRegistry } from './collision/WorldRegistry';
import { buildHospital } from './hospital/HospitalBuilder';
import { buildTerrainAndRoads } from './exterior/TerrainAndRoads';
import { buildCourtyard } from './exterior/Courtyard';
import { buildTownBuildings } from './exterior/TownBuildings';
import { buildVehicles } from './exterior/Vehicles';
import { buildForestAndBounds } from './exterior/ForestAndBounds';
import { buildSurvivalProps } from './exterior/SurvivalProps';
import { LightingAndFog } from './atmosphere/LightingAndFog';
import { FirstPersonController } from './navigation/FirstPersonController';
import type { NearbyAnchorInfo, PoseOverride } from './navigation/FirstPersonController';
import { FirstPersonHands } from '../characters/FirstPersonHands';
import { CompanionSystem } from '../characters/CompanionSystem';
import type { CompanionCombatNode } from '../characters/CompanionSystem';
import { CharacterSelectStation } from './hospital/CharacterSelectStation';
import { ZombieSystem } from '../zombies/ZombieSystem';
import { DrivableVehicle } from '../gameplay/DrivableVehicle';
import type { VehicleTelemetry } from '../gameplay/DrivableVehicle';
import type { DynamicWeather, GraphicsQuality } from '../gameplay/types';
import type { ZombieAudioManager } from '../zombies/zombieAudio';
import type { ZombieHitResult } from '../zombies/types';
import type { TargetedZombieInfo } from '../components/ActionBar';
import type { CharacterProfile, CharacterRuntimeState } from '../characters/types';
import type { SoundEngine } from './audio/SoundEngine';
import type { MovementState, PlayerTelemetry } from '../types/world';

interface DeadZoneSceneProps {
  sound: SoundEngine;
  active: boolean;
  controlsEnabled: boolean;
  onTelemetry: (t: PlayerTelemetry) => void;
  onLockChange: (locked: boolean) => void;
  onFlashlightChange: (on: boolean) => void;
  returnSignal: number;
  poseOverride: PoseOverride | null;
  speedMult: number;
  canRun: boolean;
  mouseSensitivity?: number;
  collectedAnchors: string[];
  onPoseSync: (x: number, feetY: number, z: number, yaw: number, pitch: number) => void;
  onMovementSnapshot: (
    moving: boolean,
    running: boolean,
    stealth: boolean,
    sitting: boolean,
    indoors: boolean,
    flashlightOn: boolean
  ) => void;
  onNearAnchorChange: (anchor: NearbyAnchorInfo | null) => void;
  onReloadTrigger: () => void;
  onInteractTrigger: () => void;
  onFireTrigger: () => void;
  onAimChange: (aiming: boolean) => void;
  onInspectTrigger: () => void;
  onQuickSwitchTrigger: (slotIndex: number) => void;
  onCycleWeapon?: (dir: 1 | -1) => void;
  onPointerUnlockByUser?: () => void;
  profiles: CharacterProfile[];
  characters: Record<string, CharacterRuntimeState>;
  activeId: string;
  activeSkinColor: string;
  activeJacketColor: string;
  activeGloveColor: string;
  activeWeaponItemId: string | null;
  activeWeaponDamage: number;
  characterSelected: boolean;
  flashlightOn: boolean;
  movementState: MovementState;
  armInjured: boolean;
  aiming: boolean;
  reloadSignal: number;
  interactSignal: number;
  fireSignal: number;
  assistedFireSignal?: number;
  meleeSignal?: number;
  inspectSignal: number;
  paused?: boolean;
  zombieAudio: ZombieAudioManager;
  onNearCompanionChange: (id: string | null) => void;
  onNearSelectStationChange: (near: boolean) => void;
  onPlayerDamaged: (damage: number, part: 'torso' | 'leftArm' | 'rightArm' | 'leftLeg' | 'rightLeg', bleed: boolean, infection: number) => void;
  onZombieHit: (res: ZombieHitResult) => void;
  onTargetZombieChange?: (t: TargetedZombieInfo | null) => void;
  driving: boolean;
  onNearVehicleChange: (near: boolean) => void;
  onVehicleTelemetry: (t: VehicleTelemetry) => void;
  onDriveDistance: (meters: number) => void;
  worldHour?: number;
  weather?: DynamicWeather;
  graphicsQuality?: GraphicsQuality;
  decoyEvent?: { x: number; y: number; z: number; rev: number } | null;
}

/**
 * Master 3D Scene integrating Phases 1–5:
 * - Phase 1: World foundation, terrain, coordinate system, materials, collision & registry
 * - Phase 2: Complete U-shaped 3-storey hospital exterior & interior (all 3 floors)
 * - Phase 3: Courtyard, parking, ambulances/cars, town buildings, streets, forest & boundaries
 * - Phase 4: Dark-night moonlight, dense fog, light shafts, atmospheric particles & spatial audio
 * - Phase 5: First-person navigation & collision controller (physical walk only — no teleportation)
 */
export const DeadZoneScene = memo(function DeadZoneScene({
  sound,
  active,
  controlsEnabled,
  onTelemetry,
  onLockChange,
  onFlashlightChange,
  returnSignal,
  poseOverride,
  speedMult,
  canRun,
  mouseSensitivity = 1,
  collectedAnchors,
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
  profiles,
  characters,
  activeId,
  activeSkinColor,
  activeJacketColor,
  activeGloveColor,
  activeWeaponItemId,
  activeWeaponDamage,
  characterSelected,
  flashlightOn,
  movementState,
  armInjured,
  aiming,
  reloadSignal,
  interactSignal,
  fireSignal,
  assistedFireSignal = 0,
  meleeSignal = 0,
  inspectSignal,
  paused = false,
  zombieAudio,
  onNearCompanionChange,
  onNearSelectStationChange,
  onPlayerDamaged,
  onZombieHit,
  onTargetZombieChange,
  driving,
  onNearVehicleChange,
  onVehicleTelemetry,
  onDriveDistance,
  worldHour = 23.2,
  weather = 'fog',
  graphicsQuality = 'medium',
  decoyEvent = null,
}: DeadZoneSceneProps) {
  const companionNodesRef = useRef<CompanionCombatNode[]>([]);
  const world = useMemo(() => {
    const mats = createMaterialLibrary();
    const collision = new CollisionWorld();
    const registry = new WorldRegistry();

    const terrainGroup = buildTerrainAndRoads(mats, collision);
    const courtyardGroup = buildCourtyard(mats, collision, registry);
    const hospitalGroup = buildHospital(mats, collision, registry);
    const townGroup = buildTownBuildings(mats, collision, registry);
    const vehicleGroup = buildVehicles(mats, collision, registry);
    const forestGroup = buildForestAndBounds(mats, collision);
    const propsGroup = buildSurvivalProps(mats, collision, registry);

    return {
      mats,
      collision,
      registry,
      terrainGroup,
      courtyardGroup,
      hospitalGroup,
      townGroup,
      vehicleGroup,
      forestGroup,
      propsGroup,
    };
  }, []);

  useEffect(() => {
    return () => {
      // Properly dispose all GPU geometries & materials on unmount (prevents memory leaks!)
      const disposed = new Set<THREE.BufferGeometry>();
      const disposeGroup = (grp: THREE.Object3D) => {
        grp.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (mesh.geometry && !disposed.has(mesh.geometry)) {
            disposed.add(mesh.geometry);
            mesh.geometry.dispose();
          }
        });
      };
      disposeGroup(world.terrainGroup);
      disposeGroup(world.courtyardGroup);
      disposeGroup(world.hospitalGroup);
      disposeGroup(world.townGroup);
      disposeGroup(world.vehicleGroup);
      disposeGroup(world.forestGroup);
      disposeGroup(world.propsGroup);
      world.mats.dispose();
    };
  }, [world]);

  return (
    <>
      <LightingAndFog worldHour={worldHour} weather={weather} quality={graphicsQuality} />
      <primitive object={world.terrainGroup} />
      <primitive object={world.courtyardGroup} />
      <primitive object={world.hospitalGroup} />
      <primitive object={world.townGroup} />
      <primitive object={world.vehicleGroup} />
      <primitive object={world.forestGroup} />
      <primitive object={world.propsGroup} />
      <FirstPersonController
        collision={world.collision}
        registry={world.registry}
        sound={sound}
        onTelemetry={onTelemetry}
        onLockChange={onLockChange}
        onFlashlightChange={onFlashlightChange}
        returnSignal={returnSignal}
        active={active}
        controlsEnabled={controlsEnabled}
        poseOverride={poseOverride}
        speedMult={speedMult}
        canRun={canRun}
        mouseSensitivity={mouseSensitivity}
        collectedAnchors={collectedAnchors}
        onPoseSync={onPoseSync}
        onMovementSnapshot={onMovementSnapshot}
        onNearAnchorChange={onNearAnchorChange}
        onReloadTrigger={onReloadTrigger}
        onInteractTrigger={onInteractTrigger}
        onFireTrigger={onFireTrigger}
        onAimChange={onAimChange}
        onInspectTrigger={onInspectTrigger}
        onQuickSwitchTrigger={onQuickSwitchTrigger}
        onCycleWeapon={onCycleWeapon}
        onPointerUnlockByUser={onPointerUnlockByUser}
      />
      {active && (
        <FirstPersonHands
          skinColor={activeSkinColor}
          jacketColor={activeJacketColor}
          gloveColor={activeGloveColor}
          weaponItemId={characterSelected ? activeWeaponItemId : null}
          flashlightOn={flashlightOn}
          movementState={movementState}
          armInjured={armInjured}
          aiming={aiming}
          reloadSignal={reloadSignal}
          interactSignal={interactSignal}
          fireSignal={fireSignal}
          inspectSignal={inspectSignal}
        />
      )}
      <CharacterSelectStation visible={true} onNearChange={onNearSelectStationChange} />
      {characterSelected && (
        <CompanionSystem
          collision={world.collision}
          profiles={profiles}
          characters={characters}
          activeId={activeId}
          paused={paused}
          companionNodesRef={companionNodesRef}
          onNearCompanionChange={onNearCompanionChange}
        />
      )}
      <DrivableVehicle
        collision={world.collision}
        driving={driving}
        paused={paused}
        onNearChange={onNearVehicleChange}
        onTelemetry={onVehicleTelemetry}
        onDistanceDriven={onDriveDistance}
      />
      <ZombieSystem
        collision={world.collision}
        audio={zombieAudio}
        active={characterSelected}
        paused={paused}
        playerMoving={movementState === 'WALKING' || movementState === 'RUNNING' || movementState === 'CROUCHING' || movementState === 'CRAWLING'}
        playerRunning={movementState === 'RUNNING'}
        playerStealth={movementState === 'CROUCHING' || movementState === 'CRAWLING'}
        flashlightOn={flashlightOn}
        weaponItemId={characterSelected ? activeWeaponItemId : null}
        weaponDamage={activeWeaponDamage}
        fireSignal={fireSignal}
        assistedFireSignal={assistedFireSignal}
        meleeSignal={meleeSignal}
        decoyEvent={decoyEvent}
        companionNodesRef={companionNodesRef}
        onPlayerDamaged={onPlayerDamaged}
        onHitConfirm={onZombieHit}
        onTargetChange={onTargetZombieChange}
      />
    </>
  );
});
