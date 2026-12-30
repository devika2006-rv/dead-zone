import { useEffect, useState } from 'react';
import { audioManager } from '../audio/AudioManager';
import type { AudioSettings, SubtitleEntry } from '../audio/AudioManager';

export function SubtitleOverlay() {
  const [subs, setSubs] = useState<SubtitleEntry[]>([]);
  const [settings, setSettings] = useState<AudioSettings>(() => audioManager.getSettings());

  useEffect(() => {
    const u1 = audioManager.subscribeSubtitles(setSubs);
    const u2 = audioManager.subscribeSettings(setSettings);
    return () => {
      u1();
      u2();
    };
  }, []);

  if (!settings.subtitlesEnabled || subs.length === 0) return null;

  const fontSize = settings.subtitleSize === 'lg' ? 14.5 : settings.subtitleSize === 'sm' ? 11 : 12.5;
  const active = subs[subs.length - 1];

  const dirArrow =
    active.angleDeg !== undefined
      ? Math.abs(active.angleDeg) < 30
        ? '↑'
        : Math.abs(active.angleDeg) > 150
        ? '↓'
        : active.angleDeg > 0
        ? '→'
        : '←'
      : null;

  return (
    <div
      id="dz-subtitle-overlay"
      style={{
        position: 'fixed',
        left: '50%',
        bottom: 138,
        transform: 'translateX(-50%)',
        zIndex: 90,
        maxWidth: 'min(640px, 88vw)',
        padding: '8px 16px',
        background: 'rgba(6, 10, 16, 0.8)',
        border:
          active.kind === 'zombie'
            ? '1px solid rgba(178, 72, 68, 0.45)'
            : active.kind === 'env'
            ? '1px solid rgba(108, 134, 162, 0.4)'
            : '1px solid rgba(164, 198, 232, 0.45)',
        backdropFilter: 'blur(4px)',
        textAlign: 'center',
        pointerEvents: 'none',
      }}
    >
      <div style={{ fontSize, lineHeight: 1.45, color: '#edf2f7' }}>
        {dirArrow && (
          <span style={{ color: '#e6b870', marginRight: 8, fontWeight: 700 }}>{dirArrow}</span>
        )}
        <strong
          style={{
            color:
              active.kind === 'zombie'
                ? '#e38a84'
                : active.kind === 'env'
                ? '#95b2cf'
                : '#b7d6f5',
            marginRight: 6,
            letterSpacing: '0.06em',
          }}
        >
          {active.speaker}:
        </strong>
        <span>{active.kind === 'env' || active.kind === 'zombie' ? `[${active.text}]` : active.text}</span>
      </div>
    </div>
  );
}
