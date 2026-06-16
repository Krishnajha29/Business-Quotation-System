import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Prevent development-websocket/HMR warnings from triggering breaking error state indicators or console/overlay noise
window.addEventListener('unhandledrejection', (event) => {
  if (
    event.reason && 
    (String(event.reason).includes('WebSocket') || 
     String(event.reason).includes('websocket') || 
     String(event.reason).includes('HMR') || 
     String(event.reason.message || '').includes('WebSocket') || 
     String(event.reason.message || '').includes('websocket'))
  ) {
    event.preventDefault();
  }
});

window.addEventListener('error', (event) => {
  if (
    event.message && 
    (event.message.includes('WebSocket') || 
     event.message.includes('websocket') || 
     event.message.includes('HMR'))
  ) {
    event.preventDefault();
  }
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

