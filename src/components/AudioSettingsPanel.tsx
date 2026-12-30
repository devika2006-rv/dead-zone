import { useEffect, useState } from 'react';
import { Volume2, VolumeX, X, Headphones, Speaker, Sparkles } from 'lucide-react';
import { audioManager } from '../audio/AudioManager';
import type { AudioBusName, AudioPreset, AudioSettings } from '../audio/AudioManager';

interface AudioSettingsPanelProps {
  open: boolean;
  onClose: () => void;
}

const SLIDERS: { key: 'master' | AudioBusName; label: string }[] = [
  { key: 'master', label: 'Master Volume' },
  { key: 'music', label: 'Background Music' },
  { key: 'ambience', label: 'Environmental Ambience' },
  { key: 'zombies', label: 'Zombie Sounds' },
  { key: 'voices', label: 'Human Voices & Dialogue' },
  { key: 'weapons', label: 'Weapons & Combat' },
  { key: 'movement', label: 'Player Movement' },
  { key: 'ui', label: 'UI & Interaction Sounds' },
];

const PRESETS: { id: AudioPreset; label: string }[] = [
  { id: 'cinematic', label: 'Cinematic' },
  { id: 'immersive', label: 'Immersive' },
  { id: 'performance', label: 'Performance' },
];

export function AudioSettingsPanel({ open, onClose }: AudioSettingsPanelProps) {
  const [settings, setSettings] = useState<AudioSettings>(() => audioManager.getSettings());

  useEffect(() => audioManager.subscribeSettings(setSettings), []);

  if (!open) return null;

  return (
    <div
      id="audio-settings-modal"
      className="dz-help-backdrop"
      style={{ zIndex: 85 }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="dz-help-window"
        style={{ width: 'min(540px, 100%)', height: 'min(610px, calc(100vh - 40px))' }}
      >
        <div className="dz-help-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <Volume2 size={16} color="#9bc2eb" />
            <h2 className="font-display" style={{ margin: 0, fontSize: 19, letterSpacing: '0.16em', color: '#f1f5f9' }}>
              AUDIO SETTINGS
            </h2>
          </div>
          <button
            id="audio-settings-close-btn"
            className="dz-tool-btn"
            style={{ height: 32, padding: '0 12px' }}
            onClick={onClose}
          >
            <X size={13} />
            <span>Close</span>
          </button>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Presets */}
          <div>
            <div style={{ fontSize: 9, letterSpacing: '0.22em', color: '#8398b0', textTransform: 'uppercase', marginBottom: 6 }}>
              Audio Preset
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              {PRESETS.map((p) => (
                <button
                  key={p.id}
                  className="dz-tool-btn"
                  style={{
                    flex: 1,
                    height: 30,
                    borderColor: settings.preset === p.id ? 'rgba(156, 198, 240, 0.78)' : undefined,
                    background: settings.preset === p.id ? 'rgba(28, 46, 68, 0.9)' : undefined,
                    color: settings.preset === p.id ? '#fff' : '#9ab0c7',
                  }}
                  onClick={() => audioManager.applyPreset(p.id)}
                >
                  <Sparkles size={11} />
                  <span>{p.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* 8 Volume Buses */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {SLIDERS.map(({ key, label }) => (
              <div key={key}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5, color: '#d0dce8', marginBottom: 3 }}>
                  <span>{label}</span>
                  <span style={{ color: '#8ea5bd' }}>{Math.round(settings[key] * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={settings[key]}
                  onChange={(e) => audioManager.updateSettings({ [key]: Number(e.target.value) })}
                  style={{ width: '100%', accentColor: '#76a6d6', cursor: 'pointer' }}
                />
              </div>
            ))}
          </div>

          {/* Output & Spatial Toggles */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <button
              className="dz-tool-btn"
              style={{
                height: 34,
                borderColor: settings.outputMode === 'headphones' ? 'rgba(156, 198, 240, 0.72)' : undefined,
              }}
              onClick={() => audioManager.updateSettings({ outputMode: 'headphones' })}
            >
              <Headphones size={13} />
              <span>Headphones (HRTF)</span>
            </button>
            <button
              className="dz-tool-btn"
              style={{
                height: 34,
                borderColor: settings.outputMode === 'speakers' ? 'rgba(156, 198, 240, 0.72)' : undefined,
              }}
              onClick={() => audioManager.updateSettings({ outputMode: 'speakers' })}
            >
              <Speaker size={13} />
              <span>Speakers (Stereo)</span>
            </button>
            <button
              className="dz-tool-btn"
              style={{ height: 32 }}
              onClick={() => audioManager.updateSettings({ spatialAudio: !settings.spatialAudio })}
            >
              3D Spatial: {settings.spatialAudio ? 'ON' : 'OFF'}
            </button>
            <button
              className="dz-tool-btn"
              style={{ height: 32, color: settings.muted ? '#f1948a' : '#cde0f2' }}
              onClick={() => audioManager.updateSettings({ muted: !settings.muted })}
            >
              {settings.muted ? <VolumeX size={13} /> : <Volume2 size={13} />}
              <span>{settings.muted ? 'Unmute All' : 'Mute All'}</span>
            </button>
          </div>

          {/* Subtitles & Directional Indicators */}
          <div style={{ paddingTop: 10, borderTop: '1px solid rgba(72, 92, 114, 0.42)', display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ fontSize: 9, letterSpacing: '0.22em', color: '#8398b0', textTransform: 'uppercase' }}>
              Subtitles &amp; Accessibility
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                className="dz-tool-btn"
                style={{ flex: 1, height: 30 }}
                onClick={() => audioManager.updateSettings({ subtitlesEnabled: !settings.subtitlesEnabled })}
              >
                Subtitles: {settings.subtitlesEnabled ? 'ON' : 'OFF'}
              </button>
              <button
                className="dz-tool-btn"
                style={{ flex: 1, height: 30 }}
                onClick={() => audioManager.updateSettings({ directionalIndicators: !settings.directionalIndicators })}
              >
                Direction Cues: {settings.directionalIndicators ? 'ON' : 'OFF'}
              </button>
            </div>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <span style={{ fontSize: 10, color: '#94a9bf', marginRight: 4 }}>Size:</span>
              {(['sm', 'md', 'lg'] as const).map((sz) => (
                <button
                  key={sz}
                  className="dz-tool-btn"
                  style={{
                    height: 26,
                    padding: '0 12px',
                    borderColor: settings.subtitleSize === sz ? 'rgba(156, 198, 240, 0.72)' : undefined,
                  }}
                  onClick={() => audioManager.updateSettings({ subtitleSize: sz })}
                >
                  {sz.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          <button
            className="dz-tool-btn"
            style={{ height: 34, borderColor: 'rgba(130, 178, 224, 0.5)' }}
            onClick={() => {
              audioManager.unlock();
              audioManager.playFile('/audio/weapons/pistol_fire_int.wav', { bus: 'weapons', volume: 0.7, reverb: true });
              audioManager.pushSubtitle('Audio Test', 'Corridor acoustics check — spatial playback active.', 'env', 2400);
            }}
          >
            Test Audio Playback
          </button>
        </div>
      </div>
    </div>
  );
}
