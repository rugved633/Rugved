/// <reference types="google.maps" />
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  APIProvider,
  APILoadingStatus,
  AdvancedMarker,
  AdvancedMarkerProps,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { Compass, Layers, MapPin, Navigation, Search, User, X } from 'lucide-react';
import {
  MAP_DISTRICTS,
  MapDistrictInfo,
  STREET_RACES,
  WORLD_LOCATIONS,
} from '../game/worldData';
import { CharacterId, StreetRaceSpec, WorldLocation } from '../game/types';

interface IndiaMapModalProps {
  playerX: number;
  playerZ: number;
  characterId: CharacterId;
  onClose: () => void;
  onTeleport: (x: number, z: number, label: string) => void;
}

const GOOGLE_MAPS_API_KEY = (
  import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined
)?.trim();

// Mumbai coastal projection anchor so Bharat Vice sectors align with real Mumbai geography
const MUMBAI_CENTER = { lat: 19.0176, lng: 72.83 };

function worldToLatLng(wx: number, wz: number): google.maps.LatLngLiteral {
  return {
    lat: Number((MUMBAI_CENTER.lat - wz * 0.0004).toFixed(6)),
    lng: Number((MUMBAI_CENTER.lng + wx * 0.00042).toFixed(6)),
  };
}

function latLngToWorld(lat: number, lng: number): { x: number; z: number } {
  const wx = Math.max(-295, Math.min(220, Math.round((lng - MUMBAI_CENTER.lng) / 0.00042)));
  const wz = Math.max(-305, Math.min(230, Math.round((MUMBAI_CENTER.lat - lat) / 0.0004)));
  return { x: wx, z: wz };
}

function isQuotaError(err: unknown): boolean {
  const msg =
    err instanceof Error
      ? err.message
      : typeof err === 'string'
        ? err
        : JSON.stringify(err ?? '');
  return (
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('OVER_QUERY_LIMIT') ||
    msg.includes('QuotaExceededError') ||
    msg.includes('429')
  );
}

interface SearchedRealPlace {
  id: string;
  name: string;
  address: string;
  position: google.maps.LatLngLiteral;
}

interface AdvancedMarkerWithRefProps extends AdvancedMarkerProps {
  onMarkerClick: (marker: google.maps.marker.AdvancedMarkerElement) => void;
}

const AdvancedMarkerWithRef: React.FC<AdvancedMarkerWithRefProps> = ({
  children,
  onMarkerClick,
  ...advancedMarkerProps
}) => {
  const [markerRef, marker] = useAdvancedMarkerRef();

  return (
    <AdvancedMarker
      ref={markerRef}
      onClick={() => {
        if (marker) {
          onMarkerClick(marker);
        }
      }}
      {...advancedMarkerProps}
    >
      {children}
    </AdvancedMarker>
  );
};

interface GoogleMapInnerProps {
  visibleLocs: WorldLocation[];
  selectedDistrict: MapDistrictInfo;
  playerX: number;
  playerZ: number;
  characterId: CharacterId;
  mapTypeId: 'roadmap' | 'satellite' | 'hybrid' | 'terrain';
  focusTarget: { lat: number; lng: number; zoom: number; nonce: number } | null;
  onTeleport: (x: number, z: number, label: string) => void;
  onClose: () => void;
}

const GoogleMapInner: React.FC<GoogleMapInnerProps> = ({
  visibleLocs,
  selectedDistrict,
  playerX,
  playerZ,
  characterId,
  mapTypeId,
  focusTarget,
  onTeleport,
  onClose,
}) => {
  const map = useMap();
  const loadingStatus = useApiLoadingStatus();
  const placesLib = useMapsLibrary('places');

  const [selectedLoc, setSelectedLoc] = useState<WorldLocation | null>(null);
  const [selectedRace, setSelectedRace] = useState<StreetRaceSpec | null>(null);
  const [selectedMarker, setSelectedMarker] =
    useState<google.maps.marker.AdvancedMarkerElement | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [suggestions, setSuggestions] = useState<google.maps.places.AutocompleteSuggestion[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchedPlace, setSearchedPlace] = useState<SearchedRealPlace | null>(null);
  const [searchedMarker, setSearchedMarker] =
    useState<google.maps.marker.AdvancedMarkerElement | null>(null);
  const [showSearchedInfo, setShowSearchedInfo] = useState(false);

  const sessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);

  const playerPosition = useMemo(() => worldToLatLng(playerX, playerZ), [playerX, playerZ]);

  // Monitor API auth / loading failure
  useEffect(() => {
    if (loadingStatus === APILoadingStatus.AUTH_FAILURE) {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    }
  }, [loadingStatus]);

  // Imperatively pan when user clicks a district or "My GPS"
  useEffect(() => {
    if (!map || !focusTarget) return;
    map.panTo({ lat: focusTarget.lat, lng: focusTarget.lng });
    map.setZoom(focusTarget.zoom);
  }, [map, focusTarget]);

  // Places API (New) AutocompleteSuggestion with session tokens & debounce
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!placesLib || trimmed.length < 2) {
      setSuggestions([]);
      setSearchError(null);
      return;
    }

    const timer = window.setTimeout(async () => {
      try {
        if (!sessionTokenRef.current) {
          sessionTokenRef.current = new placesLib.AutocompleteSessionToken();
        }
        setIsSearching(true);
        setSearchError(null);

        const res = await placesLib.AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input: trimmed,
          sessionToken: sessionTokenRef.current,
          locationBias: {
            center: MUMBAI_CENTER,
            radius: 40000,
          },
        });
        setSuggestions(res.suggestions ?? []);
      } catch (err) {
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        setSuggestions([]);
        setSearchError('Could not load place suggestions right now.');
      } finally {
        setIsSearching(false);
      }
    }, 240);

    return () => window.clearTimeout(timer);
  }, [placesLib, searchQuery]);

  const handleSelectSuggestion = useCallback(
    async (suggestion: google.maps.places.AutocompleteSuggestion) => {
      if (!placesLib || !suggestion.placePrediction) return;
      try {
        const place = suggestion.placePrediction.toPlace();
        await place.fetchFields({
          fields: ['displayName', 'formattedAddress', 'location'],
        });

        sessionTokenRef.current = null;
        setSuggestions([]);

        if (place.location) {
          const pos: google.maps.LatLngLiteral = {
            lat: place.location.lat(),
            lng: place.location.lng(),
          };
          const nextPlace: SearchedRealPlace = {
            id: place.id || `${pos.lat},${pos.lng}`,
            name: place.displayName || suggestion.placePrediction.text?.text || 'Selected Location',
            address: place.formattedAddress || '',
            position: pos,
          };
          setSearchedPlace(nextPlace);
          setSelectedLoc(null);
          setSelectedRace(null);
          setSelectedMarker(null);
          setShowSearchedInfo(true);
          setSearchQuery(nextPlace.name);

          if (map) {
            map.panTo(pos);
            map.setZoom(14);
          }
        }
      } catch (err) {
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        setSearchError('Unable to fetch place details. Please try again.');
      }
    },
    [placesLib, map],
  );

  if (loadingStatus === APILoadingStatus.FAILED || loadingStatus === APILoadingStatus.AUTH_FAILURE) {
    return (
      <div className="w-full h-[300px] sm:h-[360px] md:h-[420px] rounded-xl border border-rose-500/40 bg-[#0b1320] flex flex-col items-center justify-center p-6 text-center">
        <p className="text-sm font-bold text-rose-300">
          Google Maps failed to load for this session.
        </p>
        <p className="text-xs text-slate-400 mt-1 max-w-md">
          Check your network connection or API key status, or switch to the Tactical Atlas tab above to continue navigating Bharat Vice.
        </p>
      </div>
    );
  }

  return (
    <div className="relative w-full h-[300px] sm:h-[360px] md:h-[420px] rounded-xl overflow-hidden border border-slate-700 bg-[#08243a]">
      {/* Live Mumbai Places Search Overlay */}
      <div className="absolute top-2.5 left-2.5 right-2.5 sm:right-auto sm:w-80 z-20">
        <div className="relative flex items-center rounded-lg bg-[#0b1220]/95 border border-slate-600 shadow-lg px-2.5 py-1.5">
          <Search className="w-4 h-4 text-amber-400 shrink-0 mr-2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search real Mumbai places (Places API)..."
            className="w-full bg-transparent text-xs text-white placeholder:text-slate-400 focus:outline-none"
          />
          {searchQuery && (
            <button
              onClick={() => {
                setSearchQuery('');
                setSuggestions([]);
                setSearchError(null);
              }}
              className="text-slate-400 hover:text-white ml-1 cursor-pointer"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {isSearching && (
          <div className="mt-1 px-3 py-1.5 rounded-lg bg-[#0b1220]/95 border border-slate-700 text-[11px] text-slate-300 shadow-lg">
            Searching Google Places...
          </div>
        )}

        {searchError && (
          <div className="mt-1 px-3 py-1.5 rounded-lg bg-rose-950/95 border border-rose-500/40 text-[11px] text-rose-200 shadow-lg">
            {searchError}
          </div>
        )}

        {suggestions.length > 0 && (
          <ul className="mt-1 max-h-48 overflow-y-auto rounded-lg bg-[#0b1220]/98 border border-slate-600 shadow-2xl divide-y divide-slate-800">
            {suggestions.map((s, idx) => {
              const label = s.placePrediction?.text?.text;
              if (!label) return null;
              return (
                <li key={`${label}-${idx}`}>
                  <button
                    type="button"
                    onClick={() => handleSelectSuggestion(s)}
                    className="w-full text-left px-3 py-2 text-xs text-slate-200 hover:bg-slate-800/90 flex items-start gap-2 cursor-pointer"
                  >
                    <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                    <span className="line-clamp-2">{label}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Explicit sized container prevents 0x0 collapse (CF2); mapId enables AdvancedMarker (CF9) */}
      <GoogleMap
        mapId="DEMO_MAP_ID"
        defaultCenter={worldToLatLng(selectedDistrict.x, selectedDistrict.z)}
        defaultZoom={13}
        mapTypeId={mapTypeId}
        gestureHandling="greedy"
        disableDefaultUI={false}
        streetViewControl={true}
        mapTypeControl={false}
        fullscreenControl={false}
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        style={{ width: '100%', height: '100%' }}
      >
        {/* Live Player GPS Marker */}
        <AdvancedMarker position={playerPosition} zIndex={950} title="Your Live Position">
          <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500 text-slate-950 border-2 border-white shadow-lg text-[10px] font-extrabold tracking-wide">
            <User className="w-3 h-3" />
            <span>{characterId === 'rugved' ? 'RUGVED' : 'VINOD'}</span>
          </div>
        </AdvancedMarker>

        {/* Bharat Vice Landmark Fast-Travel Markers */}
        {visibleLocs.map((loc) => {
          const pos = worldToLatLng(loc.x, loc.z);
          const isSelected = selectedLoc?.id === loc.id;
          return (
            <AdvancedMarkerWithRef
              key={loc.id}
              position={pos}
              zIndex={isSelected ? 1000 : 10}
              title={loc.label}
              onMarkerClick={(marker) => {
                setSearchedPlace(null);
                setShowSearchedInfo(false);
                setSelectedRace(null);
                setSelectedLoc(loc);
                setSelectedMarker(marker);
              }}
            >
              <Pin
                background={loc.color}
                borderColor="#090d14"
                glyphColor="#ffffff"
                scale={isSelected ? 1.2 : 0.95}
              />
            </AdvancedMarkerWithRef>
          );
        })}

        {/* Street Racing Host Start Pins */}
        {STREET_RACES.map((race) => {
          const pos = worldToLatLng(race.hostPos[0], race.hostPos[1]);
          const isSelected = selectedRace?.id === race.id;
          return (
            <AdvancedMarkerWithRef
              key={race.id}
              position={pos}
              zIndex={isSelected ? 1000 : 12}
              title={`Street Race: ${race.title}`}
              onMarkerClick={(marker) => {
                setSearchedPlace(null);
                setShowSearchedInfo(false);
                setSelectedLoc(null);
                setSelectedRace(race);
                setSelectedMarker(marker);
              }}
            >
              <Pin
                background="#06b6d4"
                borderColor="#090d14"
                glyphColor="#ffffff"
                scale={isSelected ? 1.2 : 0.98}
              />
            </AdvancedMarkerWithRef>
          );
        })}

        {/* Searched Real-World Google Place Marker */}
        {searchedPlace && (
          <AdvancedMarkerWithRef
            position={searchedPlace.position}
            zIndex={1001}
            title={searchedPlace.name}
            onMarkerClick={(marker) => {
              setSelectedLoc(null);
              setSelectedRace(null);
              setSelectedMarker(null);
              setSearchedMarker(marker);
              setShowSearchedInfo(true);
            }}
          >
            <Pin background="#38bdf8" borderColor="#090d14" glyphColor="#090d14" scale={1.15} />
          </AdvancedMarkerWithRef>
        )}

        {/* InfoWindow for Bharat Vice Game Sector Pin */}
        {selectedLoc && selectedMarker && (
          <InfoWindow
            anchor={selectedMarker}
            pixelOffset={[0, -4]}
            onCloseClick={() => {
              setSelectedLoc(null);
              setSelectedMarker(null);
            }}
          >
            <div className="p-1 text-slate-900 min-w-[170px]">
              <div className="text-[10px] font-bold uppercase tracking-wider text-amber-700">
                Bharat Vice Sector
              </div>
              <div className="text-sm font-extrabold text-slate-950">{selectedLoc.label}</div>
              <div className="text-[11px] text-slate-600 mt-0.5 capitalize">
                District: {selectedLoc.district.replace('_', ' ')}
              </div>
              <button
                type="button"
                onClick={() => {
                  onTeleport(selectedLoc.x, selectedLoc.z + 7, selectedLoc.label);
                  onClose();
                }}
                className="mt-2 w-full py-1.5 px-2.5 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Navigation className="w-3.5 h-3.5" />
                Fast-Travel Here
              </button>
            </div>
          </InfoWindow>
        )}

        {/* InfoWindow for Street Racing Event Pin */}
        {selectedRace && selectedMarker && (
          <InfoWindow
            anchor={selectedMarker}
            pixelOffset={[0, -4]}
            onCloseClick={() => {
              setSelectedRace(null);
              setSelectedMarker(null);
            }}
          >
            <div className="p-1 text-slate-900 min-w-[180px]">
              <div className="text-[10px] font-bold uppercase tracking-wider text-cyan-700">
                Street Race · 1st Prize ₹{selectedRace.rewards[0].toLocaleString()}
              </div>
              <div className="text-sm font-extrabold text-slate-950">{selectedRace.title}</div>
              <div className="text-[11px] text-slate-600 mt-0.5">
                {selectedRace.checkpoints.length} Checkpoints · Host: {selectedRace.hostName}
              </div>
              <button
                type="button"
                onClick={() => {
                  onTeleport(selectedRace.hostPos[0], selectedRace.hostPos[1] + 6, selectedRace.title);
                  onClose();
                }}
                className="mt-2 w-full py-1.5 px-2.5 rounded-md bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Navigation className="w-3.5 h-3.5" />
                Fast-Travel to Start Line
              </button>
            </div>
          </InfoWindow>
        )}

        {/* InfoWindow for Live Google Places Result */}
        {searchedPlace && searchedMarker && showSearchedInfo && (
          <InfoWindow
            anchor={searchedMarker}
            pixelOffset={[0, -4]}
            onCloseClick={() => setShowSearchedInfo(false)}
          >
            <div className="p-1 text-slate-900 max-w-[220px]">
              <div className="text-[10px] font-bold uppercase tracking-wider text-sky-700">
                Google Places Result
              </div>
              <div className="text-sm font-extrabold text-slate-950">{searchedPlace.name}</div>
              {searchedPlace.address && (
                <div className="text-[11px] text-slate-600 mt-0.5">{searchedPlace.address}</div>
              )}
              <button
                type="button"
                onClick={() => {
                  const target = latLngToWorld(
                    searchedPlace.position.lat,
                    searchedPlace.position.lng,
                  );
                  onTeleport(target.x, target.z, searchedPlace.name);
                  onClose();
                }}
                className="mt-2 w-full py-1.5 px-2.5 rounded-md bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Navigation className="w-3.5 h-3.5" />
                Deploy to Closest Sector
              </button>
            </div>
          </InfoWindow>
        )}
      </GoogleMap>
    </div>
  );
};

export const IndiaMapModal: React.FC<IndiaMapModalProps> = ({
  playerX,
  playerZ,
  characterId,
  onClose,
  onTeleport,
}) => {
  const [selected, setSelected] = useState<MapDistrictInfo>(MAP_DISTRICTS[0]);
  const [filter, setFilter] = useState<'all' | 'heists' | 'shops' | 'life'>('all');
  const [viewMode, setViewMode] = useState<'google' | 'atlas'>(
    GOOGLE_MAPS_API_KEY ? 'google' : 'atlas',
  );
  const [mapTypeId, setMapTypeId] = useState<'roadmap' | 'satellite' | 'hybrid' | 'terrain'>(
    'roadmap',
  );
  const [focusTarget, setFocusTarget] = useState<{
    lat: number;
    lng: number;
    zoom: number;
    nonce: number;
  } | null>(null);

  // Convert expanded Big City world coords [-295..220, -305..230] into SVG viewBox [0..600, 0..480]
  const toSvg = (wx: number, wz: number) => ({
    x: 332 + wx * 1.0,
    y: 274 + wz * 0.85,
  });

  const visibleLocs = useMemo(
    () =>
      WORLD_LOCATIONS.filter((l) => {
        if (filter === 'all') return true;
        if (filter === 'heists') return l.kind.startsWith('heist_');
        if (filter === 'shops')
          return ['gun_shop', 'dress_shop', 'barbershop', 'car_garage'].includes(l.kind);
        return [
          'home_rugved',
          'home_vinod',
          'driving_school',
          'gym_club',
          'sports_ground',
          'hospital',
          'theater',
          'neon_city',
          'cyber_plaza',
          'film_city',
          'harbor_docks',
          'rugved_tower',
          'gang_base',
        ].includes(l.kind);
      }),
    [filter],
  );

  const handleSelectDistrict = (d: MapDistrictInfo) => {
    setSelected(d);
    const coords = worldToLatLng(d.x, d.z);
    setFocusTarget({ lat: coords.lat, lng: coords.lng, zoom: 14, nonce: Date.now() });
  };

  const handleCenterOnPlayer = () => {
    const coords = worldToLatLng(playerX, playerZ);
    setFocusTarget({ lat: coords.lat, lng: coords.lng, zoom: 14, nonce: Date.now() });
  };

  const playerSvg = toSvg(playerX, playerZ);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#05080f]/85 p-2 sm:p-4">
      <div className="w-full max-w-5xl max-h-[94vh] overflow-y-auto rounded-2xl bg-[#0d1320] border border-slate-700 shadow-2xl flex flex-col md:flex-row">
        {/* Left: Interactive Google Map & Tactical India Coastal Atlas */}
        <div className="flex-1 p-3 sm:p-4 bg-[#071321] flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl text-amber-400 tracking-wider">
                BHARAT VICE · {viewMode === 'google' ? 'GOOGLE MAPS GPS' : 'INDIA ATLAS MAP'}
              </h2>
              <p className="text-xs text-slate-400">
                {viewMode === 'google'
                  ? 'Explore live Mumbai Google Maps, search real places, or click any game beacon to Fast-Travel'
                  : 'Click any landmark pin or district to inspect & Fast-Travel via GPS'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {/* View Switcher: Google Maps vs Tactical Atlas */}
              <div className="flex rounded-lg overflow-hidden border border-slate-700 bg-slate-900">
                <button
                  type="button"
                  onClick={() => setViewMode('google')}
                  className={`px-2.5 py-1 text-xs font-bold cursor-pointer transition-colors ${
                    viewMode === 'google'
                      ? 'bg-sky-500 text-slate-950'
                      : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  Google Maps
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('atlas')}
                  className={`px-2.5 py-1 text-xs font-bold cursor-pointer transition-colors ${
                    viewMode === 'atlas'
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  Tactical Atlas
                </button>
              </div>
            </div>
          </div>

          {/* Filter + Google Map Layer Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <div className="flex flex-wrap gap-1.5">
              {(['all', 'heists', 'shops', 'life'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilter(f)}
                  className={`px-2.5 py-1 rounded text-xs font-semibold capitalize cursor-pointer ${
                    filter === f
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>

            {viewMode === 'google' && GOOGLE_MAPS_API_KEY && (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleCenterOnPlayer}
                  className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 text-[11px] font-semibold text-amber-300 flex items-center gap-1 cursor-pointer"
                >
                  <Compass className="w-3.5 h-3.5" />
                  My GPS
                </button>
                <div className="flex items-center rounded bg-slate-900 border border-slate-700 overflow-hidden">
                  <Layers className="w-3 h-3 text-slate-400 mx-1.5" />
                  {(['roadmap', 'satellite', 'hybrid', 'terrain'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setMapTypeId(mode)}
                      className={`px-2 py-1 text-[10px] font-semibold capitalize cursor-pointer ${
                        mapTypeId === mode
                          ? 'bg-sky-500 text-slate-950'
                          : 'text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {viewMode === 'google' ? (
            GOOGLE_MAPS_API_KEY ? (
              <APIProvider
                apiKey={GOOGLE_MAPS_API_KEY}
                language="en"
                region="IN"
                libraries={['marker', 'places']}
              >
                <GoogleMapInner
                  visibleLocs={visibleLocs}
                  selectedDistrict={selected}
                  playerX={playerX}
                  playerZ={playerZ}
                  characterId={characterId}
                  mapTypeId={mapTypeId}
                  focusTarget={focusTarget}
                  onTeleport={onTeleport}
                  onClose={onClose}
                />
              </APIProvider>
            ) : (
              <div className="w-full h-[300px] sm:h-[360px] md:h-[420px] rounded-xl border border-slate-700 bg-[#0b1320] flex flex-col items-center justify-center p-6 text-center">
                <MapPin className="w-8 h-8 text-amber-400 mb-2" />
                <p className="text-sm font-bold text-white">
                  Google Maps API key not configured
                </p>
                <p className="text-xs text-slate-400 mt-1 max-w-md">
                  Enable Google Maps Platform in the Settings panel to unlock the live interactive Google Map, or use the Tactical Atlas view.
                </p>
                <button
                  type="button"
                  onClick={() => setViewMode('atlas')}
                  className="mt-4 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer"
                >
                  Open Tactical Atlas
                </button>
              </div>
            )
          ) : (
            <svg
              viewBox="0 0 600 480"
              className="w-full h-[300px] sm:h-[360px] md:h-[420px] rounded-xl border border-slate-800 bg-[#08243a]"
            >
              {/* Mainland & Sahyadri Hills / Worli Harbor Peninsula */}
              <path
                d="M 28 22 L 427 22 L 427 363 L 312 363 Q 290 363 272 453 L 28 453 Z"
                fill="#1f352b"
                stroke="#3b5f4b"
                strokeWidth="2"
              />
              {/* BKC Cyber City Skyline Sector */}
              <rect
                x="87"
                y="32"
                width="315"
                height="93"
                rx="8"
                fill="#132238"
                stroke="#38bdf8"
                strokeOpacity="0.45"
                strokeWidth="1.2"
              />
              {/* West End & Bollywood Film City */}
              <rect
                x="52"
                y="138"
                width="105"
                height="194"
                rx="10"
                fill="#221938"
                stroke="#c084fc"
                strokeOpacity="0.45"
                strokeWidth="1.2"
              />
              {/* Worli Harbor & Tech Docks */}
              <rect
                x="87"
                y="363"
                width="177"
                height="89"
                rx="8"
                fill="#26221c"
                stroke="#fb923c"
                strokeOpacity="0.45"
                strokeWidth="1.2"
              />
              {/* Urban Metro Downtown Grid Area */}
              <rect x="262" y="210" width="140" height="123" rx="8" fill="#1e293b" />
              {/* Neon City Boulevard District */}
              <rect
                x="162"
                y="213"
                width="94"
                height="29"
                rx="5"
                fill="#0f172a"
                stroke="#38bdf8"
                strokeWidth="1.5"
              />
              <line
                x1="168"
                y1="227"
                x2="250"
                y2="227"
                stroke="#94a3b8"
                strokeWidth="1.2"
                strokeDasharray="5 4"
              />
              {/* Juhu Golden Beach Strip */}
              <path d="M 402 134 L 427 134 L 427 363 L 396 363 Z" fill="#b48a4e" opacity="0.65" />
              {/* Konkan Desi Village */}
              <rect x="172" y="248" width="85" height="81" rx="12" fill="#2d4f32" />
              {/* Airport Runway */}
              <rect
                x="306"
                y="165"
                width="96"
                height="17"
                rx="4"
                fill="#111827"
                stroke="#64748b"
              />
              {/* Military Base */}
              <rect
                x="187"
                y="151"
                width="60"
                height="55"
                rx="6"
                fill="#2b3626"
                stroke="#84cc16"
                strokeDasharray="4 3"
              />
              {/* Big City Highway Grid Overlay */}
              <g stroke="#64748b" strokeWidth="1.4" strokeOpacity="0.55">
                <line x1="80" y1="121" x2="405" y2="121" />
                <line x1="80" y1="57" x2="405" y2="57" />
                <line x1="150" y1="57" x2="150" y2="383" />
                <line x1="268" y1="57" x2="268" y2="213" />
                <line x1="259" y1="332" x2="259" y2="432" />
                <line x1="145" y1="383" x2="265" y2="383" />
                <line x1="80" y1="431" x2="259" y2="431" />
              </g>
              {/* Extended Railway Line */}
              <line
                x1="95"
                y1="347"
                x2="419"
                y2="347"
                stroke="#ef4444"
                strokeWidth="3"
                strokeDasharray="8 5"
              />
              {/* Bandra-Worli Sea Link Bridge */}
              <line
                x1="408"
                y1="345"
                x2="468"
                y2="393"
                stroke="#e2e8f0"
                strokeWidth="5"
              />
              {/* Mafia Island */}
              <circle
                cx="497"
                cy="412"
                r="48"
                fill="#293d33"
                stroke="#f43f5e"
                strokeWidth="2"
              />

              {/* District Labels */}
              {MAP_DISTRICTS.map((d) => {
                const p = toSvg(d.x, d.z);
                return (
                  <g
                    key={d.id}
                    onClick={() => handleSelectDistrict(d)}
                    className="cursor-pointer"
                  >
                    <circle cx={p.x} cy={p.y} r="14" fill={d.color} opacity="0.18" />
                    <text
                      x={p.x}
                      y={p.y - 10}
                      textAnchor="middle"
                      fill="#cbd5e1"
                      fontSize="9"
                      fontWeight="700"
                    >
                      {d.name.split(' ')[0].toUpperCase()}
                    </text>
                  </g>
                );
              })}

              {/* Clickable Landmark Pins */}
              {visibleLocs.map((loc) => {
                const p = toSvg(loc.x, loc.z);
                return (
                  <g
                    key={loc.id}
                    onClick={() => {
                      onTeleport(loc.x, loc.z + 7, loc.label);
                      onClose();
                    }}
                    className="cursor-pointer"
                  >
                    <circle
                      cx={p.x}
                      cy={p.y}
                      r="6.5"
                      fill={loc.color}
                      stroke="#090d14"
                      strokeWidth="2"
                    />
                    <title>{`${loc.label} (Click to Fast-Travel)`}</title>
                  </g>
                );
              })}

              {/* Clickable Street Race Start Beacons */}
              {STREET_RACES.map((race) => {
                const p = toSvg(race.hostPos[0], race.hostPos[1]);
                return (
                  <g
                    key={race.id}
                    onClick={() => {
                      onTeleport(race.hostPos[0], race.hostPos[1] + 6, race.title);
                      onClose();
                    }}
                    className="cursor-pointer"
                  >
                    <polygon
                      points={`${p.x},${p.y - 8} ${p.x + 8},${p.y} ${p.x},${p.y + 8} ${p.x - 8},${p.y}`}
                      fill="#22d3ee"
                      stroke="#090d14"
                      strokeWidth="2"
                    />
                    <title>{`Street Race: ${race.title} · 1st Prize ₹${race.rewards[0].toLocaleString()} (Click to Fast-Travel)`}</title>
                  </g>
                );
              })}

              {/* Player Marker */}
              <g>
                <circle
                  cx={playerSvg.x}
                  cy={playerSvg.y}
                  r="8"
                  fill="#fbbf24"
                  stroke="#ffffff"
                  strokeWidth="2.5"
                />
                <title>Your Current Position</title>
              </g>
            </svg>
          )}
        </div>

        {/* Right: District Explorer & Fast Travel */}
        <div className="w-full md:w-80 p-5 border-t md:border-t-0 md:border-l border-slate-800 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-bold uppercase tracking-widest text-slate-400">
                District Intelligence
              </span>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
              {MAP_DISTRICTS.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => handleSelectDistrict(d)}
                  className={`w-full text-left px-3 py-2 rounded-lg border text-xs transition-colors cursor-pointer ${
                    selected.id === d.id
                      ? 'bg-slate-800 border-amber-400 text-white'
                      : 'bg-slate-900/60 border-slate-800 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center justify-between font-bold">
                    <span>{d.name}</span>
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: d.color }}
                    />
                  </div>
                  <div className="text-[11px] text-slate-400">{d.hindiTag}</div>
                </button>
              ))}
            </div>

            <div className="mt-4 p-3.5 rounded-xl bg-slate-900 border border-slate-800">
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <MapPin className="w-4 h-4 text-amber-400" />
                {selected.name}
              </div>
              <div className="mt-2 space-y-1">
                {selected.highlights.map((h) => (
                  <div key={h} className="text-xs text-slate-300 flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                    {h}
                  </div>
                ))}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              onTeleport(selected.x, selected.z + 8, selected.name);
              onClose();
            }}
            className="mt-4 w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Navigation className="w-4 h-4" />
            Fast Travel to District
          </button>
        </div>
      </div>
    </div>
  );
};
