import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { X, Download, Table, Sparkles, Map, Loader2, MapPin } from 'lucide-react';
import type { Waypoint, Route, Checkin } from '../../types';
import { exportToPDF, exportToSVG, exportDayToDayPDF, exportDayToDaySVG, exportStateWiseSVG, exportStateWisePDF } from '../../utils/exportUtils';
import { buildGoogleMapsUrls, buildGpx, buildKml, downloadTextFile, fileSlug } from '../../utils/navigationExport';
import { batchGetStatesForWaypoints } from '../../utils/location';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  waypoints: Waypoint[];
  currentRoute: Route | null;
  checkins?: Checkin[];
  tripName?: string;
  costing?: string;
  startDate?: string | null;
  endDate?: string | null;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  isOpen,
  onClose,
  waypoints,
  currentRoute,
  checkins = [],
  tripName = 'My Journey',
  costing = 'auto',
  startDate,
  endDate,
}) => {
  const [isAnalyzingStates, setIsAnalyzingStates] = useState(false);
  const [availableStates, setAvailableStates] = useState<string[]>([]);
  const [selectedState, setSelectedState] = useState<string>('');
  const [includeCheckins, setIncludeCheckins] = useState(true);
  const [isExporting, setIsExporting] = useState(false);

  const validWaypoints = useMemo(() => waypoints.filter(Boolean), [waypoints]);

  const activeStartDate = startDate || currentRoute?.startDate;
  const activeEndDate = endDate || currentRoute?.endDate;

  useEffect(() => {
    if (!isOpen || validWaypoints.length === 0) return;

    let isMounted = true;
    queueMicrotask(() => {
      if (isMounted) setIsAnalyzingStates(true);
    });

    batchGetStatesForWaypoints(validWaypoints)
      .then(stateMap => {
        if (!isMounted) return;
        const uniqueStates = Array.from(new Set(Object.values(stateMap))).filter(Boolean);
        setAvailableStates(uniqueStates);
        if (uniqueStates.length > 0) {
          setSelectedState(uniqueStates[0]);
        } else {
          setAvailableStates([]);
          setSelectedState('');
        }
      })
      .catch(err => {
        console.error("Failed to analyze states:", err);
      })
      .finally(() => {
        if (isMounted) setIsAnalyzingStates(false);
      });

    return () => {
      isMounted = false;
    };
  }, [isOpen, validWaypoints]);

  if (!isOpen) return null;

  const exportCheckins = includeCheckins ? checkins : [];

  const runExport = async (action: () => Promise<void>) => {
    if (isExporting) return;
    setIsExporting(true);
    try {
      await action();
      onClose();
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportPDF = () => runExport(() => exportToPDF(
    tripName,
    validWaypoints,
    currentRoute?.legDistances,
    currentRoute?.legDurations,
    currentRoute?.distance,
    currentRoute?.duration,
    activeStartDate,
    activeEndDate,
    exportCheckins
  ));

  const handleExportSVGWithMap = () => runExport(() => exportToSVG(
    tripName,
    validWaypoints,
    currentRoute?.legDistances,
    currentRoute?.legDurations,
    currentRoute?.distance,
    currentRoute?.duration,
    currentRoute?.polyline,
    true,
    exportCheckins
  ));

  const handleExportSVGRouteOnly = () => runExport(() => exportToSVG(
    tripName,
    validWaypoints,
    currentRoute?.legDistances,
    currentRoute?.legDurations,
    currentRoute?.distance,
    currentRoute?.duration,
    currentRoute?.polyline,
    false,
    exportCheckins
  ));

  const handleExportDayToDayPDF = () => runExport(() => exportDayToDayPDF(
    tripName,
    validWaypoints,
    currentRoute?.legDistances,
    currentRoute?.legDurations,
    exportCheckins
  ));

  const handleExportDayToDaySVG = () => runExport(() => exportDayToDaySVG(
    tripName,
    validWaypoints,
    currentRoute?.legDistances,
    currentRoute?.legDurations,
    currentRoute?.distance,
    currentRoute?.duration,
    currentRoute?.polyline,
    true,
    exportCheckins
  ));

  const navigationTrip = { name: tripName, waypoints: validWaypoints, polyline: currentRoute?.polyline };
  const isTouchDevice = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
  const googleMapsUrls = buildGoogleMapsUrls(validWaypoints, costing, isTouchDevice ? 3 : 9);
  const handleExportGpx = () =>
    downloadTextFile(`${fileSlug(tripName)}.gpx`, buildGpx(navigationTrip), 'application/gpx+xml');
  const handleExportKml = () =>
    downloadTextFile(`${fileSlug(tripName)}.kml`, buildKml(navigationTrip), 'application/vnd.google-earth.kml+xml');

  return createPortal(
    <div className="fixed inset-0 z-[2000] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-md bg-white dark:bg-[#0f172a] rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-evergreen/10 dark:bg-grapefruit/10 flex items-center justify-center text-evergreen dark:text-grapefruit">
              <Download className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-[17px] text-slate-900 dark:text-white">Export Itinerary</h3>
              <p className="text-[12px] text-slate-500 dark:text-slate-400">
                Choose format ({validWaypoints.length} stops)
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-4 overflow-y-auto">
          {checkins.length > 0 && (
            <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 flex items-center justify-between">
              <div className="flex items-center gap-2 text-[12px] font-medium text-emerald-800 dark:text-emerald-300">
                <MapPin className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>Include recorded check-ins ({checkins.length} check-ins)</span>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeCheckins}
                  onChange={(e) => setIncludeCheckins(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-9 h-5 bg-slate-300 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all dark:after:border-slate-600 peer-checked:bg-emerald-600"></div>
              </label>
            </div>
          )}

          <p className="text-[13px] font-medium text-slate-600 dark:text-slate-300">
            How would you like to export your trip plan?
          </p>

          {/* Option 1: PDF */}
          <button
            onClick={handleExportPDF}
            className="w-full p-4 rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/50 dark:bg-slate-800/40 hover:border-evergreen dark:hover:border-grapefruit hover:bg-evergreen/5 dark:hover:bg-grapefruit/5 transition-all text-left group flex items-start gap-3.5"
          >
            <div className="w-10 h-10 rounded-xl bg-red-500 text-white flex items-center justify-center shrink-0 shadow-md group-hover:scale-105 transition-transform">
              <Table className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h4 className="font-bold text-[15px] text-slate-900 dark:text-white">PDF Document</h4>
                <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-red-100 dark:bg-red-500/20 text-red-600 dark:text-red-400">
                  Tabular A4
                </span>
              </div>
              <p className="text-[12px] text-slate-500 dark:text-slate-400 mt-0.5">
                Print-ready tabular report with stops, distances, travel times, and grand totals.
              </p>
            </div>
          </button>

          {/* Option 2: SVG with Map */}
          <button
            onClick={handleExportSVGWithMap}
            className="w-full p-4 rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/50 dark:bg-slate-800/40 hover:border-evergreen dark:hover:border-grapefruit hover:bg-evergreen/5 dark:hover:bg-grapefruit/5 transition-all text-left group flex items-start gap-3.5"
          >
            <div className="w-10 h-10 rounded-xl bg-evergreen dark:bg-grapefruit text-white flex items-center justify-center shrink-0 shadow-md group-hover:scale-105 transition-transform">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h4 className="font-bold text-[15px] text-slate-900 dark:text-white">SVG Map of India</h4>
                <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-evergreen/10 dark:bg-grapefruit/20 text-evergreen dark:text-grapefruit">
                  Detailed
                </span>
              </div>
              <p className="text-[12px] text-slate-500 dark:text-slate-400 mt-0.5">
                Exact driving route overlaid on a stylized country map of India.
              </p>
            </div>
          </button>

          {/* Option 3: Clean Route SVG */}
          <button
            onClick={handleExportSVGRouteOnly}
            className="w-full p-4 rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/50 dark:bg-slate-800/40 hover:border-blue-500 hover:bg-blue-500/5 transition-all text-left group flex items-start gap-3.5"
          >
            <div className="w-10 h-10 rounded-xl bg-blue-500 text-white flex items-center justify-center shrink-0 shadow-md group-hover:scale-105 transition-transform">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h4 className="font-bold text-[15px] text-slate-900 dark:text-white">Clean Route SVG</h4>
                <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400">
                  Minimalist
                </span>
              </div>
              <p className="text-[12px] text-slate-500 dark:text-slate-400 mt-0.5">
                A clean, abstract rendering of your driving route without country borders.
              </p>
            </div>
          </button>

          {/* Option 4: Day-to-Day PDF */}
          <button
            onClick={handleExportDayToDayPDF}
            className="w-full p-4 rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/50 dark:bg-slate-800/40 hover:border-amber-500 hover:bg-amber-500/5 transition-all text-left group flex items-start gap-3.5"
          >
            <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-md group-hover:scale-105 transition-transform">
              <Table className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h4 className="font-bold text-[15px] text-slate-900 dark:text-white">Day-to-day PDF</h4>
                <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400">
                  Organized
                </span>
              </div>
              <p className="text-[12px] text-slate-500 dark:text-slate-400 mt-0.5">
                Your itinerary categorized by day, including custom notes.
              </p>
            </div>
          </button>

          {/* Option 5: Day-to-Day SVG */}
          <button
            onClick={handleExportDayToDaySVG}
            className="w-full p-4 rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/50 dark:bg-slate-800/40 hover:border-fuchsia-500 hover:bg-fuchsia-500/5 transition-all text-left group flex items-start gap-3.5"
          >
            <div className="w-10 h-10 rounded-xl bg-fuchsia-500 text-white flex items-center justify-center shrink-0 shadow-md group-hover:scale-105 transition-transform">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h4 className="font-bold text-[15px] text-slate-900 dark:text-white">Day-to-day SVG Map</h4>
                <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-fuchsia-500/10 text-fuchsia-600 dark:text-fuchsia-400">
                  Visual
                </span>
              </div>
              <p className="text-[12px] text-slate-500 dark:text-slate-400 mt-0.5">
                Map colored and grouped visually by travel day.
              </p>
            </div>
          </button>
          
          <div className="w-full p-4 rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/50 dark:bg-slate-800/40 space-y-2">
            <h4 className="font-bold text-[15px] text-slate-900 dark:text-white">For navigation apps</h4>
            <p className="text-[12px] text-slate-500 dark:text-slate-400">
              GPX works offline in OsmAnd ("Navigate by track") with downloaded maps. Organic Maps shows it offline. KML also opens in Google Earth.
            </p>
            <div className="flex gap-2">
              <button onClick={handleExportGpx} className="flex-1 h-9 rounded-lg bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 text-[12px] font-bold">GPX</button>
              <button onClick={handleExportKml} className="flex-1 h-9 rounded-lg bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 text-[12px] font-bold">KML</button>
            </div>
            {googleMapsUrls.map((url, i) => (
              <a key={url} href={url} target="_blank" rel="noopener noreferrer" className="block text-[12px] underline text-blue-600 dark:text-blue-400">
                Open in Google Maps{googleMapsUrls.length > 1 ? ` — part ${i + 1} of ${googleMapsUrls.length}` : ''}
              </a>
            ))}
          </div>

          <hr className="border-slate-100 dark:border-slate-800 my-2" />
          
          {/* Option 6: State-Wise Maps */}
          <div className="w-full p-4 rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/50 dark:bg-slate-800/40">
            <div className="flex items-start gap-3.5 mb-3">
              <div className="w-10 h-10 rounded-xl bg-purple-500 text-white flex items-center justify-center shrink-0 shadow-md">
                {isAnalyzingStates ? <Loader2 className="w-5 h-5 animate-spin" /> : <Map className="w-5 h-5" />}
              </div>
              <div>
                <h4 className="font-bold text-[15px] text-slate-900 dark:text-white">State-Wise Map</h4>
                <p className="text-[12px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Export an auto-zoomed map of a specific Indian state.
                </p>
              </div>
            </div>
            
            {isAnalyzingStates ? (
              <div className="text-[13px] text-slate-500 dark:text-slate-400 flex items-center gap-2 pl-[54px]">
                <Loader2 className="w-3.5 h-3.5 animate-spin" /> Analyzing route states...
              </div>
            ) : availableStates.length > 0 ? (
              <div className="flex flex-col sm:flex-row items-center gap-2 pl-0 sm:pl-[54px] mt-2">
                <select 
                  value={selectedState} 
                  onChange={(e) => setSelectedState(e.target.value)}
                  className="w-full sm:flex-1 h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 px-3 text-[13px] outline-none focus:border-purple-500 transition-colors"
                >
                  {availableStates.map(state => (
                    <option key={state} value={state}>{state}</option>
                  ))}
                </select>
                <div className="flex gap-2 w-full sm:w-auto">
                  <button 
                    onClick={() => runExport(() => exportStateWiseSVG(selectedState, validWaypoints, currentRoute?.polyline))}
                    disabled={isExporting}
                    className="flex-1 sm:flex-none px-3 h-9 bg-purple-100 hover:bg-purple-200 dark:bg-purple-500/20 dark:hover:bg-purple-500/30 text-purple-700 dark:text-purple-400 rounded-lg text-[12px] font-bold transition-colors disabled:opacity-60"
                  >
                    SVG
                  </button>
                  <button 
                    onClick={() => runExport(() => exportStateWisePDF(selectedState, validWaypoints, currentRoute?.polyline))}
                    disabled={isExporting}
                    className="flex-1 sm:flex-none px-3 h-9 bg-purple-100 hover:bg-purple-200 dark:bg-purple-500/20 dark:hover:bg-purple-500/30 text-purple-700 dark:text-purple-400 rounded-lg text-[12px] font-bold transition-colors disabled:opacity-60"
                  >
                    PDF
                  </button>
                </div>
              </div>
            ) : (
              <div className="text-[13px] text-slate-500 dark:text-slate-400 pl-[54px]">
                No specific Indian states found for your waypoints.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
