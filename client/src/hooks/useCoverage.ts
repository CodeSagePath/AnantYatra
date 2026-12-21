import { useEffect, useState } from 'react';
import { coverageApi } from '../api/endpoints';
import type { Coverage } from '../types';

const EMPTY_COVERAGE: Coverage = { regions: [], snapshotId: 'unknown', fallback: { enabled: false } };
let cachedRequest: Promise<Coverage> | undefined;

const loadCoverage = (): Promise<Coverage> => {
  cachedRequest ??= coverageApi.getCoverage().then((response) => response.data).catch(() => EMPTY_COVERAGE);
  return cachedRequest;
};

export const useCoverage = (): Coverage => {
  const [coverage, setCoverage] = useState<Coverage>(EMPTY_COVERAGE);
  useEffect(() => {
    let active = true;
    loadCoverage().then((loaded) => {
      if (active) setCoverage(loaded);
    });
    return () => {
      active = false;
    };
  }, []);
  return coverage;
};

