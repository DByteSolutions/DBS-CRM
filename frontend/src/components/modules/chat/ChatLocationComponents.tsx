'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  MapPin,
  Navigation,
  Map as MapIcon,
  Search,
  Plus,
  Minus,
  X,
  Loader2,
  AlertTriangle,
  Copy,
  Check,
} from 'lucide-react';
import type { ChatLocationPayload } from '@/lib/chatApi';
import 'leaflet/dist/leaflet.css';

// Built-in local directory of common Indian business hubs so manual search works
// without requiring any external/paid geocoding API.
const PRESET_LOCATIONS: Array<{ name: string; address: string; lat: number; lng: number }> = [
  { name: 'Sector 62, Noida', address: 'Noida, Uttar Pradesh 201309', lat: 28.6279, lng: 77.3649 },
  { name: 'Connaught Place, New Delhi', address: 'New Delhi, Delhi 110001', lat: 28.6315, lng: 77.2167 },
  { name: 'Cyber City, Gurugram', address: 'DLF Phase 2, Gurugram, Haryana 122002', lat: 28.495, lng: 77.0895 },
  { name: 'Bandra Kurla Complex, Mumbai', address: 'Mumbai, Maharashtra 400051', lat: 19.0653, lng: 72.8682 },
  { name: 'Koramangala, Bengaluru', address: 'Bengaluru, Karnataka 560034', lat: 12.9352, lng: 77.6245 },
  { name: 'HITEC City, Hyderabad', address: 'Hyderabad, Telangana 500081', lat: 17.4435, lng: 78.3772 },
  { name: 'Hinjewadi IT Park, Pune', address: 'Pune, Maharashtra 411057', lat: 18.5913, lng: 73.7389 },
  { name: 'Tidel Park, Chennai', address: 'Taramani, Chennai, Tamil Nadu 600113', lat: 12.9896, lng: 80.2485 },
];

const DEFAULT_CENTER = { lat: 28.6279, lng: 77.3649 };

interface LeafletMapViewProps {
  latitude: number;
  longitude: number;
  zoom?: number;
  interactive?: boolean;
  heightClass?: string;
  onSelectCoordinates?: (lat: number, lng: number) => void;
}

export function LeafletMapView({
  latitude,
  longitude,
  zoom = 15,
  interactive = false,
  heightClass = 'h-56',
  onSelectCoordinates,
}: LeafletMapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const markerRef = useRef<any>(null);
  const onSelectRef = useRef(onSelectCoordinates);
  onSelectRef.current = onSelectCoordinates;

  useEffect(() => {
    let mounted = true;
    let mapInstance: any = null;

    (async () => {
      if (!containerRef.current) return;
      const L = (await import('leaflet')).default;
      if (!mounted || !containerRef.current) return;

      const pinIcon = L.divIcon({
        className: 'dreambyte-map-pin',
        html: `<div style="width:28px;height:28px;border-radius:9999px 9999px 9999px 0;background:#2563eb;border:3px solid #ffffff;box-shadow:0 4px 10px rgba(37,99,235,0.45);transform:rotate(-45deg);display:flex;align-items:center;justify-content:center;"><div style="width:8px;height:8px;border-radius:9999px;background:#ffffff;transform:rotate(45deg);"></div></div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 28],
      });

      mapInstance = L.map(containerRef.current, {
        center: [latitude, longitude],
        zoom,
        zoomControl: false,
        attributionControl: true,
        dragging: interactive,
        scrollWheelZoom: interactive,
        doubleClickZoom: interactive,
        boxZoom: interactive,
        keyboard: interactive,
      });

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19,
      }).addTo(mapInstance);

      const marker = L.marker([latitude, longitude], {
        icon: pinIcon,
        draggable: interactive,
      }).addTo(mapInstance);

      if (interactive) {
        mapInstance.on('click', (e: any) => {
          const { lat, lng } = e.latlng;
          marker.setLatLng([lat, lng]);
          onSelectRef.current?.(Number(lat.toFixed(6)), Number(lng.toFixed(6)));
        });

        marker.on('dragend', () => {
          const pos = marker.getLatLng();
          onSelectRef.current?.(Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)));
        });
      }

      mapRef.current = mapInstance;
      markerRef.current = marker;
    })();

    return () => {
      mounted = false;
      if (mapInstance) {
        mapInstance.remove();
      }
      mapRef.current = null;
      markerRef.current = null;
    };
  }, [interactive]);

  useEffect(() => {
    if (mapRef.current && markerRef.current) {
      markerRef.current.setLatLng([latitude, longitude]);
      mapRef.current.setView([latitude, longitude], mapRef.current.getZoom() || zoom, {
        animate: true,
      });
    }
  }, [latitude, longitude, zoom]);

  const handleZoomIn = () => {
    mapRef.current?.zoomIn();
  };

  const handleZoomOut = () => {
    mapRef.current?.zoomOut();
  };

  return (
    <div className={`relative w-full ${heightClass} rounded-xl overflow-hidden border border-slate-200 bg-slate-100`}>
      <div ref={containerRef} className="w-full h-full z-0" />
      {interactive && (
        <div className="absolute right-2.5 bottom-7 z-[400] flex flex-col gap-1">
          <button
            type="button"
            onClick={handleZoomIn}
            title="Zoom In"
            className="w-7 h-7 rounded-lg bg-white border border-slate-200 shadow-sm flex items-center justify-center text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleZoomOut}
            title="Zoom Out"
            className="w-7 h-7 rounded-lg bg-white border border-slate-200 shadow-sm flex items-center justify-center text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Share Current Location Modal
// ---------------------------------------------------------------------------
interface ShareCurrentLocationModalProps {
  open: boolean;
  onClose: () => void;
  onSwitchToManual: () => void;
  onSendLocation: (loc: ChatLocationPayload, clientRequestId: string) => Promise<void>;
}

export function ShareCurrentLocationModal({
  open,
  onClose,
  onSwitchToManual,
  onSendLocation,
}: ShareCurrentLocationModalProps) {
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [coords, setCoords] = useState<{ lat: number; lng: number; accuracy?: number } | null>(null);
  const [label, setLabel] = useState('Current Location');
  const clientRequestIdRef = useRef<string>('');

  const requestCurrentPosition = () => {
    setErrorMsg(null);
    setCoords(null);
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setErrorMsg(
        'Current location is unavailable in this browser. You can still choose a location on the map.'
      );
      return;
    }

    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLoading(false);
        setCoords({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
          accuracy: pos.coords.accuracy ? Math.round(pos.coords.accuracy) : undefined,
        });
        clientRequestIdRef.current = `loc_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      },
      (err) => {
        setLoading(false);
        if (err.code === err.PERMISSION_DENIED) {
          setErrorMsg('Location access was denied. You can choose a location manually instead.');
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          setErrorMsg('Your current location could not be determined.');
        } else if (err.code === err.TIMEOUT) {
          setErrorMsg('Location lookup timed out. Please try again or select a location manually.');
        } else {
          setErrorMsg('Your current location could not be determined.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  useEffect(() => {
    if (open) {
      setLabel('Current Location');
      requestCurrentPosition();
    } else {
      setCoords(null);
      setErrorMsg(null);
      setLoading(false);
      setSending(false);
    }
  }, [open]);

  if (!open) return null;

  const handleConfirmSend = async () => {
    if (!coords || sending) return;
    try {
      setSending(true);
      setErrorMsg(null);
      await onSendLocation(
        {
          latitude: coords.lat,
          longitude: coords.lng,
          accuracyMeters: coords.accuracy,
          label: label.trim() || 'Current Location',
          locationKind: 'CURRENT',
        },
        clientRequestIdRef.current || `loc_${Date.now()}`
      );
      onClose();
    } catch {
      setErrorMsg('Unable to share this location. Please try again.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-blue-600" />
            <h3 className="text-sm font-bold text-slate-900">Share Current Location</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {loading && (
            <div className="h-48 rounded-xl border border-slate-200 bg-slate-50 flex flex-col items-center justify-center gap-2 text-xs text-slate-500">
              <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
              <span>Detecting your current location...</span>
            </div>
          )}

          {errorMsg && !loading && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 space-y-2.5">
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={requestCurrentPosition}
                  className="px-3 py-1.5 rounded-lg bg-white border border-amber-300 text-amber-900 font-semibold hover:bg-amber-100 cursor-pointer"
                >
                  Try Again
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onSwitchToManual();
                  }}
                  className="px-3 py-1.5 rounded-lg bg-blue-600 text-white font-semibold hover:bg-blue-700 cursor-pointer"
                >
                  Choose Location on Map
                </button>
              </div>
            </div>
          )}

          {coords && !loading && (
            <>
              <LeafletMapView
                latitude={coords.lat}
                longitude={coords.lng}
                zoom={16}
                interactive={false}
                heightClass="h-48"
              />

              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2">
                    <MapPin className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                    <div className="text-xs">
                      <div className="font-semibold text-slate-900">Current Location</div>
                      <div className="text-slate-500 font-mono text-[11px]">
                        {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}
                      </div>
                      {coords.accuracy !== undefined && (
                        <div className="text-[11px] text-slate-500">
                          Accuracy: ~ {coords.accuracy} m
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Optional label
                  </label>
                  <input
                    type="text"
                    value={label}
                    onChange={(e) => setLabel(e.target.value)}
                    maxLength={120}
                    placeholder="e.g. Client Site, Noida Office..."
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-800 outline-none focus:border-blue-400"
                  />
                </div>
              </div>

              <p className="text-[11px] text-slate-500">
                This sends your one-time location to authorized participants in this conversation.
              </p>
            </>
          )}
        </div>

        <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!coords || loading || sending}
            onClick={handleConfirmSend}
            className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
          >
            {sending ? 'Sending...' : 'Send Location'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Choose Location on Map Modal
// ---------------------------------------------------------------------------
interface ChooseLocationMapModalProps {
  open: boolean;
  onClose: () => void;
  onSendLocation: (loc: ChatLocationPayload, clientRequestId: string) => Promise<void>;
}

export function ChooseLocationMapModal({
  open,
  onClose,
  onSendLocation,
}: ChooseLocationMapModalProps) {
  const [selectedLat, setSelectedLat] = useState(DEFAULT_CENTER.lat);
  const [selectedLng, setSelectedLng] = useState(DEFAULT_CENTER.lng);
  const [searchQuery, setSearchQuery] = useState('');
  const [label, setLabel] = useState('Selected location');
  const [address, setAddress] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const clientRequestIdRef = useRef<string>('');

  useEffect(() => {
    if (open) {
      setSelectedLat(DEFAULT_CENTER.lat);
      setSelectedLng(DEFAULT_CENTER.lng);
      setSearchQuery('');
      setLabel('Selected location');
      setAddress('');
      setErrorMsg(null);
      setSending(false);
      clientRequestIdRef.current = `loc_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    }
  }, [open]);

  const filteredPresets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return PRESET_LOCATIONS.filter(
      (p) => p.name.toLowerCase().includes(q) || p.address.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  if (!open) return null;

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const coordMatch = searchQuery
      .trim()
      .match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
    if (coordMatch) {
      const lat = Number(coordMatch[1]);
      const lng = Number(coordMatch[2]);
      if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
        setSelectedLat(Number(lat.toFixed(6)));
        setSelectedLng(Number(lng.toFixed(6)));
        setLabel('Pinned location');
        setAddress('');
        return;
      }
    }
    if (filteredPresets.length > 0) {
      const first = filteredPresets[0];
      setSelectedLat(first.lat);
      setSelectedLng(first.lng);
      setLabel(first.name);
      setAddress(first.address);
    }
  };

  const handleConfirmSend = async () => {
    if (sending) return;
    try {
      setSending(true);
      setErrorMsg(null);
      await onSendLocation(
        {
          latitude: selectedLat,
          longitude: selectedLng,
          label: label.trim() || 'Selected location',
          address: address.trim() || undefined,
          locationKind: 'SELECTED',
        },
        clientRequestIdRef.current || `loc_${Date.now()}`
      );
      onClose();
    } catch {
      setErrorMsg('Unable to share this location. Please try again.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MapIcon className="w-4 h-4 text-blue-600" />
            <h3 className="text-sm font-bold text-slate-900">Choose Location</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3">
          {/* Local Search / Coordinate Jump */}
          <form onSubmit={handleSearchSubmit} className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search hub (e.g. Sector 62, BKC) or enter lat, lng..."
              className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 outline-none focus:border-blue-400"
            />
            {filteredPresets.length > 0 && (
              <div className="absolute left-0 right-0 top-10 bg-white border border-slate-200 rounded-xl shadow-lg z-[500] max-h-40 overflow-y-auto py-1">
                {filteredPresets.map((p) => (
                  <button
                    key={p.name}
                    type="button"
                    onClick={() => {
                      setSelectedLat(p.lat);
                      setSelectedLng(p.lng);
                      setLabel(p.name);
                      setAddress(p.address);
                      setSearchQuery('');
                    }}
                    className="w-full px-3 py-2 text-left hover:bg-blue-50 flex items-center justify-between text-xs cursor-pointer"
                  >
                    <div>
                      <div className="font-semibold text-slate-900">{p.name}</div>
                      <div className="text-[11px] text-slate-500">{p.address}</div>
                    </div>
                    <MapPin className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                  </button>
                ))}
              </div>
            )}
          </form>

          <LeafletMapView
            latitude={selectedLat}
            longitude={selectedLng}
            zoom={14}
            interactive={true}
            heightClass="h-60"
            onSelectCoordinates={(lat, lng) => {
              setSelectedLat(lat);
              setSelectedLng(lng);
            }}
          />

          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-700">Selected Coordinates</span>
              <span className="font-mono text-[11px] text-blue-700 bg-blue-50 px-2 py-0.5 rounded">
                {selectedLat.toFixed(5)}, {selectedLng.toFixed(5)}
              </span>
            </div>
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              maxLength={120}
              placeholder="Location name or note..."
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-800 outline-none focus:border-blue-400"
            />
            <p className="text-[10px] text-slate-400">
              Click anywhere on the map or drag the blue pin to adjust the location.
            </p>
          </div>

          {errorMsg && (
            <div className="text-xs text-rose-600 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
              {errorMsg}
            </div>
          )}
        </div>

        <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={sending}
            onClick={handleConfirmSend}
            className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
          >
            {sending ? 'Sending...' : 'Send Location'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// View Shared Location Modal
// ---------------------------------------------------------------------------
interface ViewLocationModalProps {
  location: (ChatLocationPayload & { senderName?: string; sentAt?: string }) | null;
  onClose: () => void;
}

export function ViewLocationModal({ location, onClose }: ViewLocationModalProps) {
  const [copied, setCopied] = useState(false);
  if (!location) return null;

  const coordStr = `${location.latitude.toFixed(6)}, ${location.longitude.toFixed(6)}`;
  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
    `${location.latitude},${location.longitude}`
  )}`;

  const handleCopy = () => {
    navigator.clipboard?.writeText(coordStr).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-blue-600" />
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {location.label || 'Shared Location'}
              </h3>
              {location.senderName && (
                <p className="text-[11px] text-slate-500">Shared by {location.senderName}</p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3">
          <LeafletMapView
            latitude={location.latitude}
            longitude={location.longitude}
            zoom={16}
            interactive={true}
            heightClass="h-64"
          />

          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 flex items-center justify-between gap-2">
            <div className="text-xs">
              {location.address && <div className="text-slate-700 font-medium">{location.address}</div>}
              <div className="font-mono text-[11px] text-slate-600">{coordStr}</div>
              {location.accuracyMeters !== undefined && location.accuracyMeters !== null && (
                <div className="text-[11px] text-slate-400">
                  Accuracy: ~ {location.accuracyMeters} m
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 flex items-center gap-1 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
        </div>

        <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Close
          </button>
          <a
            href={directionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Navigation className="w-3.5 h-3.5" />
            <span>Directions</span>
          </a>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Shared Location Chat Message Card
// ---------------------------------------------------------------------------
function latLngToTile(lat: number, lng: number, zoom: number) {
  const n = Math.pow(2, zoom);
  const x = Math.floor(((lng + 180) / 360) * n);
  const latRad = (lat * Math.PI) / 180;
  const y = Math.floor(
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n
  );
  return { x, y };
}

interface SharedLocationCardProps {
  location: ChatLocationPayload;
  onViewMap: () => void;
}

export function SharedLocationCard({ location, onViewMap }: SharedLocationCardProps) {
  const zoom = 15;
  const tile = latLngToTile(location.latitude, location.longitude, zoom);
  const tileUrl = `https://tile.openstreetmap.org/${zoom}/${tile.x}/${tile.y}.png`;
  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
    `${location.latitude},${location.longitude}`
  )}`;

  return (
    <div className="mt-1 w-64 sm:w-72 rounded-xl bg-white border border-slate-200 overflow-hidden shadow-2xs">
      <button
        type="button"
        onClick={onViewMap}
        className="relative w-full h-28 bg-slate-100 block overflow-hidden cursor-pointer group"
        title="Click to view interactive map"
      >
        {/* Lightweight OSM tile preview with pin overlay */}
        <img
          src={tileUrl}
          alt="Map preview"
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
          loading="lazy"
        />
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="w-8 h-8 rounded-full bg-blue-600/20 flex items-center justify-center">
            <MapPin className="w-5 h-5 text-blue-600 fill-blue-600 drop-shadow" />
          </div>
        </div>
        <span className="absolute bottom-1 right-1.5 text-[9px] bg-white/85 px-1.5 py-0.5 rounded text-slate-600">
          © OpenStreetMap
        </span>
      </button>

      <div className="p-2.5 space-y-2">
        <div className="flex items-start gap-2">
          <MapPin className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
          <div className="min-w-0">
            <div className="text-xs font-bold text-slate-900">Shared Location</div>
            {location.label && (
              <div className="text-[11px] text-slate-700 truncate">{location.label}</div>
            )}
            {location.address && (
              <div className="text-[10px] text-slate-500 truncate">{location.address}</div>
            )}
            <div className="text-[10px] font-mono text-slate-400">
              {location.latitude.toFixed(5)}, {location.longitude.toFixed(5)}
              {location.accuracyMeters ? ` • ~${location.accuracyMeters}m` : ''}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1.5 pt-1">
          <button
            type="button"
            onClick={onViewMap}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-semibold text-slate-700 flex items-center justify-center gap-1 cursor-pointer"
          >
            <MapIcon className="w-3.5 h-3.5 text-slate-600" />
            <span>View Map</span>
          </button>
          <a
            href={directionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-200 text-[11px] font-semibold text-slate-700 hover:text-blue-700 flex items-center justify-center gap-1"
          >
            <Navigation className="w-3.5 h-3.5" />
            <span>Directions</span>
          </a>
        </div>
      </div>
    </div>
  );
}
