import {
  Play,
  Package,
  Map as MapIcon,
  Flag,
  Heart,
  Users,
  SlidersHorizontal,
  HelpCircle,
  Save,
  Home,
} from 'lucide-react';

interface PauseMenuModalProps {
  open: boolean;
  characterSelected: boolean;
  characterName: string;
  zoneName: string;
  onResume: () => void;
  onOpenInventory: () => void;
  onOpenMap: () => void;
  onOpenMissions: () => void;
  onOpenStatus: () => void;
  onOpenParty: () => void;
  onOpenAudio: () => void;
  onOpenHelp: () => void;
  onSaveGame: () => void;
  onMainMenu: () => void;
}

export function PauseMenuModal({
  open,
  characterSelected,
  characterName,
  zoneName,
  onResume,
  onOpenInventory,
  onOpenMap,
  onOpenMissions,
  onOpenStatus,
  onOpenParty,
  onOpenAudio,
  onOpenHelp,
  onSaveGame,
  onMainMenu,
}: PauseMenuModalProps) {
  if (!open) return null;

  const btnStyle: React.CSSProperties = {
    width: '100%',
    height: 38,
    justifyContent: 'flex-start',
    padding: '0 14px',
    gap: 10,
  };

  return (
    <div
      id="pause-menu-modal"
      className="dz-help-backdrop"
      style={{ zIndex: 86 }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onResume();
      }}
    >
      <div
        className="dz-help-window"
        style={{ width: 'min(420px, 100%)', height: 'auto', maxHeight: 'calc(100vh - 48px)' }}
      >
        <div className="dz-help-header">
          <div>
            <h2 className="font-display" style={{ margin: 0, fontSize: 22, letterSpacing: '0.2em', color: '#f1f5f9' }}>
              PAUSED
            </h2>
            <div style={{ fontSize: 10, letterSpacing: '0.14em', color: '#8fa6be', marginTop: 3 }}>
              {characterSelected ? characterName : 'Unassigned'} · {zoneName}
            </div>
          </div>
          <span className="dz-help-paused-badge">SIM FROZEN</span>
        </div>

        <div style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 8, overflowY: 'auto' }}>
          <button
            id="pause-resume-btn"
            className="dz-tool-btn"
            style={{
              ...btnStyle,
              borderColor: 'rgba(162, 206, 245, 0.72)',
              background: 'rgba(26, 44, 66, 0.92)',
              color: '#ffffff',
            }}
            onClick={onResume}
          >
            <Play size={14} />
            <span>Resume Game</span>
          </button>

          {characterSelected && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <button id="pause-inv-btn" className="dz-tool-btn" style={btnStyle} onClick={onOpenInventory}>
                <Package size={14} />
                <span>Inventory</span>
              </button>
              <button id="pause-status-btn" className="dz-tool-btn" style={btnStyle} onClick={onOpenStatus}>
                <Heart size={14} />
                <span>Status</span>
              </button>
              <button id="pause-party-btn" className="dz-tool-btn" style={btnStyle} onClick={onOpenParty}>
                <Users size={14} />
                <span>Companions</span>
              </button>
              <button id="pause-save-btn" className="dz-tool-btn" style={btnStyle} onClick={onSaveGame}>
                <Save size={14} />
                <span>Save Game</span>
              </button>
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <button id="pause-missions-btn" className="dz-tool-btn" style={btnStyle} onClick={onOpenMissions}>
              <Flag size={14} />
              <span>Missions</span>
            </button>
            <button id="pause-map-btn" className="dz-tool-btn" style={btnStyle} onClick={onOpenMap}>
              <MapIcon size={14} />
              <span>Map</span>
            </button>
            <button id="pause-audio-btn" className="dz-tool-btn" style={btnStyle} onClick={onOpenAudio}>
              <SlidersHorizontal size={14} />
              <span>Audio</span>
            </button>
            <button id="pause-help-btn" className="dz-tool-btn" style={btnStyle} onClick={onOpenHelp}>
              <HelpCircle size={14} />
              <span>Help Guide</span>
            </button>
          </div>

          <button
            id="pause-menu-btn"
            className="dz-tool-btn"
            style={{
              ...btnStyle,
              marginTop: 4,
              borderColor: 'rgba(204, 118, 110, 0.45)',
              color: '#ebb4ae',
            }}
            onClick={onMainMenu}
          >
            <Home size={14} />
            <span>Main Menu</span>
          </button>
        </div>
      </div>
    </div>
  );
}
