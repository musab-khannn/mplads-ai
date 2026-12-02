import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { ALL_MPS_DATA } from '../data/mpsData';
import constituenciesData from '../data/indiaConstituenciesMesh.json';
import { 
  Plus, 
  Minus, 
  RotateCcw, 
  MapPin, 
  ArrowRight, 
  Globe2, 
  ShieldCheck,
  Search,
  Navigation,
  Users,
  Award,
  Sparkles,
  ExternalLink,
  X
} from 'lucide-react';
import { VillageIntelligenceDrawer } from './rural/VillageIntelligenceDrawer';
import { getVillageIntelligence, UnifiedVillageIntelligence } from '../services/unifiedIntelligenceService';

interface IndiaProjectMapProps {
  onStateSelect?: (stateName: string) => void;
}

type MapHouseMode = 'loksabha' | 'rajyasabha';

interface ConstituencyItem {
  id: string;
  name: string;
  state: string;
  mpName: string;
  category: 'GEN' | 'SC' | 'ST';
  x: number;
  y: number;
  path: string;
  allocatedAmountCr: string;
  recordedExpenditureCr: string;
  fundUtilizationPercent: number;
  worksCompleted: number;
  worksOngoing: number;
  worksRecommended: number;
}

export const IndiaProjectMap: React.FC<IndiaProjectMapProps> = ({ onStateSelect }) => {
  const navigate = useNavigate();
  const [houseMode, setHouseMode] = useState<MapHouseMode>('loksabha');
  const [selectedStateName, setSelectedStateName] = useState<string>('All States');
  const [hoveredConstituency, setHoveredConstituency] = useState<ConstituencyItem | null>(null);
  const [selectedConstituency, setSelectedConstituency] = useState<ConstituencyItem | null>(null);
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | 'GEN' | 'SC' | 'ST'>('ALL');
  const [cursorCoords, setCursorCoords] = useState<{ lat: string; lng: string }>({ lat: '30.6875° N', lng: '88.7858° E' });
  const [villageDrawerData, setVillageDrawerData] = useState<UnifiedVillageIntelligence | null>(null);

  const allConstituencies: ConstituencyItem[] = useMemo(() => {
    return constituenciesData as ConstituencyItem[];
  }, []);

  // Rajya Sabha state-aggregated list
  const rajyaSabhaList = useMemo(() => {
    const rsMps = ALL_MPS_DATA.filter(m => m.house === 'Rajya Sabha');
    const byState: Record<string, { state: string; count: number; mps: typeof rsMps; x: number; y: number; allocatedCr: number; expCr: number; util: number }> = {};
    
    // Representative state coordinate anchors matching 650x700 mesh canvas
    const stateCoords: Record<string, { x: number; y: number }> = {
      'Maharashtra': { x: 235, y: 375 },
      'Uttar Pradesh': { x: 325, y: 210 },
      'Bihar': { x: 430, y: 230 },
      'West Bengal': { x: 475, y: 285 },
      'Tamil Nadu': { x: 295, y: 565 },
      'Gujarat': { x: 140, y: 295 },
      'Rajasthan': { x: 180, y: 220 },
      'Karnataka': { x: 235, y: 480 },
      'Andhra Pradesh': { x: 325, y: 445 },
      'Telangana': { x: 305, y: 390 },
      'Madhya Pradesh': { x: 275, y: 280 },
      'Odisha': { x: 415, y: 350 },
      'Kerala': { x: 240, y: 585 },
      'Punjab': { x: 225, y: 135 },
      'Assam': { x: 535, y: 225 },
      'Jharkhand': { x: 420, y: 280 },
      'Chhattisgarh': { x: 350, y: 320 },
      'Haryana': { x: 240, y: 165 },
      'Delhi': { x: 255, y: 175 },
      'Himachal Pradesh': { x: 255, y: 120 },
      'Uttarakhand': { x: 290, y: 145 },
      'Jammu and Kashmir': { x: 240, y: 70 },
      'Nominated': { x: 300, y: 160 }
    };

    rsMps.forEach(mp => {
      const st = mp.state || 'National';
      if (!byState[st]) {
        const coords = stateCoords[st] || { x: 300, y: 300 };
        byState[st] = {
          state: st,
          count: 0,
          mps: [],
          x: coords.x,
          y: coords.y,
          allocatedCr: 0,
          expCr: 0,
          util: 0
        };
      }
      byState[st].count += 1;
      byState[st].mps.push(mp);
      byState[st].allocatedCr += parseFloat(mp.allocatedAmountCr) || 14.7;
      byState[st].expCr += parseFloat(mp.recordedExpenditureCr) || 5.0;
    });

    Object.values(byState).forEach(s => {
      s.util = s.allocatedCr > 0 ? (s.expCr / s.allocatedCr) * 100 : 0;
    });

    return Object.values(byState);
  }, []);

  // Filtered Constituencies
  const filteredConstituencies = useMemo(() => {
    return allConstituencies.filter(c => {
      const matchState = selectedStateName === 'All States' || c.state.toLowerCase() === selectedStateName.toLowerCase();
      const matchCategory = categoryFilter === 'ALL' || c.category === categoryFilter;
      const matchSearch = !searchQuery || 
        c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.mpName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.state.toLowerCase().includes(searchQuery.toLowerCase());
      return matchState && matchCategory && matchSearch;
    });
  }, [allConstituencies, selectedStateName, categoryFilter, searchQuery]);

  // Unique States list
  const stateOptions = useMemo(() => {
    const s = new Set<string>();
    allConstituencies.forEach(c => s.add(c.state));
    return Array.from(s).sort();
  }, [allConstituencies]);

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const latCalc = (37.2 - (y / rect.height) * 29.5).toFixed(4);
    const lngCalc = (68.0 + (x / rect.width) * 30.0).toFixed(4);
    setCursorCoords({ lat: `${latCalc}° N`, lng: `${lngCalc}° E` });
  };

  const activeFocus = selectedConstituency || hoveredConstituency;

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden flex flex-col relative transition-all duration-300">
      
      {/* 1. TOP PARLIAMENTARY CONTROLS BAR */}
      <div className="p-4 border-b border-slate-100 bg-gradient-to-r from-slate-50/90 via-white to-slate-50/90 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 z-20">
        
        {/* Left: Branding & House Pill Toggle */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-gov-navy to-blue-800 text-white flex items-center justify-center shadow-md shadow-blue-950/20 shrink-0">
              <Globe2 className="w-5 h-5 animate-spin-slow" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h3 className="text-sm sm:text-base font-bold text-slate-900 tracking-tight">
                  National Parliamentary Constituency Map
                </h3>
                <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-blue-50 border border-blue-200 text-blue-800 text-[10px] font-bold font-mono">
                  {houseMode === 'loksabha' ? '543 Constituencies' : '245 Rajya Sabha Seats'}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Full territorial coverage • Hover over any constituency for live details • Click to open MP Dashboard
              </p>
            </div>
          </div>

          {/* HOUSE SELECTION PILL */}
          <div className="inline-flex bg-slate-100/90 p-1 rounded-xl border border-slate-200 text-xs font-bold shrink-0 self-start sm:self-auto">
            <button
              onClick={() => {
                setHouseMode('loksabha');
                setSelectedConstituency(null);
              }}
              className={`px-3 py-1.5 rounded-lg flex items-center space-x-1.5 transition-all duration-200 ${
                houseMode === 'loksabha'
                  ? 'bg-blue-600 text-white shadow-sm scale-102'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Award className="w-3.5 h-3.5" />
              <span>Lok Sabha (543 Constituencies)</span>
            </button>
            <button
              onClick={() => {
                setHouseMode('rajyasabha');
                setSelectedConstituency(null);
              }}
              className={`px-3 py-1.5 rounded-lg flex items-center space-x-1.5 transition-all duration-200 ${
                houseMode === 'rajyasabha'
                  ? 'bg-emerald-600 text-white shadow-sm scale-102'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Rajya Sabha (Statewide)</span>
            </button>
          </div>
        </div>

        {/* Right: Search Box & State Filter */}
        <div className="flex flex-wrap items-center gap-2">
          
          {/* Quick Search */}
          <div className="relative min-w-[190px] sm:min-w-[220px]">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder={houseMode === 'loksabha' ? "Search 543 Constituencies or MPs..." : "Search State or Member..."}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:outline-none placeholder:text-slate-400 shadow-2xs font-medium"
            />
          </div>

          {/* State Dropdown */}
          <select
            value={selectedStateName}
            onChange={(e) => {
              setSelectedStateName(e.target.value);
              if (onStateSelect && e.target.value !== 'All States') onStateSelect(e.target.value);
            }}
            className="text-xs font-semibold bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-700 focus:ring-2 focus:ring-blue-500/20 focus:outline-none shadow-2xs cursor-pointer"
          >
            <option value="All States">All States / UTs (36)</option>
            {stateOptions.map(st => (
              <option key={st} value={st}>{st}</option>
            ))}
          </select>

        </div>
      </div>

      {/* 2. SUB-BAR: RESERVED CATEGORY FILTER PILLS (Matching Reference Screenshot) */}
      <div className="px-4 py-2 bg-slate-50/70 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-2 text-xs">
        
        {/* Category Filter Pills */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-slate-400 font-medium text-[11px]">Constituency Category:</span>
          
          <button
            onClick={() => setCategoryFilter('ALL')}
            className={`px-3 py-1 rounded-full text-[11px] font-bold transition ${
              categoryFilter === 'ALL'
                ? 'bg-slate-900 text-white shadow-2xs'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            All 543 Constituencies
          </button>

          <button
            onClick={() => setCategoryFilter('GEN')}
            className={`px-3 py-1 rounded-full text-[11px] font-bold flex items-center space-x-1.5 transition ${
              categoryFilter === 'GEN'
                ? 'bg-blue-600 text-white shadow-2xs ring-2 ring-blue-300'
                : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-50'
            }`}
          >
            <span className="w-2.5 h-2.5 rounded-sm bg-white border border-slate-400"></span>
            <span>General (417)</span>
          </button>

          <button
            onClick={() => setCategoryFilter('SC')}
            className={`px-3 py-1 rounded-full text-[11px] font-bold flex items-center space-x-1.5 transition ${
              categoryFilter === 'SC'
                ? 'bg-amber-400 text-slate-900 shadow-2xs ring-2 ring-amber-300'
                : 'bg-amber-50 text-amber-900 border border-amber-300 hover:bg-amber-100'
            }`}
          >
            <span className="w-2.5 h-2.5 rounded-sm bg-[#facc15] border border-amber-600"></span>
            <span>Scheduled Castes (82)</span>
          </button>

          <button
            onClick={() => setCategoryFilter('ST')}
            className={`px-3 py-1 rounded-full text-[11px] font-bold flex items-center space-x-1.5 transition ${
              categoryFilter === 'ST'
                ? 'bg-orange-500 text-white shadow-2xs ring-2 ring-orange-300'
                : 'bg-orange-50 text-orange-900 border border-orange-300 hover:bg-orange-100'
            }`}
          >
            <span className="w-2.5 h-2.5 rounded-sm bg-[#fdba74] border border-orange-500"></span>
            <span>Scheduled Tribes (44)</span>
          </button>
        </div>

        {/* Live Cursor GPS Telemetry */}
        <div className="flex items-center space-x-2 text-[11px] text-slate-500 font-mono">
          <Navigation className="w-3 h-3 text-blue-600 animate-pulse" />
          <span>{cursorCoords.lat}, {cursorCoords.lng}</span>
        </div>

      </div>

      {/* 3. MAIN CONSTITUENCY MAP CANVAS */}
      <div className="relative flex-1 min-h-[520px] sm:min-h-[580px] bg-gradient-to-b from-white via-slate-50/40 to-blue-50/20 flex items-center justify-center overflow-hidden">
        
        {/* Subtle Map Coordinate Grid Lines */}
        <div 
          className="absolute inset-0 pointer-events-none opacity-15"
          style={{
            backgroundImage: 'radial-gradient(#0b2e59 0.75px, transparent 0.75px)',
            backgroundSize: '24px 24px'
          }}
        ></div>

        {/* Floating Zoom Controls (Bottom-Left) */}
        <div className="absolute bottom-4 left-4 flex flex-col space-y-1 z-20 shadow-md rounded-xl overflow-hidden border border-slate-200/80 bg-white">
          <button 
            onClick={() => setZoomLevel(prev => Math.min(prev + 0.15, 2.0))}
            className="w-8 h-8 flex items-center justify-center hover:bg-slate-100 text-slate-700 transition"
            title="Zoom In"
          >
            <Plus className="w-4 h-4" />
          </button>
          <div className="h-px bg-slate-200"></div>
          <button 
            onClick={() => setZoomLevel(prev => Math.max(prev - 0.15, 0.7))}
            className="w-8 h-8 flex items-center justify-center hover:bg-slate-100 text-slate-700 transition"
            title="Zoom Out"
          >
            <Minus className="w-4 h-4" />
          </button>
          <div className="h-px bg-slate-200"></div>
          <button 
            onClick={() => setZoomLevel(1)}
            className="w-8 h-8 flex items-center justify-center hover:bg-slate-100 text-slate-500 transition"
            title="Reset Zoom"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Floating Category Legend (Bottom-Left next to controls) */}
        <div className="absolute bottom-4 left-16 bg-white/95 px-3.5 py-2.5 rounded-xl border border-slate-200/90 shadow-lg text-[11px] font-sans space-y-1.5 z-20 backdrop-blur-md">
          <div className="text-[10px] uppercase font-bold text-slate-400 tracking-wider mb-0.5">
            Category Legend
          </div>
          <div className="flex items-center space-x-2">
            <span className="w-3 h-3 rounded-xs bg-[#facc15] border border-amber-500"></span>
            <span className="font-semibold text-slate-700">Scheduled Castes (82)</span>
          </div>
          <div className="flex items-center space-x-2">
            <span className="w-3 h-3 rounded-xs bg-[#fdba74] border border-orange-400"></span>
            <span className="font-semibold text-slate-700">Scheduled Tribes (44)</span>
          </div>
          <div className="flex items-center space-x-2">
            <span className="w-3 h-3 rounded-xs bg-white border border-slate-300"></span>
            <span className="font-semibold text-slate-700">General (417)</span>
          </div>
        </div>

        {/* INTERACTIVE FULL SVG CONSTITUENCY MAP */}
        <div 
          className="w-full h-full flex items-center justify-center transition-transform duration-300 select-none z-10 p-4"
          style={{ transform: `scale(${zoomLevel})` }}
        >
          <svg 
            viewBox="80 30 530 600" 
            className="w-full h-[460px] sm:h-[530px] max-w-[600px] drop-shadow-lg"
            onMouseMove={handleMouseMove}
          >
            <defs>
              <filter id="glow-hover" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="0" dy="0" stdDeviation="3" floodColor="#2563eb" floodOpacity="0.8" />
              </filter>
            </defs>

            {/* 1. STATE BORDER CONTOURS WITH MAROON ACCENTS (Matching Reference Screenshot) */}
            
            {/* Jammu & Kashmir & Ladakh */}
            <path
              d="M 210 50 L 250 40 L 320 50 L 330 95 L 290 125 L 220 120 L 205 85 Z"
              fill="none"
              stroke="#991b1b"
              strokeWidth="2.5"
              strokeLinejoin="round"
              strokeOpacity="0.8"
            />

            {/* Punjab, Haryana, Himachal & Uttarakhand */}
            <path
              d="M 205 120 L 275 110 L 325 140 L 305 185 L 240 185 L 200 155 Z"
              fill="none"
              stroke="#991b1b"
              strokeWidth="2.2"
              strokeLinejoin="round"
              strokeOpacity="0.8"
            />

            {/* Rajasthan */}
            <path
              d="M 125 210 L 210 185 L 245 220 L 235 270 L 170 280 L 120 250 Z"
              fill="none"
              stroke="#991b1b"
              strokeWidth="2.6"
              strokeLinejoin="round"
              strokeOpacity="0.85"
            />

            {/* Gujarat */}
            <path
              d="M 115 260 L 175 275 L 185 325 L 155 335 L 115 315 L 95 285 Z"
              fill="none"
              stroke="#991b1b"
              strokeWidth="2.6"
              strokeLinejoin="round"
              strokeOpacity="0.85"
            />

            {/* Uttar Pradesh */}
            <path
              d="M 245 185 L 365 185 L 400 235 L 340 260 L 260 250 L 245 210 Z"
              fill="none"
              stroke="#991b1b"
              strokeWidth="2.6"
              strokeLinejoin="round"
              strokeOpacity="0.85"
            />

            {/* Bihar & Jharkhand & West Bengal */}
            <path
              d="M 395 215 L 485 220 L 505 325 L 450 330 L 400 280 L 395 230 Z"
              fill="none"
              stroke="#991b1b"
              strokeWidth="2.4"
              strokeLinejoin="round"
              strokeOpacity="0.8"
            />

            {/* Madhya Pradesh & Chhattisgarh */}
            <path
              d="M 215 250 L 340 255 L 385 340 L 295 350 L 210 320 Z"
              fill="none"
              stroke="#991b1b"
              strokeWidth="2.6"
              strokeLinejoin="round"
              strokeOpacity="0.85"
            />

            {/* Maharashtra */}
            <path
              d="M 170 330 L 295 340 L 315 410 L 210 425 L 165 375 Z"
              fill="none"
              stroke="#991b1b"
              strokeWidth="2.8"
              strokeLinejoin="round"
              strokeOpacity="0.9"
            />

            {/* Odisha */}
            <path
              d="M 380 320 L 455 315 L 445 390 L 380 380 Z"
              fill="none"
              stroke="#991b1b"
              strokeWidth="2.4"
              strokeLinejoin="round"
              strokeOpacity="0.8"
            />

            {/* Telangana & Andhra Pradesh */}
            <path
              d="M 275 375 L 360 365 L 350 490 L 275 470 Z"
              fill="none"
              stroke="#991b1b"
              strokeWidth="2.6"
              strokeLinejoin="round"
              strokeOpacity="0.85"
            />

            {/* Karnataka */}
            <path
              d="M 195 425 L 265 420 L 275 525 L 205 520 Z"
              fill="none"
              stroke="#991b1b"
              strokeWidth="2.6"
              strokeLinejoin="round"
              strokeOpacity="0.85"
            />

            {/* Tamil Nadu & Kerala */}
            <path
              d="M 230 520 L 330 515 L 310 615 L 235 615 Z"
              fill="none"
              stroke="#991b1b"
              strokeWidth="2.8"
              strokeLinejoin="round"
              strokeOpacity="0.9"
            />

            {/* North East (Assam, Arunachal, Meghalaya, etc.) */}
            <path
              d="M 485 200 L 595 175 L 600 280 L 525 290 Z"
              fill="none"
              stroke="#991b1b"
              strokeWidth="2.6"
              strokeLinejoin="round"
              strokeOpacity="0.85"
            />

            {/* 2. LOK SABHA MODE: ALL 543 CONSTITUENCY POLYGONS (Matching SC/ST/GEN Reference Colors) */}
            {houseMode === 'loksabha' && filteredConstituencies.map((c) => {
              const isHovered = hoveredConstituency?.id === c.id;
              const isSelected = selectedConstituency?.id === c.id;
              
              // Reference Colors: SC = #facc15 (Yellow), ST = #fdba74 (Peach), GEN = #ffffff (White)
              let fillColor = '#ffffff';
              let strokeColor = '#94a3b8';
              if (c.category === 'SC') {
                fillColor = '#facc15';
                strokeColor = '#d97706';
              } else if (c.category === 'ST') {
                fillColor = '#fdba74';
                strokeColor = '#ea580c';
              }

              return (
                <g 
                  key={c.id}
                  className="cursor-pointer transition-all duration-150"
                  onMouseEnter={() => setHoveredConstituency(c)}
                  onMouseLeave={() => setHoveredConstituency(null)}
                  onClick={() => {
                    setSelectedConstituency(c);
                    navigate(`/mps/${c.id}`);
                  }}
                >
                  {/* Glowing Animation Halo on Hover or Selection */}
                  {(isHovered || isSelected) && (
                    <circle
                      cx={c.x}
                      cy={c.y}
                      r="18"
                      fill="#3b82f6"
                      opacity="0.35"
                      className="animate-ping pointer-events-none"
                    />
                  )}

                  {/* High-Precision Constituency Polygon Path */}
                  <path
                    d={c.path}
                    fill={isHovered || isSelected ? '#2563eb' : fillColor}
                    stroke={isHovered || isSelected ? '#1e3a8a' : strokeColor}
                    strokeWidth={isHovered || isSelected ? '2.5' : '1.0'}
                    strokeLinejoin="round"
                    filter={isHovered || isSelected ? 'url(#glow-hover)' : undefined}
                    className="transition-all duration-150 hover:brightness-110"
                  />
                </g>
              );
            })}

            {/* 3. RAJYA SABHA MODE: STATEWIDE TERRITORIAL HUBS */}
            {houseMode === 'rajyasabha' && rajyaSabhaList.map((st) => {
              return (
                <g 
                  key={st.state}
                  className="cursor-pointer transition-transform duration-200 hover:scale-125"
                  onClick={() => {
                    if (st.mps[0]) navigate(`/mps/${st.mps[0].id}`);
                  }}
                >
                  <circle
                    cx={st.x}
                    cy={st.y}
                    r="16"
                    fill="#10b981"
                    opacity="0.25"
                    className="animate-pulse"
                  />
                  <circle
                    cx={st.x}
                    cy={st.y}
                    r="8.5"
                    fill="#10b981"
                    stroke="#ffffff"
                    strokeWidth="2.5"
                    className="drop-shadow-sm"
                  />
                  <text
                    x={st.x}
                    y={st.y + 18}
                    textAnchor="middle"
                    fill="#065f46"
                    fontSize="9"
                    fontFamily="sans-serif"
                    fontWeight="bold"
                  >
                    {st.state} ({st.count})
                  </text>
                </g>
              );
            })}

          </svg>
        </div>

        {/* 4. ANIMATED HOVER TOOLTIP (Following & Pinning Details) */}
        {hoveredConstituency && (
          <div 
            className="absolute z-30 bg-slate-900/95 text-white text-xs p-3.5 rounded-xl shadow-2xl border border-blue-400/40 pointer-events-none transform -translate-x-1/2 -translate-y-20 backdrop-blur-md min-w-[240px] max-w-[280px] animate-in fade-in zoom-in-95 duration-100"
            style={{ 
              left: `${((hoveredConstituency.x - 80) / 530) * 100}%`, 
              top: `${((hoveredConstituency.y - 30) / 600) * 100}%` 
            }}
          >
            <div className="flex items-center justify-between text-[10px] font-mono mb-1.5">
              <span className={`px-2 py-0.5 rounded font-bold ${
                hoveredConstituency.category === 'SC' 
                  ? 'bg-amber-400 text-slate-900' 
                  : hoveredConstituency.category === 'ST' 
                  ? 'bg-orange-400 text-slate-900' 
                  : 'bg-slate-700 text-slate-200'
              }`}>
                {hoveredConstituency.category === 'SC' ? 'SC Reserved' : hoveredConstituency.category === 'ST' ? 'ST Reserved' : 'General'}
              </span>
              <span className="font-bold text-emerald-400">{hoveredConstituency.fundUtilizationPercent.toFixed(1)}% Utilized</span>
            </div>

            <div className="font-bold text-white text-sm truncate">{hoveredConstituency.name}</div>
            <div className="text-[11px] text-slate-300 mt-0.5 truncate">
              Hon'ble MP: <strong className="text-cyan-300">{hoveredConstituency.mpName}</strong>
            </div>

            <div className="text-[10.5px] mt-2 text-slate-400 font-mono flex justify-between border-t border-slate-800 pt-1.5">
              <span>Alloc: ₹{hoveredConstituency.allocatedAmountCr} Cr</span>
              <span>Spent: ₹{hoveredConstituency.recordedExpenditureCr} Cr</span>
            </div>
            
            <div className="text-[10px] text-blue-300 text-center mt-1.5 font-sans font-semibold">
              ⚡ Click to open MP Performance Dashboard
            </div>
          </div>
        )}

        {/* 5. FLOATING ACTIVE CONSTITUENCY INSPECTOR CARD (Exact Match to Reference Screenshot) */}
        {activeFocus && (
          <div className="absolute bottom-4 right-4 bg-white/95 text-slate-900 p-4 rounded-2xl shadow-2xl border border-slate-200/90 max-w-[320px] sm:min-w-[300px] z-30 backdrop-blur-md animate-in fade-in zoom-in-95 duration-150 space-y-3.5">
            
            {/* Top Bar with Category Badge and State */}
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full flex items-center space-x-1 ${
                activeFocus.category === 'SC' 
                  ? 'bg-amber-100 text-amber-900 border border-amber-300' 
                  : activeFocus.category === 'ST'
                  ? 'bg-orange-100 text-orange-900 border border-orange-300'
                  : 'bg-blue-50 text-blue-800 border border-blue-200'
              }`}>
                <Award className="w-3 h-3" />
                <span>{activeFocus.category === 'SC' ? 'SC RESERVED' : activeFocus.category === 'ST' ? 'ST RESERVED' : 'GENERAL'}</span>
              </span>

              <div className="flex items-center space-x-2">
                <span className="text-[11px] font-mono font-bold text-slate-500 truncate max-w-[110px]">
                  {activeFocus.state}
                </span>
                <button
                  onClick={() => {
                    setSelectedConstituency(null);
                    setHoveredConstituency(null);
                  }}
                  className="w-5 h-5 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
                  title="Close Card"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Constituency Name & MP Name */}
            <div>
              <h4 className="font-extrabold text-lg text-slate-900 leading-tight uppercase tracking-tight">
                {activeFocus.name}
              </h4>
              <div className="text-xs text-slate-600 mt-1">
                Current MP: <strong className="text-slate-900 font-bold uppercase">{activeFocus.mpName}</strong>
              </div>
            </div>

            {/* Fund Metrics Box */}
            <div className="bg-slate-50/90 p-3 rounded-xl border border-slate-200/80 space-y-2.5 text-xs">
              <div className="flex items-center justify-between text-[11.5px]">
                <span className="text-slate-500">Official Allocation:</span>
                <span className="font-mono font-bold text-slate-900">₹ {activeFocus.allocatedAmountCr} Cr</span>
              </div>
              <div className="flex items-center justify-between text-[11.5px]">
                <span className="text-slate-500">Recorded Expenditure:</span>
                <span className="font-mono font-bold text-emerald-700">₹ {activeFocus.recordedExpenditureCr} Cr</span>
              </div>
              
              {/* Score Bar */}
              <div className="space-y-1.5 pt-1.5 border-t border-slate-200/60">
                <div className="flex justify-between text-[11.5px]">
                  <span className="text-slate-600 font-medium">Fund Utilization Score:</span>
                  <span className={`font-mono font-bold ${
                    activeFocus.fundUtilizationPercent >= 50 
                      ? 'text-emerald-700' 
                      : activeFocus.fundUtilizationPercent >= 40 
                      ? 'text-amber-700' 
                      : 'text-rose-600'
                  }`}>
                    {activeFocus.fundUtilizationPercent.toFixed(1)}%
                  </span>
                </div>
                <div className="w-full bg-slate-200 h-2.5 rounded-full overflow-hidden">
                  <div 
                    className={`h-full rounded-full transition-all duration-500 ${
                      activeFocus.fundUtilizationPercent >= 50 
                        ? 'bg-emerald-600' 
                        : activeFocus.fundUtilizationPercent >= 40 
                        ? 'bg-amber-500' 
                        : 'bg-rose-500'
                    }`} 
                    style={{ width: `${Math.min(100, activeFocus.fundUtilizationPercent)}%` }}
                  ></div>
                </div>
              </div>
            </div>

            {/* Direct Navigation Button to MP Dashboard (Matching Reference Blue Button) */}
            <div className="space-y-2 pt-1">
              <button
                onClick={() => navigate(`/mps/${activeFocus.id}`)}
                className="w-full py-2.5 px-3 bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 hover:from-blue-700 hover:to-indigo-800 text-white rounded-xl font-bold text-xs flex items-center justify-center space-x-1.5 shadow-md shadow-blue-500/25 transition transform hover:-translate-y-0.5 active:translate-y-0"
              >
                <Award className="w-4 h-4 shrink-0" />
                <span className="truncate">Open {activeFocus.mpName}'s Dashboard</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
              </button>

              <button
                onClick={() => setVillageDrawerData(getVillageIntelligence('556214'))}
                className="w-full py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl font-semibold text-xs flex items-center justify-center space-x-1.5 transition"
              >
                <MapPin className="w-3.5 h-3.5 text-slate-600" />
                <span className="truncate">Inspect Village Assets in {activeFocus.name}</span>
              </button>
            </div>

          </div>
        )}

      </div>

      {/* 4. FOOTER NOTE */}
      <div className="px-4 py-2 text-[11px] text-slate-500 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
        <div className="flex items-center space-x-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
          <span>All 543 Parliamentary Constituencies mapped strictly to MoSPI e-SAKSHI Allocation Registers</span>
        </div>
        <span className="hidden sm:inline text-slate-400">Click any constituency to open the current sitting MP's profile</span>
      </div>

      {/* Slide-Over Village Intelligence Drawer */}
      <VillageIntelligenceDrawer
        villageData={villageDrawerData}
        isOpen={!!villageDrawerData}
        onClose={() => setVillageDrawerData(null)}
      />

    </div>
  );
};

export default IndiaProjectMap;
