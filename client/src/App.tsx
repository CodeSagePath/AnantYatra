import { lazy, Suspense, useState, useEffect, useRef, useCallback } from 'react';
import { useAuthStore } from './store/authStore';
import { useRoute } from './hooks/useRoute';
import { useThemeStore } from './store/themeStore';
import { useUnitsStore } from './store/unitsStore';
import { formatDistanceExact } from './utils/units';
import type { Checkin, Route } from './types';
import { checkinApi } from './api/endpoints';
import { reverseGeocodeClient } from './utils/location';

import { LoginForm } from './components/auth/LoginForm';
import { RegisterForm } from './components/auth/RegisterForm';
import { WaypointList } from './components/waypoints/WaypointList';
import { InstallAppBanner } from './components/pwa/InstallAppBanner';
import { Button } from './components/ui/button';
import { SharedTripView } from './components/shared/SharedTripView';
import { LogOut, UserCircle, X, Sun, Moon, Navigation, Shield, Settings, ArrowLeft, Menu, Compass, MapPin, ChevronDown, ChevronUp } from 'lucide-react';

const MapView = lazy(() => import('./components/map/MapView').then((module) => ({ default: module.MapView })));
const RoutePolyline = lazy(() => import('./components/map/RoutePolyline').then((module) => ({ default: module.RoutePolyline })));
const AlternativeRoutes = lazy(() => import('./components/map/AlternativeRoutes').then((module) => ({ default: module.AlternativeRoutes })));
const CarMarker = lazy(() => import('./components/map/CarMarker').then((module) => ({ default: module.CarMarker })));
const CheckinModal = lazy(() => import('./components/checkin/CheckinModal').then((module) => ({ default: module.CheckinModal })));
const AdminDashboardModal = lazy(() => import('./components/admin/AdminDashboardModal').then((module) => ({ default: module.AdminDashboardModal })));
const SettingsModal = lazy(() => import('./components/settings/SettingsModal').then((module) => ({ default: module.SettingsModal })));

function App() {
  const { isAuthenticated, user, logout, autoCheckinEnabled, showAuthModal, setShowAuthModal } = useAuthStore();
  const {
    slots,
    waypoints,
    currentRoute,
    costing,
    setCosting,
    avoids,
    setAvoids,
    selectAlternative,
    loading: routeLoading,
    error,
    startDate,
    endDate,
    isEndDateManuallySet,
    totalPlannedNights,
    setStartDate,
    setEndDate,
    clearDates,
    recalculateDownstreamDates,
    clearDownstreamDates,
    addSlot,
    insertSlot,
    updateSlot,
    removeSlot,
    reorderSlots,
    loadSavedWaypoints,
  } = useRoute();

  const { theme, toggleTheme } = useThemeStore();
  const unit = useUnitsStore((state) => state.unit);

  const [showLogin, setShowLogin] = useState(true);
  const [showCheckinModal, setShowCheckinModal] = useState(false);
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [activeCheckin, setActiveCheckin] = useState<Checkin | null>(null);
  const [userCheckins, setUserCheckins] = useState<Checkin[]>([]);
  const [showCheckinTrail, setShowCheckinTrail] = useState<boolean>(true);
  const [mapReady, setMapReady] = useState(false);

  const [sharedTripToken, setSharedTripToken] = useState<string | null>(
    () => new URLSearchParams(window.location.search).get('trip') || new URLSearchParams(window.location.search).get('share')
  );
  const [sharedRouteData, setSharedRouteData] = useState<Route | null>(null);
  const [isMobileCollapsed, setIsMobileCollapsed] = useState(true);
  const [isMobileFocused, setIsMobileFocused] = useState(false);
  const [isLeftModalOpen, setIsLeftModalOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isAccountMenuOpen, setIsAccountMenuOpen] = useState(false);
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 768px)').matches : true
  );
  const collapsedMenuButtonRef = useRef<HTMLButtonElement>(null);
  const expandedMenuButtonRef = useRef<HTMLButtonElement>(null);
  const accountMenuContainerRef = useRef<HTMLDivElement>(null);
  const [touchStartY, setTouchStartY] = useState<number | null>(null);
  const openLeftModal = useCallback(() => {
    setIsLeftModalOpen(true);
    window.setTimeout(() => expandedMenuButtonRef.current?.focus(), 50);
  }, []);
  const collapseLeftModal = useCallback(() => {
    setIsLeftModalOpen(false);
    setIsAccountMenuOpen(false);
    window.setTimeout(() => collapsedMenuButtonRef.current?.focus(), 50);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => setMapReady(true), 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!showAuthModal) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowAuthModal(false);
        setShowLogin(true);
      }
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [showAuthModal, setShowAuthModal]);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(min-width: 768px)');
    const updateMatch = (event: MediaQueryListEvent) => setIsDesktop(event.matches);
    mediaQuery.addEventListener('change', updateMatch);
    return () => mediaQuery.removeEventListener('change', updateMatch);
  }, []);

  useEffect(() => {
    if (!isAccountMenuOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (!accountMenuContainerRef.current?.contains(event.target as Node)) {
        setIsAccountMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsAccountMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isAccountMenuOpen]);

  useEffect(() => {
    if (!isMobileMenuOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMobileMenuOpen]);

  useEffect(() => {
    if (isAuthenticated) {
      checkinApi.getMyCheckins()
        .then((res) => setUserCheckins(res.data))
        .catch(() => setUserCheckins([]));
    } else {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setUserCheckins([]);
    }
  }, [isAuthenticated]);

  const handleTouchStart = (e: React.TouchEvent) => {
    setTouchStartY(e.touches[0].clientY);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (touchStartY === null) return;
    const currentY = e.touches[0].clientY;
    const diffY = currentY - touchStartY;

    if (diffY > 30 && !isMobileCollapsed) {
      setIsMobileCollapsed(true);
      setTouchStartY(null);
    } else if (diffY < -30 && isMobileCollapsed) {
      setIsMobileCollapsed(false);
      setTouchStartY(null);
    }
  };

  const handleTouchEnd = () => {
    setTouchStartY(null);
  };

  useEffect(() => {
    // Sync theme to document element
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);

  // Global 401 Unauthorized Interceptor listener
  useEffect(() => {
    const handleUnauthorized = () => {
      logout();
      setShowAuthModal(true);
    };
    window.addEventListener('auth:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('auth:unauthorized', handleUnauthorized);
  }, [logout, setShowAuthModal]);

  // Handle shared check-in URL query parameter (?checkin=<shareToken>)
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const checkinToken = urlParams.get('checkin');

    if (checkinToken) {
      checkinApi.getSharedCheckin(checkinToken)
        .then((res) => {
          setActiveCheckin(res.data);
        })
        .catch(() => {
          // Ignore invalid share link
        });
    }
  }, []);

  // Background Location Tracker (On Open + Every 30 Mins + On Foreground Resume)
  useEffect(() => {
    if (!isAuthenticated || !autoCheckinEnabled || !navigator.geolocation) return;

    let isTracking = false;

    const trackLocation = () => {
      if (isTracking) return;
      isTracking = true;

      navigator.geolocation.getCurrentPosition(
        async (position) => {
          isTracking = false;
          const { latitude, longitude } = position.coords;
          try {
            const placeName = await reverseGeocodeClient(latitude, longitude);
            
            const res = await checkinApi.createCheckin({ 
              latitude, 
              longitude, 
              address: placeName || undefined 
            });
            
            setActiveCheckin(prev => prev || res.data);
          } catch {
            // Silently ignore API failures
          }
        },
        (error) => {
          isTracking = false;
          console.warn('Geolocation error:', error.message);
          if (error.code === error.PERMISSION_DENIED) {
            console.warn('User denied location permissions. Background tracking disabled.');
          }
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
      );
    };

    // 1. Trigger immediately on app open / successful login
    trackLocation();

    // 2. Trigger periodically every 30 minutes (30 * 60 * 1000 ms)
    const intervalId = setInterval(trackLocation, 30 * 60 * 1000);

    // 3. Trigger immediately when app comes back to foreground (since mobile OS pauses intervals)
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        trackLocation();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [isAuthenticated, autoCheckinEnabled]);

  return (
    <div className={`h-screen w-screen overflow-hidden relative ${theme} bg-porcelain dark:bg-midnight-1 transition-colors duration-300`}>
      <InstallAppBanner />

      {/* ── Auth Modal overlay ──────────────────────────────── */}
      {showAuthModal && (
        <div
          className="fixed inset-0 z-[4500] flex items-center justify-center overflow-y-auto p-4 bg-black/60 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setShowAuthModal(false);
              setShowLogin(true);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={showLogin ? 'Sign in' : 'Create account'}
            className="relative w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-3xl shadow-2xl"
          >
            <button
              type="button"
              onClick={() => {
                setShowAuthModal(false);
                setShowLogin(true);
              }}
              aria-label="Close sign in dialog"
              className="absolute top-4 right-4 z-10 w-8 h-8 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200/80 dark:border-white/10 rounded-full flex items-center justify-center text-slate-500 hover:text-slate-700 dark:text-white/70 dark:hover:text-white transition-all"
            >
              <X className="w-4 h-4" />
            </button>
            {showLogin ? (
              <LoginForm
                onSuccess={() => {
                  setShowAuthModal(false);
                  setShowLogin(true);
                }}
                onToggleForm={() => setShowLogin(false)}
              />
            ) : (
              <RegisterForm
                onSuccess={() => {
                  setShowAuthModal(false);
                  setShowLogin(true);
                }}
                onToggleForm={() => setShowLogin(true)}
              />
            )}
          </div>
        </div>
      )}

      {/* ── Checkin & Admin Modals ───────────────────────────── */}
      <Suspense fallback={null}>
        {showCheckinModal && <CheckinModal isOpen onClose={() => setShowCheckinModal(false)} />}
        {showAdminModal && <AdminDashboardModal
          isOpen
          onClose={() => setShowAdminModal(false)}
          onSelectCheckinOnMap={(checkin) => setActiveCheckin(checkin)}
        />}
        {showSettingsModal && <SettingsModal isOpen onClose={() => setShowSettingsModal(false)} />}
      </Suspense>

      {/* ── Full-screen Map (Base Layer) ────────────────────── */}
      <div className="absolute inset-0 z-0">
        {mapReady ? <Suspense fallback={<div className="h-full w-full bg-slate-100 dark:bg-midnight-1" aria-label="Loading map" />}><MapView
          waypoints={sharedRouteData ? sharedRouteData.waypoints : waypoints}
          checkins={showCheckinTrail ? userCheckins : []}
          startDate={sharedRouteData ? (sharedRouteData.startDate || null) : startDate}
          centerLocation={activeCheckin ? [activeCheckin.latitude, activeCheckin.longitude] : null}
          isCollapsed={isMobileCollapsed}
          leftInsetPx={isDesktop ? (sharedTripToken ? 440 : isLeftModalOpen ? 420 : 0) : 0}
        >
          {!sharedRouteData && currentRoute?.alternatives && (
            <AlternativeRoutes alternatives={currentRoute.alternatives} onSelect={selectAlternative} />
          )}
          {sharedRouteData ? (
            <RoutePolyline encodedPolyline={sharedRouteData.polyline} leftInsetPx={isDesktop ? 440 : 0} />
          ) : (
            currentRoute && <RoutePolyline encodedPolyline={currentRoute.polyline} leftInsetPx={isDesktop && isLeftModalOpen ? 420 : 0} />
          )}
          {activeCheckin && (
            <CarMarker checkin={activeCheckin} />
          )}
        </MapView></Suspense> : <div className="h-full w-full bg-slate-100 dark:bg-midnight-1" aria-label="Loading map" />}

        {/* Floating Check-in Trail Toggle Button */}
        {isAuthenticated && userCheckins.length > 0 && (
          <div className="absolute top-[74px] right-14 md:top-4 md:right-14 z-[1000]">
            <button
              onClick={() => setShowCheckinTrail(!showCheckinTrail)}
              title={showCheckinTrail ? 'Hide Check-in Trail' : 'Show Check-in Trail'}
              className={`h-9 px-3 rounded-full flex items-center gap-1.5 text-xs font-bold shadow-lg backdrop-blur-md transition-all border ${
                showCheckinTrail
                  ? 'bg-emerald-600 text-white border-emerald-500 hover:bg-emerald-700'
                  : 'bg-white/90 dark:bg-slate-800/90 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-800'
              }`}
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>{showCheckinTrail ? 'Trail On' : 'Trail Off'}</span>
            </button>
          </div>
        )}

        {/* Mobile Floating Google Maps Top Search & Menu Bar */}
        {!sharedTripToken && !isMobileFocused && (
          <div className="md:hidden fixed top-3 left-3 right-3 z-[1000] h-12 rounded-full bg-white/95 dark:bg-[#1e2532]/95 shadow-[0_4px_20px_rgba(0,0,0,0.16)] dark:shadow-[0_4px_20px_rgba(0,0,0,0.45)] border border-slate-200/80 dark:border-white/10 backdrop-blur-md flex items-center px-1.5 gap-1 pointer-events-auto">
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={isMobileMenuOpen}
              aria-controls="mobile-navigation-drawer"
              className="w-9 h-9 rounded-full flex items-center justify-center text-evergreen dark:text-porcelain hover:bg-slate-100 dark:hover:bg-white/10 active:scale-95 transition-all shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => setIsMobileCollapsed((collapsed) => !collapsed)}
              className="flex-1 min-w-0 h-9 px-2 flex items-center gap-2 text-left rounded-full hover:bg-slate-100/70 dark:hover:bg-white/5 transition-colors"
            >
              <Compass className="w-4 h-4 text-evergreen dark:text-grapefruit shrink-0" />
              <span className="text-[13px] font-semibold text-slate-700 dark:text-slate-100 truncate">
                {currentRoute
                  ? `${currentRoute.duration >= 60 ? `${Math.floor(currentRoute.duration / 60)}h ${Math.round(currentRoute.duration % 60)}m` : `${Math.round(currentRoute.duration)} min`} · ${formatDistanceExact(currentRoute.distance, unit)}`
                  : waypoints.length > 0
                  ? `${waypoints.length} ${waypoints.length === 1 ? 'stop' : 'stops'} planned`
                  : 'Plan a trip · AnantYatra'}
              </span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              className="w-9 h-9 rounded-full flex items-center justify-center text-evergreen dark:text-porcelain hover:bg-slate-100 dark:hover:bg-white/10 active:scale-95 transition-all shrink-0"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(true)}
              aria-label="Account and settings"
              className="relative w-9 h-9 rounded-full flex items-center justify-center text-evergreen dark:text-porcelain hover:bg-slate-100 dark:hover:bg-white/10 active:scale-95 transition-all shrink-0"
            >
              <UserCircle className="w-5 h-5" />
              {isAuthenticated && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-[#1e2532]" />
              )}
            </button>
          </div>
        )}
        {/* Desktop Floating Hamburger + Route Summary Pill (Opens left-side modal when collapsed) */}
        {!sharedTripToken && !isLeftModalOpen && (
          <div className="hidden md:flex fixed top-4 left-4 z-[1000] items-center rounded-2xl bg-white/95 dark:bg-[#1e2532]/95 shadow-[0_6px_24px_rgba(0,0,0,0.16)] dark:shadow-[0_6px_24px_rgba(0,0,0,0.4)] border border-slate-200/80 dark:border-white/10 backdrop-blur-md overflow-hidden">
            <button
              ref={collapsedMenuButtonRef}
              type="button"
              onClick={openLeftModal}
              aria-label="Open route planner"
              aria-expanded={false}
              aria-controls="left-planner-modal"
              title="Open Route Planner"
              className="w-11 h-11 flex items-center justify-center text-evergreen dark:text-porcelain hover:bg-slate-100/80 dark:hover:bg-white/10 active:scale-95 transition-all cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={openLeftModal}
              className="h-11 pr-4 pl-2 flex items-center gap-2 border-l border-slate-200/70 dark:border-white/10 text-left hover:bg-slate-100/60 dark:hover:bg-white/5 transition-colors cursor-pointer max-w-[300px]"
            >
              <Compass className="w-4 h-4 text-evergreen dark:text-grapefruit shrink-0" />
              <span className="text-xs font-bold text-slate-800 dark:text-porcelain truncate">
                {currentRoute
                  ? `${currentRoute.duration >= 60 ? `${Math.floor(currentRoute.duration / 60)}h ${Math.round(currentRoute.duration % 60)}m` : `${Math.round(currentRoute.duration)} min`} · ${formatDistanceExact(currentRoute.distance, unit)}`
                  : waypoints.length > 0
                  ? `${waypoints.length} ${waypoints.length === 1 ? 'stop' : 'stops'} planned`
                  : 'Plan a trip · AnantYatra'}
              </span>
            </button>
          </div>
        )}
      </div>

      {/* ── Left-Side Route Planner Modal (Desktop Drawer / Mobile Bottom Sheet) ── */}
      {!sharedTripToken && (
        <div
          id="left-planner-modal"
          role={isDesktop ? 'dialog' : undefined}
          aria-modal={isDesktop ? false : undefined}
          aria-label={isDesktop ? 'Route planner panel' : undefined}
          aria-hidden={isDesktop ? !isLeftModalOpen : undefined}
          inert={isDesktop && !isLeftModalOpen ? true : undefined}
          className={`fixed z-[1000] bottom-0 left-0 w-full md:w-[420px] md:max-w-[92vw] md:top-0 md:bottom-0 md:left-0 md:h-full md:max-h-screen md:min-h-0 md:pb-0 flex flex-col md:rounded-none rounded-t-[24px] shadow-[0_-8px_32px_rgba(0,0,0,0.18)] md:shadow-[8px_0_32px_rgba(0,0,0,0.22)] dark:md:shadow-[8px_0_36px_rgba(0,0,0,0.45)] bg-white dark:bg-[#1e2532] border-t md:border-t-0 md:border-r border-slate-200/80 dark:border-white/10 transition-all duration-300 ease-out pointer-events-auto overflow-hidden ${
            isLeftModalOpen ? 'md:translate-x-0' : 'md:-translate-x-full md:pointer-events-none'
          } ${
            isMobileFocused
              ? 'max-md:inset-0 max-md:h-[100dvh] max-md:max-h-[100dvh] max-md:rounded-none max-md:z-[3000]'
              : isMobileCollapsed
              ? 'max-md:h-auto max-md:max-h-[96px] max-md:pb-[max(0.5rem,env(safe-area-inset-bottom))]'
              : 'max-md:h-[74dvh] max-md:max-h-[82dvh]'
          }`}
        >

        {/* Mobile Bottom Sheet Handle & Controls */}
        {!isMobileFocused && (
          <div
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            onClick={(e) => {
              e.stopPropagation();
              if (isMobileCollapsed) {
                setIsMobileCollapsed(false);
              }
            }}
            className={`md:hidden flex flex-col items-center pt-2.5 pb-2 shrink-0 select-none border-b border-slate-100 dark:border-slate-800/60 transition-colors ${
              isMobileCollapsed ? 'cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40' : ''
            }`}
          >
            <div
              onClick={(e) => {
                e.stopPropagation();
                setIsMobileCollapsed((collapsed) => !collapsed);
              }}
              className="w-10 h-1 bg-slate-300 dark:bg-slate-600 rounded-full mb-2 cursor-pointer"
            />

            {isMobileCollapsed ? (
              <div className="flex items-center justify-between w-full px-4">
                <div className="flex items-center gap-2 min-w-0">
                  <Compass className="w-4 h-4 text-evergreen dark:text-grapefruit shrink-0" />
                  <span className="text-[13px] font-bold text-slate-800 dark:text-slate-100 truncate">
                    {currentRoute
                      ? `${currentRoute.duration >= 60 ? `${Math.floor(currentRoute.duration / 60)}h ${Math.round(currentRoute.duration % 60)}m` : `${Math.round(currentRoute.duration)} min`} · ${formatDistanceExact(currentRoute.distance, unit)}`
                      : waypoints.length > 0
                      ? `${waypoints.length} ${waypoints.length === 1 ? 'stop' : 'stops'} planned`
                      : 'Route Planner'}
                  </span>
                </div>
                <span className="text-[11px] font-bold text-evergreen dark:text-grapefruit bg-evergreen/10 dark:bg-grapefruit/10 px-3 py-1 rounded-full flex items-center gap-1 shrink-0">
                  <ChevronUp className="w-3.5 h-3.5" />
                  Open
                </span>
              </div>
            ) : (
              <div className="flex items-center justify-between w-full px-4">
                <div className="flex items-center gap-2 min-w-0">
                  <Compass className="w-4 h-4 text-evergreen dark:text-grapefruit shrink-0" />
                  <span className="text-[14px] font-extrabold text-slate-800 dark:text-porcelain truncate">
                    Route Planner
                  </span>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsMobileCollapsed(true);
                  }}
                  aria-label="Close route planner"
                  className="h-8 px-3 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-colors shrink-0"
                >
                  <ChevronDown className="w-3.5 h-3.5 text-evergreen dark:text-grapefruit" />
                  <span>Map</span>
                  <X className="w-3.5 h-3.5 text-slate-400" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* Inner container — single scroll region inside WaypointList */}
        <div className={`${isMobileCollapsed ? 'hidden md:flex' : 'flex'} flex-col flex-1 min-h-0 px-3.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2.5 md:px-4 md:pb-5 md:pt-4 gap-2 overflow-hidden`}>

        {/* Mobile Full Screen Top Bar (Google Maps style when focused) */}
        {isMobileFocused && (
          <div className="md:hidden flex items-center justify-between pt-2 pb-2.5 border-b border-slate-200 dark:border-slate-800 shrink-0 mb-1">
            <button
              onClick={() => {
                setIsMobileFocused(false);
                setIsMobileCollapsed(true);
                if (document.activeElement instanceof HTMLElement) {
                  document.activeElement.blur();
                }
              }}
              className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-porcelain bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 px-3.5 py-1.5 rounded-full transition-colors"
            >
              <ArrowLeft className="w-4 h-4 text-evergreen dark:text-grapefruit" />
              <span>Done / View Map</span>
            </button>
            <span className="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">Search Places</span>
          </div>
        )}

        {/* Desktop App Header (Mobile uses top Google Maps bar + left drawer) */}
        {!isMobileFocused && (
        <div className="hidden md:flex items-center justify-between shrink-0 mb-2">
          <div className="flex items-center gap-2.5 shrink-0">
            {/* Desktop Hamburger Collapse Button */}
            <Button
              ref={expandedMenuButtonRef}
              variant="ghost"
              size="icon"
              onClick={collapseLeftModal}
              aria-label="Collapse route planner"
              aria-expanded={isLeftModalOpen}
              aria-controls="left-planner-modal"
              title="Collapse Route Planner"
              className="hidden md:inline-flex text-evergreen dark:text-porcelain hover:bg-slate-100 dark:hover:bg-white/10 h-11 w-11 rounded-2xl transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-evergreen dark:focus-visible:ring-grapefruit"
            >
              <Menu className="w-5 h-5" />
            </Button>

            <Compass className="w-5 h-5 md:w-6 md:h-6 text-evergreen dark:text-grapefruit shrink-0" />
            <div className="flex flex-col justify-center">
              <h1 className="text-evergreen dark:text-porcelain font-extrabold tracking-tight text-sm md:text-[16px] transition-colors leading-none">AnantYatra</h1>
              <p className="text-[9px] md:text-[10px] text-evergreen/70 dark:text-porcelain/60 transition-colors font-medium mt-0.5">Infinite Journeys</p>
            </div>
          </div>

          <div className="flex items-center gap-1 md:gap-1.5 shrink-0">

            <Button
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              className="text-evergreen dark:text-porcelain hover:bg-slate-100 dark:hover:bg-white/10 h-10 w-10 md:h-9 md:w-9 rounded-full transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-evergreen dark:focus-visible:ring-grapefruit"
            >
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5 md:w-4 md:h-4" /> : <Moon className="w-3.5 h-3.5 md:w-4 md:h-4" />}
            </Button>
            
            {/* Account & Navigation Menu */}
            <div ref={accountMenuContainerRef} className="relative">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setIsAccountMenuOpen((open) => !open)}
                aria-label={isAccountMenuOpen ? 'Close account menu' : 'Open account menu'}
                aria-expanded={isAccountMenuOpen}
                aria-haspopup="menu"
                className="relative text-evergreen dark:text-porcelain hover:bg-slate-100 dark:hover:bg-white/10 h-10 w-10 md:h-9 md:w-9 rounded-full transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-evergreen dark:focus-visible:ring-grapefruit"
              >
                <UserCircle className="w-4 h-4 md:w-5 md:h-5" />
                {isAuthenticated && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-[#1e2532]" />
                )}
              </Button>

              {isAccountMenuOpen && (
                <div
                  role="menu"
                  aria-label="Account and tools"
                  className="absolute right-0 top-full mt-2 w-64 rounded-2xl bg-white dark:bg-[#1e2532] shadow-[0_12px_36px_rgba(0,0,0,0.22)] dark:shadow-[0_12px_36px_rgba(0,0,0,0.5)] border border-slate-200/80 dark:border-slate-700/70 p-2 z-[2100]"
                >
                  {isAuthenticated ? (
                    <>
                      <div className="bg-slate-50 dark:bg-slate-800/60 p-3 rounded-xl mb-1.5 border border-slate-100 dark:border-slate-700/50 flex items-center gap-2.5">
                        <UserCircle className="w-7 h-7 text-evergreen dark:text-grapefruit shrink-0" />
                        <div className="flex flex-col min-w-0">
                          <span className="text-[13px] font-bold text-slate-800 dark:text-slate-100 truncate">
                            {user?.name || user?.email?.split('@')[0] || 'User'}
                          </span>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{user?.email}</span>
                        </div>
                      </div>

                      <button
                        role="menuitem"
                        onClick={() => { setIsAccountMenuOpen(false); setShowCheckinModal(true); }}
                        className="w-full flex items-center gap-2.5 px-3 py-2.5 text-[13px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/80 rounded-xl transition-colors"
                      >
                        <Navigation className="w-4 h-4 text-evergreen dark:text-grapefruit" />
                        Check In
                      </button>

                      {user?.role === 'ADMIN' && (
                        <button
                          role="menuitem"
                          onClick={() => { setIsAccountMenuOpen(false); setShowAdminModal(true); }}
                          className="w-full flex items-center gap-2.5 px-3 py-2.5 text-[13px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/80 rounded-xl transition-colors"
                        >
                          <Shield className="w-4 h-4 text-evergreen dark:text-grapefruit" />
                          Admin Dashboard
                        </button>
                      )}

                      <button
                        role="menuitem"
                        onClick={() => { setIsAccountMenuOpen(false); setShowSettingsModal(true); }}
                        className="w-full flex items-center gap-2.5 px-3 py-2.5 text-[13px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/80 rounded-xl transition-colors"
                      >
                        <Settings className="w-4 h-4 text-evergreen dark:text-grapefruit" />
                        Settings
                      </button>

                      <hr className="border-slate-100 dark:border-slate-800 my-1.5" />

                      <button
                        role="menuitem"
                        onClick={() => { setIsAccountMenuOpen(false); logout(); }}
                        className="w-full flex items-center gap-2.5 px-3 py-2.5 text-[13px] font-semibold text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-xl transition-colors"
                      >
                        <LogOut className="w-4 h-4" />
                        Logout
                      </button>
                    </>
                  ) : (
                    <div className="p-2 text-center">
                      <p className="text-[12px] text-slate-500 dark:text-slate-400 mb-3">Sign in to save trips and access settings.</p>
                      <Button
                        onClick={() => { setIsAccountMenuOpen(false); setShowAuthModal(true); }}
                        className="w-full bg-evergreen hover:bg-evergreen/90 dark:bg-grapefruit dark:hover:bg-grapefruit/90 text-white rounded-xl h-10 text-xs font-bold shadow-md"
                      >
                        Sign In / Create Account
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
        )}

        {/* Waypoint Manager */}
        <div className="flex-1 overflow-hidden flex flex-col min-h-0 relative">
          <WaypointList
            slots={slots}
            addSlot={addSlot}
            insertSlot={insertSlot}
            updateSlot={updateSlot}
            removeSlot={removeSlot}
            reorderSlots={reorderSlots}
            loading={routeLoading}
            currentRoute={currentRoute}
            checkins={userCheckins}
            error={error}
            costing={costing}
            setCosting={setCosting}
            avoids={avoids}
            setAvoids={setAvoids}
            onSelectAlternative={selectAlternative}
            startDate={startDate}
            endDate={endDate}
            isEndDateManuallySet={isEndDateManuallySet}
            totalPlannedNights={totalPlannedNights}
            setStartDate={setStartDate}
            setEndDate={setEndDate}
            clearDates={clearDates}
            recalculateDownstreamDates={recalculateDownstreamDates}
            clearDownstreamDates={clearDownstreamDates}
            isMobileFocused={isMobileFocused}
            onOpenAuthModal={() => setShowAuthModal(true)}
            onInputFocus={() => {
              if (window.innerWidth < 768) {
                setIsMobileFocused(true);
              }
            }}
            onLoadRoute={(saved: Route) => {
              if (saved.waypoints) {
                loadSavedWaypoints(saved.waypoints);
                if (saved.costing) {
                  setCosting(saved.costing);
                }
                if (saved.options) setAvoids({ avoidTolls: saved.options.avoidTolls, avoidHighways: saved.options.avoidHighways, avoidFerries: saved.options.avoidFerries });
                if (saved.startDate) setStartDate(saved.startDate);
                if (saved.endDate) setEndDate(saved.endDate);
              }
            }}
          />
        </div>
        </div>{/* close inner scroll container */}
      </div>
      )}{/* close bottom sheet & conditional planner */}

      {/* Shared Trip View Side Panel Drawer */}
      {sharedTripToken && (
        <SharedTripView
          shareToken={sharedTripToken}
          currentUserId={user?.id}
          activeWaypointsCount={waypoints.length}
          onRouteLoaded={(route) => setSharedRouteData(route)}
          onLoadRouteToPlanner={(saved: Route) => {
            if (saved.waypoints) {
              loadSavedWaypoints(saved.waypoints);
              if (saved.costing) setCosting(saved.costing);
              if (saved.options) setAvoids({ avoidTolls: saved.options.avoidTolls, avoidHighways: saved.options.avoidHighways, avoidFerries: saved.options.avoidFerries });
              if (saved.startDate) setStartDate(saved.startDate);
              if (saved.endDate) setEndDate(saved.endDate);
              setIsLeftModalOpen(true);
            }
          }}
          onClose={() => {
            setSharedTripToken(null);
            setSharedRouteData(null);
            // Clean URL query param without full page refresh
            const newUrl = window.location.pathname;
            window.history.replaceState({}, '', newUrl);
          }}
        />
      )}

      {/* ── Mobile Left-Side Navigation Modal Drawer (Google Maps style) ── */}
      <div
        aria-hidden={!isMobileMenuOpen}
        className={`md:hidden fixed inset-0 bg-slate-900/55 backdrop-blur-sm z-[4000] transition-opacity duration-300 ${isMobileMenuOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
        onClick={() => setIsMobileMenuOpen(false)}
      />
      <div
        id="mobile-navigation-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Mobile navigation menu"
        aria-hidden={!isMobileMenuOpen}
        inert={!isMobileMenuOpen || isDesktop ? true : undefined}
        className={`md:hidden fixed top-0 bottom-0 left-0 w-[280px] max-w-[82vw] bg-white dark:bg-[#1e2532] shadow-[0_0_40px_rgba(0,0,0,0.3)] z-[4001] transition-transform duration-300 ease-out flex flex-col ${
          isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between px-4 py-4 border-b border-slate-100 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5">
            <Compass className="w-5 h-5 text-evergreen dark:text-grapefruit shrink-0" />
            <div className="flex flex-col">
              <span className="font-extrabold text-evergreen dark:text-porcelain text-[15px] leading-none">AnantYatra</span>
              <span className="text-[10px] text-slate-400 mt-0.5">Infinite Journeys</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen(false)}
            aria-label="Close navigation menu"
            className="w-8 h-8 flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 bg-slate-100 dark:bg-slate-800 rounded-full transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3.5 space-y-1.5">
          {isAuthenticated ? (
            <>
              <div className="bg-slate-50 dark:bg-slate-800/50 p-3.5 rounded-2xl mb-3 border border-slate-100 dark:border-slate-700/50 flex items-center gap-3">
                <UserCircle className="w-8 h-8 text-evergreen dark:text-grapefruit shrink-0" />
                <div className="flex flex-col min-w-0">
                  <span className="text-[14px] font-bold text-slate-800 dark:text-slate-100 truncate">
                    {user?.name || user?.email?.split('@')[0] || 'User'}
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{user?.email}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => { setIsMobileMenuOpen(false); setShowCheckinModal(true); }}
                className="w-full flex items-center gap-3 px-3.5 py-3 text-[14px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/80 rounded-xl transition-colors"
              >
                <Navigation className="w-4 h-4 text-evergreen dark:text-grapefruit" />
                Check In
              </button>

              {user?.role === 'ADMIN' && (
                <button
                  type="button"
                  onClick={() => { setIsMobileMenuOpen(false); setShowAdminModal(true); }}
                  className="w-full flex items-center gap-3 px-3.5 py-3 text-[14px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/80 rounded-xl transition-colors"
                >
                  <Shield className="w-4 h-4 text-evergreen dark:text-grapefruit" />
                  Admin Dashboard
                </button>
              )}

              <button
                type="button"
                onClick={() => { setIsMobileMenuOpen(false); setShowSettingsModal(true); }}
                className="w-full flex items-center gap-3 px-3.5 py-3 text-[14px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/80 rounded-xl transition-colors"
              >
                <Settings className="w-4 h-4 text-evergreen dark:text-grapefruit" />
                Settings
              </button>

              <hr className="border-slate-100 dark:border-slate-800 my-2.5" />

              <button
                type="button"
                onClick={() => { setIsMobileMenuOpen(false); logout(); }}
                className="w-full flex items-center gap-3 px-3.5 py-3 text-[14px] font-semibold text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-xl transition-colors"
              >
                <LogOut className="w-4 h-4" />
                Logout
              </button>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center pt-6 pb-4 px-2 text-center">
              <UserCircle className="w-12 h-12 text-slate-300 dark:text-slate-600 mb-3" />
              <p className="text-[13px] text-slate-500 dark:text-slate-400 mb-5">Sign in to save trips and access settings.</p>
              <Button
                onClick={() => { setIsMobileMenuOpen(false); setShowAuthModal(true); }}
                className="w-full bg-evergreen hover:bg-evergreen/90 dark:bg-grapefruit dark:hover:bg-grapefruit/90 text-white rounded-xl h-11 font-bold shadow-md"
              >
                Sign In / Create Account
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default App;
