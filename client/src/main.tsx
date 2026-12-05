import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { registerSW } from 'virtual:pwa-register'
import { isPerformanceProfilingEnabled } from './utils/performance'

if (isPerformanceProfilingEnabled() && typeof window !== 'undefined') {
  const reportStartup = () => {
    const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    const scriptTransferBytes = performance
      .getEntriesByType('resource')
      .filter((entry) => entry.name.endsWith('.js'))
      .reduce((total, entry) => total + (entry as PerformanceResourceTiming).transferSize, 0);

    console.info('[performance] startup', {
      domContentLoadedMs: navigation?.domContentLoadedEventEnd,
      loadEventMs: navigation?.loadEventEnd,
      scriptTransferBytes,
    });
  };

  if (document.readyState === 'complete') reportStartup();
  else window.addEventListener('load', reportStartup, { once: true });

  if (typeof PerformanceObserver !== 'undefined' && PerformanceObserver.supportedEntryTypes?.includes('longtask')) {
    const observer = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        console.info(`[performance] main-thread long task: ${entry.duration.toFixed(0)} ms`);
      }
    });
    observer.observe({ type: 'longtask', buffered: true });
  }
}

// Register Service Worker for PWA
registerSW({
  onNeedRefresh() {
    // Optional: prompt user to refresh for new version
    console.log('New content available, please refresh.');
  },
  onOfflineReady() {
    console.log('App ready to work offline');
  },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
