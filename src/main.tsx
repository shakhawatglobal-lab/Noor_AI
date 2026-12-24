import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { reloadWithCacheRecovery } from './utils/lazyWithRetry';

if (typeof window !== 'undefined') {
  window.addEventListener('vite:preloadError', (event) => {
    event.preventDefault();
    void reloadWithCacheRecovery(false);
  });
}

createRoot(document.getElementById('root')!).render(<App />);
