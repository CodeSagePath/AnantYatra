import { apiClient } from './client';
import type { User, Route, SearchResult, Checkin, PlannerRouteAlternative, Waypoint, TripPlanDraft, Coverage, RouteOptions } from '../types';

export const authApi = {
  login: (data: Record<string, unknown>) => apiClient.post<{ token: string; user: User }>('/auth/login', data),
  register: (data: Record<string, unknown>) => apiClient.post<{ token: string; user: User }>('/auth/register', data),
};

export const searchApi = {
  searchPlaces: (query: string, signal?: AbortSignal, view: { bbox?: string; zoom?: number } = {}) =>
    apiClient.get<SearchResult[]>('/search', {
      params: { q: query, ...(view.bbox ? { bbox: view.bbox } : {}), ...(view.zoom ? { zoom: view.zoom } : {}) },
      signal,
    }),
  reverseGeocode: (lat: number, lon: number) => apiClient.get<{ name: string }>(`/search/reverse?lat=${lat}&lon=${lon}`),
  batchStates: (coordinates: { lat: number; lon: number }[]) => apiClient.post<Record<number, string>>('/search/states', { coordinates }),
};

export const routeApi = {
  calculateRoute: (data: Record<string, unknown>, signal?: AbortSignal) =>
    apiClient.post<Route>('/routes/calculate', data, { signal }),
  createAiPlan: (data: { request: Record<string, unknown>; waypoints: Waypoint[] }) =>
    apiClient.post<{ plan: TripPlanDraft; route: PlannerRouteAlternative; places: Record<string, string> }>('/routes/ai-plan', data),
  getSavedRoutes: () => apiClient.get<Route[]>('/routes'),
  createSavedRoute: (data: { name: string; waypoints: unknown[]; costing?: string; options?: RouteOptions }) => apiClient.post<Route>('/routes', data),
  updateSavedRoute: (id: string, data: { name?: string; waypoints: unknown[]; costing?: string; options?: RouteOptions }) => apiClient.put<Route>(`/routes/${id}`, data),
  deleteSavedRoute: (id: string) => apiClient.delete<{ message: string }>(`/routes/${id}`),
  getSharedRoute: (shareToken: string) => apiClient.get<Route>(`/routes/share/${shareToken}`),
};

export const checkinApi = {
  createCheckin: (data: { latitude: number; longitude: number; address?: string }) =>
    apiClient.post<Checkin>('/checkins', data),
  getMyCheckins: () => apiClient.get<Checkin[]>('/checkins/my'),
  getAdminCheckins: () => apiClient.get<Checkin[]>('/checkins/admin'),
  getSharedCheckin: (shareToken: string) => apiClient.get<Checkin>(`/checkins/share/${shareToken}`),
};

export const coverageApi = {
  getCoverage: () => apiClient.get<Coverage>('/coverage'),
};

