import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import { PublicProduct } from './components/PublicProduct';
import './index.css';
import { initTheme } from './kit';

initTheme();

// QR Code do produto abre /p/<id>: página pública, sem login
const publicMatch = window.location.pathname.match(/^\/p\/([^/]+)/);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {publicMatch ? <PublicProduct id={decodeURIComponent(publicMatch[1])} /> : <App />}
  </StrictMode>,
);
