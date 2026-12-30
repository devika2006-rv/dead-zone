import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { CharacterProvider } from './characters/CharacterStore';
import { GameplayProvider } from './gameplay/GameplayStore';
import App from './App';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <CharacterProvider>
      <GameplayProvider>
        <App />
      </GameplayProvider>
    </CharacterProvider>
  </StrictMode>
);
