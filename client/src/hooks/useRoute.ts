import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { routeApi } from '../api/endpoints';
import { readApiError } from '../api/errors';
import type { AvoidOptions, Route, Waypoint } from '../types';
import { AxiosError } from 'axios';
import { isPerformanceProfilingEnabled } from '../utils/performance';
import { readStoredAvoids, storeAvoids, switchToAlternative } from '../utils/routeAlternatives';

export interface WaypointSlot {
  id: string;
  waypoint: Waypoint | null;
}

export const useRoute = () => {
  // Initialize from local storage or with two empty slots
  const [slots, setSlots] = useState<WaypointSlot[]>(() => {
    const saved = localStorage.getItem('anantyatra_current_draft_route');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length >= 2) return parsed;
      } catch (e) {
        console.error('Failed to parse saved draft route', e);
      }
    }
    return [
      { id: 'slot-1', waypoint: null },
      { id: 'slot-2', waypoint: null },
    ];
  });
  const [currentRoute, setCurrentRoute] = useState<Route | null>(null);
  const [costing, setCosting] = useState<string>('auto');
  const [avoids, setAvoidsState] = useState<AvoidOptions>(readStoredAvoids);
  const setAvoids = useCallback((next: AvoidOptions) => {
    storeAvoids(next);
    setAvoidsState(next);
  }, []);
  const selectAlternative = useCallback((choice: number) => {
    setCurrentRoute((route) => (route ? switchToAlternative(route, choice) : route));
  }, []);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const activeRouteRequest = useRef<AbortController | null>(null);
  const routeRequestId = useRef(0);

  // Derived valid waypoints
  const waypoints = useMemo(() => slots.map((s) => s.waypoint).filter(Boolean) as Waypoint[], [slots]);

  // Persist draft route (debounced to avoid synchronous JSON serialization on rapid updates)
  const latestSlotsRef = useRef(slots);
  useEffect(() => {
    latestSlotsRef.current = slots;
  }, [slots]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      localStorage.setItem('anantyatra_current_draft_route', JSON.stringify(slots));
    }, 350);
    return () => window.clearTimeout(timer);
  }, [slots]);

  useEffect(() => {
    const flushDraft = () => {
      localStorage.setItem('anantyatra_current_draft_route', JSON.stringify(latestSlotsRef.current));
    };
    window.addEventListener('pagehide', flushDraft);
    return () => {
      window.removeEventListener('pagehide', flushDraft);
      flushDraft();
    };
  }, []);

  const addSlot = () => {
    setSlots((prev) => [...prev, { id: `slot-${Date.now()}`, waypoint: null }]);
  };

  const insertSlot = (index: number) => {
    setSlots((prev) => {
      const next = [...prev];
      next.splice(index, 0, { id: `slot-${Date.now()}`, waypoint: null });
      return next;
    });
  };

  const updateSlot = (id: string, waypoint: Waypoint | null) => {
    setSlots((prev) =>
      prev.map((slot) => (slot.id === id ? { ...slot, waypoint } : slot))
    );
  };

  const removeSlot = (id: string) => {
    setSlots((prev) => prev.filter((slot) => slot.id !== id));
  };

  const reorderSlots = (oldIndex: number, newIndex: number) => {
    setSlots((prev) => {
      const result = Array.from(prev);
      const [removed] = result.splice(oldIndex, 1);
      result.splice(newIndex, 0, removed);
      return result;
    });
  };

  // Helper to load a saved route array directly
  const loadSavedWaypoints = (savedWaypoints: Waypoint[]) => {
    const newSlots: WaypointSlot[] = savedWaypoints.map((wp, idx) => ({
      id: `saved-slot-${Date.now()}-${idx}`,
      waypoint: wp,
    }));
    // If it's only 1 waypoint, ensure we have a second empty slot
    while (newSlots.length < 2) {
      newSlots.push({ id: `saved-slot-empty-${Date.now()}-${newSlots.length}`, waypoint: null });
    }
    setSlots(newSlots);
  };

  const calculateRoute = useCallback(async (name: string, wps: Waypoint[], mode: string = costing) => {
    const requestId = ++routeRequestId.current;
    activeRouteRequest.current?.abort();

    if (wps.length < 2) {
      setLoading(false);
      setError(null);
      setCurrentRoute(null); // Clear route if less than 2
      return;
    }

    const controller = new AbortController();
    activeRouteRequest.current = controller;
    setLoading(true);
    setError(null);
    const startedAt = performance.now();
    try {
      const response = await routeApi.calculateRoute({ name, waypoints: wps, costing: mode, options: { ...avoids, alternates: 2 } }, controller.signal);
      if (requestId !== routeRequestId.current) return;
      setCurrentRoute(response.data);
      if (isPerformanceProfilingEnabled()) {
        console.info(`[performance] route preview: ${(performance.now() - startedAt).toFixed(0)} ms`);
      }
    } catch (err: unknown) {
      if (controller.signal.aborted || (err instanceof AxiosError && err.code === 'ERR_CANCELED')) return;
      if (requestId !== routeRequestId.current) return;
      setError(readApiError(err, 'Failed to calculate route'));
    } finally {
      if (requestId === routeRequestId.current) {
        activeRouteRequest.current = null;
        setLoading(false);
      }
    }
  }, [costing, avoids]);

  const [startDate, setStartDate] = useState<string | null>(() => {
    return localStorage.getItem('anantyatra_draft_start_date') || null;
  });
  const [endDate, setEndDate] = useState<string | null>(() => {
    return localStorage.getItem('anantyatra_draft_end_date') || null;
  });
  const [isEndDateManuallySet, setIsEndDateManuallySet] = useState<boolean>(() => {
    return Boolean(localStorage.getItem('anantyatra_draft_end_date'));
  });

  // Total planned nights from waypoints
  const totalPlannedNights = slots.reduce((sum, slot) => {
    const dur = slot.waypoint?.stayDuration;
    if (!dur) return sum;
    if (dur === '1 Night') return sum + 1;
    if (dur === '2 Nights') return sum + 2;
    if (dur === '3 Nights') return sum + 3;
    if (dur === '4+ Nights') return sum + 4;
    if (dur === 'Half Day') return sum + 0.5;
    if (dur === 'Full Day') return sum + 1;
    return sum;
  }, 0);

  // Auto calculate End Date if Start Date is set & End Date isn't manually locked
  useEffect(() => {
    if (startDate && !isEndDateManuallySet) {
      const daysToAdd = Math.max(1, Math.ceil(totalPlannedNights));
      const start = new Date(startDate);
      if (!isNaN(start.getTime())) {
        start.setDate(start.getDate() + daysToAdd);
        const autoEndDate = start.toISOString().split('T')[0];
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setEndDate(autoEndDate);
      }
    }
  }, [startDate, totalPlannedNights, isEndDateManuallySet]);

  // Persist dates in local storage
  useEffect(() => {
    if (startDate) localStorage.setItem('anantyatra_draft_start_date', startDate);
    else localStorage.removeItem('anantyatra_draft_start_date');

    if (endDate) localStorage.setItem('anantyatra_draft_end_date', endDate);
    else localStorage.removeItem('anantyatra_draft_end_date');
  }, [startDate, endDate]);

  const clearDates = () => {
    setStartDate(null);
    setEndDate(null);
    setIsEndDateManuallySet(false);
    localStorage.removeItem('anantyatra_draft_start_date');
    localStorage.removeItem('anantyatra_draft_end_date');
  };

  const handleSetStartDate = (date: string | null) => {
    setStartDate(date);
    if (!date) {
      setEndDate(null);
      setIsEndDateManuallySet(false);
    }
  };

  const handleSetEndDate = (date: string | null) => {
    setEndDate(date);
    setIsEndDateManuallySet(Boolean(date));
  };

  const getNightsFromStayDuration = (dur?: string): number => {
    if (!dur) return 0;
    if (dur === '1 Night') return 1;
    if (dur === '2 Nights') return 2;
    if (dur === '3 Nights') return 3;
    if (dur === '4+ Nights') return 4;
    return 0;
  };

  const recalculateDownstreamDates = (startIndex: number, baseDate: string) => {
    setSlots((prev) => {
      const next = [...prev];
      let currentDate = baseDate;

      for (let i = startIndex; i < next.length; i++) {
        const slot = next[i];
        if (!slot.waypoint) continue;

        if (i === startIndex) {
          next[i] = {
            ...slot,
            waypoint: { ...slot.waypoint, date: currentDate },
          };
        } else {
          const prevSlot = next[i - 1];
          if (prevSlot && prevSlot.waypoint && prevSlot.waypoint.date) {
            const nights = getNightsFromStayDuration(prevSlot.waypoint.stayDuration);
            const d = new Date(prevSlot.waypoint.date);
            if (!isNaN(d.getTime())) {
              d.setDate(d.getDate() + nights);
              currentDate = d.toISOString().split('T')[0];
              next[i] = {
                ...slot,
                waypoint: { ...slot.waypoint, date: currentDate },
              };
            }
          }
        }
      }
      return next;
    });
  };

  const clearDownstreamDates = (startIndex: number) => {
    setSlots((prev) => {
      return prev.map((slot, i) => {
        if (i >= startIndex && slot.waypoint) {
          return {
            ...slot,
            waypoint: { ...slot.waypoint, date: '' },
          };
        }
        return slot;
      });
    });
  };

  const waypointsStr = JSON.stringify(waypoints);
  
  // Auto-calculation effect
  useEffect(() => {
    routeRequestId.current += 1;
    activeRouteRequest.current?.abort();
    const delayDebounce = setTimeout(() => {
      if (waypoints.length >= 2) {
        calculateRoute('My Journey', waypoints, costing);
      } else {
        setCurrentRoute(null);
      }
    }, 800);

    return () => clearTimeout(delayDebounce);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waypointsStr, costing, calculateRoute]);

  // Legacy compat functions for App.tsx before refactor finishes
  const addWaypoint = (waypoint: Waypoint) => {
    // Find first empty slot, or add a new one
    const emptyIndex = slots.findIndex((s) => s.waypoint === null);
    if (emptyIndex >= 0) {
      updateSlot(slots[emptyIndex].id, waypoint);
    } else {
      setSlots((prev) => [...prev, { id: `slot-${Date.now()}`, waypoint }]);
    }
  };

  const removeWaypoint = (index: number) => {
    if (index >= 0 && index < slots.length) {
      removeSlot(slots[index].id);
    }
  };

  return {
    slots,
    waypoints,
    currentRoute,
    costing,
    setCosting,
    avoids,
    setAvoids,
    selectAlternative,
    loading,
    error,
    startDate,
    endDate,
    isEndDateManuallySet,
    totalPlannedNights,
    setStartDate: handleSetStartDate,
    setEndDate: handleSetEndDate,
    clearDates,
    recalculateDownstreamDates,
    clearDownstreamDates,
    addSlot,
    insertSlot,
    updateSlot,
    removeSlot,
    reorderSlots,
    loadSavedWaypoints,
    
    // Legacy mapping to avoid immediately breaking everything
    addWaypoint,
    removeWaypoint,
    calculateRoute,
    setWaypoints: loadSavedWaypoints,
  };
};
