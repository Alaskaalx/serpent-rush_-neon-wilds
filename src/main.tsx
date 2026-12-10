import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { AppErrorBoundary } from './ui/AppErrorBoundary.tsx';
import './index.css';

declare global {
  interface Window {
    __SERPENT_RUSH_BOOTED__?: boolean;
    __SERPENT_RUSH_SHOW_BOOT_ERROR__?: (detail: string) => void;
  }
}

function bootstrap(): void {
  const rootEl = document.getElementById('root');
  if (!rootEl) {
    const err = new Error('Root container #root not found in document.');
    console.error('[Main]', err);
    window.__SERPENT_RUSH_SHOW_BOOT_ERROR__?.(err.message);
    return;
  }

  try {
    createRoot(rootEl).render(
      <AppErrorBoundary scopeLabel="root">
        <App />
      </AppErrorBoundary>,
    );
    window.__SERPENT_RUSH_BOOTED__ = true;
    document.body.dataset.state = 'mounted';
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('[Main] Failed to mount React application:', err);
    window.__SERPENT_RUSH_SHOW_BOOT_ERROR__?.(message);
  }
}

bootstrap();
