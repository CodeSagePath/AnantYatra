import { lazy, Suspense, useState, useEffect, useRef, useCallback } from 'react';
import { useAuthStore } from './store/authStore';
import { useRoute } from './hooks/useRoute';
import { useThemeStore } from './store/themeStore';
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
const CarMarker = lazy(() => import('./components/map/CarMarker').then((module) => ({ default: module.CarMarker })));
const CheckinModal = lazy(() => import('./components/checkin/CheckinModal').then((module) => ({ default: module.CheckinModal })));
const AdminDashboardModal = lazy(() => import('./components/admin/AdminDashboardModal').then((module) => ({ default: module.AdminDashboardModal })));
const SettingsModal = lazy(() => import('./components/settings/SettingsModal').then((module) => ({ default: module.SettingsModal })));

function App() {
  const { isAuthenticated, user, logout, autoCheckinEnabled } = useAuthStore();
  const {
    slots,
    waypoints,
    currentRoute,
    costing,
    setCosting,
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

  const [showAuthModal, setShowAuthModal] = useState(false);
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
  const [isMobileCollapsed, setIsMobileCollapsed] = useState(false);
  const [isMobileFocused, setIsMobileFocused] = useState(false);
  const [isLeftModalOpen, setIsLeftModalOpen] = useState(false);
  const [isAccountMenuOpen, setIsAccountMenuOpen] = useState(false);
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 768px)').matches : true
  );
  const collapsedMenuButtonRef = useRef<HTMLButtonElement>(null);
  const expandedMenuButtonRef = useRef<HTMLButtonElement>(null);
  const accountMenuContainerRef = useRef<HTMLDivElement>(null);
  const [touchStartY, setTouchStartY] = useState<number | null>(null);
  const [plannerHeight, setPlannerHeight] = useState(62);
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
      if (event.key === 'Escape') setShowAuthModal(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [showAuthModal]);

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
    } else if (diffY < -30 && !isMobileCollapsed) {
      setPlannerHeight((height) => Math.min(88, height + 12));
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
  }, [logout]);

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
        <div className="fixed inset-0 z-[2000] flex items-center justify-center overflow-y-auto p-4 bg-black/60 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowAuthModal(false); }}>
          <div role="dialog" aria-modal="true" aria-label={showLogin ? 'Sign in' : 'Create account'} className="relative max-h-full max-w-full overflow-y-auto">
            <button
              onClick={() => setShowAuthModal(false)}
              aria-label="Close sign in dialog"
              className="absolute -top-3 -right-3 z-10 w-8 h-8 bg-slate-800 hover:bg-slate-700 border border-white/10 rounded-full flex items-center justify-center text-white/70 hover:text-white transition-all"
            >
              <X className="w-4 h-4" />
            </button>
            {showLogin ? (
              <LoginForm
                onSuccess={() => setShowAuthModal(false)}
                onToggleForm={() => setShowLogin(false)}
              />
            ) : (
              <RegisterForm
                onSuccess={() => setShowAuthModal(false)}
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
          <div className="absolute top-4 right-14 z-[1000]">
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

        {/* Floating Mobile Open Planner Button (Shown when drawer is collapsed) */}
        {isMobileCollapsed && !sharedTripToken && (
          <div className="md:hidden fixed bottom-6 left-1/2 -translate-x-1/2 z-[2500] pointer-events-auto">
            <button
              onClick={(e) => {
                e.stopPropagation();
                setIsMobileCollapsed(false);
              }}
              className="flex items-center gap-2 px-5 py-3 rounded-full bg-evergreen dark:bg-grapefruit text-white text-xs font-extrabold shadow-2xl border border-white/20 hover:scale-105 active:scale-95 transition-all"
            >
              <Compass className="w-4 h-4" />
              <span>Open Route Planner</span>
              <ChevronUp className="w-4 h-4" />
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
                  ? `${currentRoute.duration >= 60 ? `${Math.floor(currentRoute.duration / 60)}h ${Math.round(currentRoute.duration % 60)}m` : `${Math.round(currentRoute.duration)} min`} · ${currentRoute.distance.toFixed(1)} km`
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
          style={{ '--planner-height': `${plannerHeight}dvh` } as React.CSSProperties}
          className={`fixed z-[1000] bottom-0 left-0 w-full h-[var(--planner-height)] md:w-[420px] md:max-w-[92vw] md:top-0 md:bottom-0 md:left-0 md:h-full md:max-h-screen md:min-h-0 md:pb-0 flex flex-col md:rounded-none rounded-t-[24px] shadow-[0_-8px_32px_rgba(0,0,0,0.18)] md:shadow-[8px_0_32px_rgba(0,0,0,0.22)] dark:md:shadow-[8px_0_36px_rgba(0,0,0,0.45)] bg-white dark:bg-[#1e2532] border-t md:border-t-0 md:border-r border-slate-200/80 dark:border-white/10 transition-all duration-300 ease-out pointer-events-auto overflow-hidden ${
            isLeftModalOpen ? 'md:translate-x-0' : 'md:-translate-x-full md:pointer-events-none'
          } ${
            isMobileFocused
              ? 'max-md:inset-0 max-md:h-full max-md:max-h-full max-md:rounded-none max-md:z-[3000]'
              : isMobileCollapsed
              ? 'h-[auto] min-h-[64px] pb-[max(0.5rem,env(safe-area-inset-bottom))]'
              : 'max-h-[85vh] md:max-h-screen'
          }`}
        >

        {/* Mobile Handle + Collapsed/Expanded Info + Touch Swipe Handle */}
        <div
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onClick={(e) => {
            e.stopPropagation();
            setIsMobileCollapsed(!isMobileCollapsed);
          }}
          role="button"
          tabIndex={0}
          aria-label={isMobileCollapsed ? 'Expand route planner' : 'Collapse route planner'}
          aria-expanded={!isMobileCollapsed}
          onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setIsMobileCollapsed((collapsed) => !collapsed); } }}
          className="md:hidden flex flex-col items-center pt-2.5 pb-1.5 shrink-0 cursor-pointer select-none border-b border-slate-100 dark:border-slate-800/60 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
        >
          <div className="w-12 h-1.5 bg-slate-300 dark:bg-slate-600 rounded-full mb-1" />
          
          {isMobileCollapsed ? (
            <div className="flex items-center justify-between w-full px-4 py-0.5">
              <div className="flex items-center gap-2 min-w-0">
                <Compass className="w-4 h-4 text-evergreen dark:text-grapefruit shrink-0" />
                <span className="text-[13px] font-bold text-slate-800 dark:text-slate-100 truncate">
                  {currentRoute
                    ? `${currentRoute.duration >= 60 ? `${Math.floor(currentRoute.duration / 60)}h ${Math.round(currentRoute.duration % 60)}m` : `${Math.round(currentRoute.duration)} min`}  ·  ${currentRoute.distance.toFixed(1)} km`
                    : 'AnantYatra — Route Planner'}
                </span>
              </div>
              <span className="text-[11px] font-bold text-evergreen dark:text-grapefruit bg-evergreen/10 dark:bg-grapefruit/10 px-2.5 py-1 rounded-full flex items-center gap-1 shrink-0">
                <ChevronUp className="w-3.5 h-3.5" />
                Planner
              </span>
            </div>
          ) : (
            <div className="flex items-center justify-between w-full px-4 py-0.5 text-slate-500 dark:text-slate-400">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Swipe down to view map</span>
              <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-full flex items-center gap-1">
                <ChevronDown className="w-3.5 h-3.5 text-evergreen dark:text-grapefruit" />
                View Map
              </span>
            </div>
          )}
          {!isMobileCollapsed && (
            <label className="mt-1 flex w-full items-center gap-2 px-4 text-[10px] font-semibold text-slate-400" onClick={(event) => event.stopPropagation()}>
              <span className="sr-only">Planner panel height</span>
              <span>Map</span>
              <input aria-label="Adjust planner panel height" type="range" min="45" max="82" step="1" value={plannerHeight} onChange={(event) => setPlannerHeight(Number(event.target.value))} className="h-5 min-w-0 flex-1 accent-[#042A2B] dark:accent-[#FF6B6B]" />
              <span>Planner</span>
            </label>
          )}
        </div>

        {/* Inner scroll container — all the actual content lives here */}
        <div className={`${isMobileCollapsed ? 'hidden md:flex' : 'flex'} flex-col flex-1 min-h-0 px-4 pb-4 pt-3 md:px-4 md:pb-5 md:pt-4 gap-2.5 overflow-y-auto md:overflow-hidden custom-scrollbar`}>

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

        {/* App Header */}
        {!isMobileFocused && (
        <div className="flex items-center justify-between shrink-0 mb-2">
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

    </div>
  );
}

export default App;
