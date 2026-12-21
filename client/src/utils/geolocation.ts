export interface LatLon {
  lat: number;
  lon: number;
}

const isPermissionGranted = async (): Promise<boolean> => {
  try {
    const status = await navigator.permissions.query({ name: 'geolocation' });
    return status.state === 'granted';
  } catch {
    return false;
  }
};

/** Never shows a permission prompt: only answers if the user already allowed location for this site. */
export const readPositionIfAllowed = async (): Promise<LatLon | undefined> => {
  if (!('geolocation' in navigator) || !navigator.permissions || !(await isPermissionGranted())) return undefined;
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (position) => resolve({ lat: position.coords.latitude, lon: position.coords.longitude }),
      () => resolve(undefined),
      { enableHighAccuracy: false, timeout: 5000, maximumAge: 10 * 60_000 },
    );
  });
};

