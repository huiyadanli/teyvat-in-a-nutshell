import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/noto-serif-sc/700.css';
import '@fontsource/noto-serif-sc/900.css';
import './styles.css';
import App from './App';

// older versions stored the page in the URL hash; drop it so the book always opens at the cover
if (/^#[sf]\d+$/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search);

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
);
