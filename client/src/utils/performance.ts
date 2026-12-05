export const isPerformanceProfilingEnabled = (): boolean => {
  if (import.meta.env.DEV) return true;
  return typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('perf') === '1';
};
