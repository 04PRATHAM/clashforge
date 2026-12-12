import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { initCrazyGames } from './utils/crazyGames';
import './index.css';

void initCrazyGames();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
