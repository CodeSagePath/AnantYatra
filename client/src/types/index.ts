export interface User {
  id: string;
  email: string;
  name?: string;
  role?: string;
}

export interface Waypoint {
  lat: number;
  lon: number;
  name?: string;
  date?: string;
  stayDuration?: string;
  isRestDay?: boolean;
  notes?: string;
}

export interface RouteOptions {
  avoidTolls: boolean;
  avoidHighways: boolean;
  avoidFerries: boolean;
  alternates: number;
  chosenAlternative: number;
}

export type AvoidOptions = Pick<RouteOptions, 'avoidTolls' | 'avoidHighways' | 'avoidFerries'>;

export interface EtaEstimate {
  minutes: number;
  minMinutes: number;
  maxMinutes: number;
  factor: number;
  legMinutes: number[];
}

export interface RouteAlternative {
  polyline: string;
  distance: number;
  duration: number;
  legDistances: number[];
  legDurations: number[];
  eta?: EtaEstimate;
  choice: number;
}

export interface RouteManeuver {
  instruction: string;
  verbalInstruction: string;
  distanceKm: number;
  timeSeconds: number;
  type: number;
  beginShapeIndex: number;
  streetNames?: string[];
}

export interface Route {
  id: string;
  name: string;
  waypoints: Waypoint[];
  polyline: string;
  distance: number;
  duration: number;
  legDistances?: number[];
  legDurations?: number[];
  eta?: EtaEstimate;
  legManeuvers?: RouteManeuver[][];
  alternatives?: RouteAlternative[];
  options?: RouteOptions;
  costing?: string;
  mode?: 'car' | 'motorcycle' | 'bicycle';
  engine?: { name: string; version: string };
  snapshotId?: string;
  attribution?: { text: string; url: string };
  plannerRoute?: PlannerRouteAlternative;
  startDate?: string;
  endDate?: string;
  shareToken?: string;
  shareEnabled?: boolean;
  shareExpiresAt?: string | null;
  userId?: string;
  user?: {
    id?: string;
    email?: string;
    name?: string;
    role?: string;
  };
  createdAt: string;
}

export interface PlannerRouteAlternative {
  schemaVersion: '1.0';
  routeId: string;
  mode: 'car' | 'motorcycle' | 'bicycle';
  engine: { name: string; version: string };
  snapshotId: string;
  distanceMeters: number;
  durationSeconds: number;
  geometry: string;
  legs: Array<{
    from: string;
    to: string;
    distanceMeters: number;
    durationSeconds: number;
  }>;
  createdAt: string;
  extensions: { attributionText: string; sourceUri: string };
}

export interface TripPlanStop {
  poiId: string;
  arrival: string;
  departure: string;
  reason: string;
  evidenceIds: string[];
}

export interface TripPlanDay {
  dayNumber: number;
  date?: string;
  legs: Array<{
    from: string;
    to: string;
    distanceMeters: number;
    durationSeconds: number;
  }>;
  stops: TripPlanStop[];
  notes?: string[];
}

export interface TripPlanDraft {
  requestId: string;
  revision: number;
  status: 'draft' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled';
  routeId: string;
  days: TripPlanDay[];
  uncertainties: string[];
}

export interface SearchResult {
  name: string;
  display_name: string;
  lat: number;
  lon: number;
  country?: string;
  countryCode?: string;
  type?: string;
}

export interface Checkin {
  id: string;
  userId?: string;
  latitude: number;
  longitude: number;
  address?: string;
  shareToken: string;
  shareEnabled?: boolean;
  shareExpiresAt?: string | null;
  createdAt: string;
  user?: {
    id?: string;
    email?: string;
    name?: string;
    role?: string;
  };
}

export interface CoverageRegion {
  code: string;
  name: string;
  bbox: [number, number, number, number];
}

export interface Coverage {
  regions: CoverageRegion[];
  snapshotId: string;
  fallback: { enabled: boolean };
}

