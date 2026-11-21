import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import './landing/styles/landing.css';
import './onboarding/onboarding.css';
import './shared/shared.css';

// A React-alkalmazás belépési pontja: az <App /> komponenst az index.html
// <div id="root"> elemébe rajzolja ki.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
