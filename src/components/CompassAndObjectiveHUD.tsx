import { Compass, Target, Car } from 'lucide-react';
import { useGameplay } from '../gameplay/GameplayStore';
import { MISSIONS } from '../gameplay/gameData';
import type { VehicleTelemetry } from '../gameplay/DrivableVehicle';

interface CompassAndObjectiveHUDProps {
  playerX: number;
  playerZ: number;
  playerYaw: number;
  driving: boolean;
  vehicleTel: VehicleTelemetry | null;
}

export function CompassAndObjectiveHUD({
  playerX,
  playerZ,
  playerYaw,
  driving,
  vehicleTel,
}: CompassAndObjectiveHUDProps) {
  const { settings, activeMissionId, missionStatus, waypoint, worldHour, weather } = useGameplay();
  const mission = MISSIONS.find((m) => m.id === activeMissionId);
  const completed = mission ? missionStatus[mission.id] === 'completed' : false;

  const deg = (((-playerYaw * 180) / Math.PI) % 360 + 360) % 360;
  const cardinal =
    deg >= 337.5 || deg < 22.5 ? 'N' :
    deg < 67.5 ? 'NE' :
    deg < 112.5 ? 'E' :
    deg < 157.5 ? 'SE' :
    deg < 202.5 ? 'S' :
    deg < 247.5 ? 'SW' :
    deg < 292.5 ? 'W' : 'NW';

  let wpDist: number | null = null;
  if (waypoint) {
    wpDist = Math.round(Math.hypot(waypoint[0] - playerX, waypoint[1] - playerZ));
  }

  const hh = String(Math.floor(worldHour)).padStart(2, '0');
  const mm = String(Math.floor((worldHour % 1) * 60)).padStart(2, '0');

  return (
    <>
      {settings.showCompass && (
        <div
          id="dz-compass-strip"
          style={{
            position: 'fixed',
            left: '50%',
            top: 60,
            transform: 'translateX(-50%)',
            zIndex: 19,
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            padding: '5px 14px',
            background: 'rgba(8, 13, 20, 0.72)',
            border: '1px solid rgba(108, 138, 170, 0.36)',
            backdropFilter: 'blur(4px)',
            fontSize: 10,
            letterSpacing: '0.18em',
            color: '#c9d9eb',
            pointerEvents: 'none',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <Compass size={12} /> {cardinal} {Math.round(deg)}°
          </span>
          <span style={{ opacity: 0.4 }}>|</span>
          <span style={{ color: '#9ab0c7' }}>
            {hh}:{mm} · {weather.replace('_', ' ').toUpperCase()}
          </span>
          {wpDist !== null && (
            <>
              <span style={{ opacity: 0.4 }}>|</span>
              <span style={{ color: '#e6c17a', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <Target size={11} /> {wpDist}m
              </span>
            </>
          )}
        </div>
      )}

      {settings.showObjectiveHud && mission && !completed && (
        <div
          id="dz-objective-strip"
          style={{
            position: 'fixed',
            left: 16,
            bottom: 16,
            zIndex: 19,
            padding: '7px 12px',
            background: 'rgba(8, 13, 20, 0.72)',
            borderLeft: '2px solid rgba(235, 190, 110, 0.75)',
            backdropFilter: 'blur(4px)',
            maxWidth: 310,
            pointerEvents: 'none',
          }}
        >
          <div style={{ fontSize: 9, letterSpacing: '0.2em', color: '#e6be7a', textTransform: 'uppercase' }}>
            {mission.category} Objective
          </div>
          <div style={{ fontSize: 11, color: '#e8eff7', marginTop: 2 }}>{mission.objectiveLabel}</div>
        </div>
      )}

      {driving && vehicleTel && (
        <div
          id="dz-vehicle-hud"
          style={{
            position: 'fixed',
            left: '50%',
            bottom: 22,
            transform: 'translateX(-50%)',
            zIndex: 22,
            display: 'flex',
            alignItems: 'center',
            gap: 16,
            padding: '8px 18px',
            background: 'rgba(10, 16, 24, 0.88)',
            border: '1px solid rgba(140, 180, 220, 0.5)',
            fontSize: 11,
            letterSpacing: '0.12em',
            color: '#e6eff8',
            pointerEvents: 'none',
          }}
        >
          <Car size={15} color="#a4ccf5" />
          <span>{Math.round(vehicleTel.speed * 3.6)} KM/H</span>
          <span style={{ color: '#e6c17a' }}>FUEL {Math.round(vehicleTel.fuel)}%</span>
          <span style={{ color: '#8ac096' }}>HP {Math.round(vehicleTel.health)}%</span>
          <span style={{ fontSize: 9, color: '#8ea4bc' }}>E Exit · L Lights</span>
        </div>
      )}
    </>
  );
}
