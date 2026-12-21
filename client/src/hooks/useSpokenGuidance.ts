import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { decodePolyline6 } from '../utils/polyline';
import type { RouteManeuver } from '../types';
import { announceDistanceMeters, findManeuverToAnnounce, isOffRoute } from '../utils/guidance';

const OFF_ROUTE_REPEAT_MS = 60_000;

const speak = (text: string, lang: string): void => {
  if (!('speechSynthesis' in window) || !text) return;
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = lang;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(utterance);
};

export const isSpeechSupported = (): boolean => 'speechSynthesis' in window && 'geolocation' in navigator;

/** Speaks the next instruction as the user approaches it. Starts only from a button tap (needed by iOS and by fix-003 consent). */
export const useSpokenGuidance = (legManeuvers: RouteManeuver[][], encodedPolyline: string, costing: string) => {
  const [active, setActive] = useState(false);
  const watchId = useRef<number | null>(null);
  const spoken = useRef(new Set<number>());
  const lastOffRouteAt = useRef(0);
  const maneuvers = useMemo(() => legManeuvers.flat(), [legManeuvers]);
  const points = useMemo(() => (encodedPolyline ? decodePolyline6(encodedPolyline) : []), [encodedPolyline]);
  const lang = navigator.language || 'en-US';

  const stop = useCallback(() => {
    if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current);
    watchId.current = null;
    window.speechSynthesis?.cancel();
    setActive(false);
  }, []);

  const handlePosition = useCallback(
    ({ coords }: GeolocationPosition) => {
      const position = { lat: coords.latitude, lon: coords.longitude };
      const index = findManeuverToAnnounce(maneuvers, points, position, spoken.current, announceDistanceMeters(costing));
      if (index >= 0) {
        spoken.current.add(index);
        speak(maneuvers[index].verbalInstruction, lang);
        return;
      }
      if (isOffRoute(points, position) && Date.now() - lastOffRouteAt.current > OFF_ROUTE_REPEAT_MS) {
        lastOffRouteAt.current = Date.now();
        speak('You seem to be off the planned route.', 'en-US');
      }
    },
    [maneuvers, points, costing, lang],
  );

  const start = useCallback(() => {
    spoken.current = new Set();
    speak('Voice guidance on. Keep your eyes on the road.', 'en-US'); // also unlocks speech on iOS
    watchId.current = navigator.geolocation.watchPosition(handlePosition, stop, {
      enableHighAccuracy: true,
      maximumAge: 2_000,
    });
    setActive(true);
  }, [handlePosition, stop]);

  useEffect(() => stop, [stop]); // stop GPS + voice when the panel closes
  return { active, start, stop };
};

