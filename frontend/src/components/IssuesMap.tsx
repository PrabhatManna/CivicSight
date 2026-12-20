import { useEffect, useRef, useState } from "react";
import { importLibrary, setOptions } from "@googlemaps/js-api-loader";
import L from "leaflet";
import { Info } from "lucide-react";
import { resolveMediaUrl } from "../api/client";
import { SEVERITY_COLORS, type IssueRecord } from "../types/issue";

const GOOGLE_MAPS_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || "").trim();
const DEFAULT_CENTER = { lat: 28.6139, lng: 77.209 };

const DARK_GOOGLE_MAP_STYLES: google.maps.MapTypeStyle[] = [
  { elementType: "geometry", stylers: [{ color: "#0B192B" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#07111F" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#8AA4C2" }] },
  { featureType: "administrative.locality", elementType: "labels.text.fill", stylers: [{ color: "#C7D4E2" }] },
  { featureType: "poi", elementType: "labels.text.fill", stylers: [{ color: "#6E849C" }] },
  { featureType: "poi.park", elementType: "geometry", stylers: [{ color: "#0E2235" }] },
  { featureType: "road", elementType: "geometry", stylers: [{ color: "#162B45" }] },
  { featureType: "road", elementType: "geometry.stroke", stylers: [{ color: "#0E1F33" }] },
  { featureType: "road.highway", elementType: "geometry", stylers: [{ color: "#1F3B5C" }] },
  { featureType: "road.highway", elementType: "geometry.stroke", stylers: [{ color: "#0F243B" }] },
  { featureType: "transit", elementType: "geometry", stylers: [{ color: "#12263F" }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: "#07111F" }] },
  { featureType: "water", elementType: "labels.text.fill", stylers: [{ color: "#4E6A88" }] },
];

let googleOptionsConfigured = false;

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildPopupHtml(issue: IssueRecord, isSimulatedDemo = false): string {
  const color = SEVERITY_COLORS[issue.severity] || "#14B8A6";
  const imgUrl = escapeHtml(resolveMediaUrl(issue.imageUrl));
  const category = escapeHtml(issue.category);
  const desc = escapeHtml(issue.description.slice(0, 110) + (issue.description.length > 110 ? "…" : ""));
  const area = escapeHtml(issue.areaName);
  const id = escapeHtml(issue.issueId);
  const isDemo = isSimulatedDemo || issue.issueId.startsWith("DEMO-");
  const footer = isDemo
    ? `<span style="display:inline-block;background:rgba(245,166,35,0.16);color:#FCD48B;border:1px solid rgba(245,166,35,0.4);font-size:10px;font-weight:700;padding:4px 8px;border-radius:6px;">Simulated Demo Location</span>`
    : `<a href="/issues/${encodeURIComponent(issue.issueId)}" style="display:inline-block;background:#14D8C5;color:#07111F;text-decoration:none;font-size:11px;font-weight:700;padding:6px 11px;border-radius:7px;">View Full Complaint →</a>`;
  return `
    <div style="width:225px;font-family:Inter,system-ui,sans-serif;line-height:1.38;color:#F5F7FA;background:#0B192B;">
      <img src="${imgUrl}" alt="${category}" style="width:100%;height:110px;object-fit:cover;border-radius:8px;margin-bottom:8px;background:#07111F;border:1px solid rgba(255,255,255,0.08);" />
      <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:4px;">
        <span style="font-family:'JetBrains Mono',monospace;font-size:11px;font-weight:600;color:#14D8C5;">${id}</span>
        <span style="background:${color};color:#07111F;font-size:10px;font-weight:700;padding:2px 7px;border-radius:999px;">${escapeHtml(issue.severity)}</span>
      </div>
      <div style="font-size:12px;font-weight:700;text-transform:capitalize;margin-bottom:3px;color:#F5F7FA;">${category}</div>
      <div style="font-size:11px;color:#9BAEC2;margin-bottom:6px;">${desc}</div>
      <div style="font-size:10px;color:#6E849C;margin-bottom:9px;">${area}</div>
      ${footer}
    </div>
  `;
}

export interface IssuesMapProps {
  mode: "dashboard" | "picker" | "single";
  issues?: IssueRecord[];
  selectedIssueId?: string | null;
  onSelectIssue?: (issue: IssueRecord) => void;
  pickedLocation?: { lat: number; lng: number } | null;
  onPickLocation?: (lat: number, lng: number) => void;
  focusCenter?: { lat: number; lng: number; zoom?: number } | null;
  heightClass?: string;
  isSimulatedDemo?: boolean;
}

export function IssuesMap({
  mode,
  issues = [],
  selectedIssueId = null,
  onSelectIssue,
  pickedLocation = null,
  onPickLocation,
  focusCenter = null,
  heightClass = "h-[420px]",
  isSimulatedDemo = false,
}: IssuesMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [provider, setProvider] = useState<"google" | "leaflet">(
    GOOGLE_MAPS_KEY ? "google" : "leaflet"
  );
  const [googleLoadFailed, setGoogleLoadFailed] = useState(false);

  const onSelectRef = useRef(onSelectIssue);
  const onPickRef = useRef(onPickLocation);
  onSelectRef.current = onSelectIssue;
  onPickRef.current = onPickLocation;

  const leafletMapRef = useRef<L.Map | null>(null);
  const leafletLayerRef = useRef<L.LayerGroup | null>(null);
  const leafletPinRef = useRef<L.CircleMarker | null>(null);

  const googleMapRef = useRef<google.maps.Map | null>(null);
  const googleMarkersRef = useRef<google.maps.Marker[]>([]);
  const googleInfoRef = useRef<google.maps.InfoWindow | null>(null);
  const googlePinRef = useRef<google.maps.Marker | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    let cancelled = false;

    if (provider === "google" && GOOGLE_MAPS_KEY) {
      const loadGoogle = async () => {
        try {
          if (!googleOptionsConfigured) {
            setOptions({ key: GOOGLE_MAPS_KEY, v: "weekly" });
            googleOptionsConfigured = true;
          }
          const { Map, InfoWindow } = await importLibrary("maps");
          if (cancelled || !containerRef.current) return;

          const initialCenter =
            pickedLocation ||
            (issues[0] ? { lat: issues[0].latitude, lng: issues[0].longitude } : DEFAULT_CENTER);

          const map = new Map(containerRef.current, {
            center: initialCenter,
            zoom: mode === "single" ? 16 : 12,
            mapTypeControl: false,
            streetViewControl: false,
            fullscreenControl: true,
            styles: DARK_GOOGLE_MAP_STYLES,
          });
          googleMapRef.current = map;
          googleInfoRef.current = new InfoWindow();

          if (mode === "picker") {
            map.addListener("click", (e: google.maps.MapMouseEvent) => {
              if (!e.latLng) return;
              onPickRef.current?.(e.latLng.lat(), e.latLng.lng());
            });
          }
        } catch {
          if (!cancelled) {
            setGoogleLoadFailed(true);
            setProvider("leaflet");
          }
        }
      };
      void loadGoogle();

      return () => {
        cancelled = true;
        googleMarkersRef.current.forEach((m) => m.setMap(null));
        googleMarkersRef.current = [];
        googlePinRef.current?.setMap(null);
        googlePinRef.current = null;
        googleInfoRef.current?.close();
        googleMapRef.current = null;
      };
    }

    const initialCenter =
      pickedLocation ||
      (issues[0] ? { lat: issues[0].latitude, lng: issues[0].longitude } : DEFAULT_CENTER);

    const map = L.map(el, {
      center: [initialCenter.lat, initialCenter.lng],
      zoom: mode === "single" ? 16 : 12,
      scrollWheelZoom: true,
    });

    L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
      attribution: "&copy; OpenStreetMap &copy; CARTO",
      subdomains: "abcd",
      maxZoom: 20,
    }).addTo(map);

    const layerGroup = L.layerGroup().addTo(map);
    leafletMapRef.current = map;
    leafletLayerRef.current = layerGroup;

    if (mode === "picker") {
      map.on("click", (e: L.LeafletMouseEvent) => {
        onPickRef.current?.(e.latlng.lat, e.latlng.lng);
      });
    }

    setTimeout(() => {
      if (!cancelled) map.invalidateSize();
    }, 150);

    return () => {
      cancelled = true;
      map.remove();
      leafletMapRef.current = null;
      leafletLayerRef.current = null;
      leafletPinRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [provider, mode]);

  useEffect(() => {
    if (mode === "picker") return;

    if (provider === "google" && googleMapRef.current) {
      const map = googleMapRef.current;
      googleMarkersRef.current.forEach((m) => m.setMap(null));
      googleMarkersRef.current = [];

      if (issues.length === 0) return;

      const bounds = new google.maps.LatLngBounds();
      issues.forEach((issue) => {
        const isSelected = issue.issueId === selectedIssueId;
        const marker = new google.maps.Marker({
          position: { lat: issue.latitude, lng: issue.longitude },
          map,
          title: `${issue.issueId} — ${issue.category} (${issue.severity})`,
          icon: {
            path: google.maps.SymbolPath.CIRCLE,
            scale: isSelected ? 11 : 8,
            fillColor: SEVERITY_COLORS[issue.severity] || "#14B8A6",
            fillOpacity: 0.95,
            strokeColor: "#07111F",
            strokeWeight: isSelected ? 3 : 2,
          },
          zIndex: isSelected ? 10 : 1,
        });
        marker.addListener("click", () => {
          onSelectRef.current?.(issue);
          if (mode === "dashboard" && googleInfoRef.current) {
            googleInfoRef.current.setContent(buildPopupHtml(issue, isSimulatedDemo));
            googleInfoRef.current.open({ anchor: marker, map });
          }
        });
        googleMarkersRef.current.push(marker);
        bounds.extend({ lat: issue.latitude, lng: issue.longitude });
      });

      if (issues.length === 1) {
        map.setCenter({ lat: issues[0].latitude, lng: issues[0].longitude });
        map.setZoom(mode === "single" ? 16 : 14);
      } else {
        map.fitBounds(bounds, 48);
      }
      return;
    }

    if (provider === "leaflet" && leafletMapRef.current && leafletLayerRef.current) {
      const map = leafletMapRef.current;
      const layer = leafletLayerRef.current;
      layer.clearLayers();

      if (issues.length === 0) return;

      const bounds = L.latLngBounds([]);
      issues.forEach((issue) => {
        const isSelected = issue.issueId === selectedIssueId;
        const color = SEVERITY_COLORS[issue.severity] || "#14B8A6";
        const marker = L.circleMarker([issue.latitude, issue.longitude], {
          radius: isSelected ? 11 : 8,
          fillColor: color,
          color: isSelected ? "#FFFFFF" : "#07111F",
          weight: isSelected ? 2.5 : 2,
          opacity: 1,
          fillOpacity: 0.92,
        });

        if (mode === "dashboard") {
          marker.bindPopup(buildPopupHtml(issue, isSimulatedDemo), { maxWidth: 255 });
        }
        marker.on("click", () => {
          onSelectRef.current?.(issue);
        });
        marker.addTo(layer);
        bounds.extend([issue.latitude, issue.longitude]);
      });

      if (issues.length === 1) {
        map.setView([issues[0].latitude, issues[0].longitude], mode === "single" ? 16 : 14);
      } else {
        map.fitBounds(bounds, { padding: [36, 36], maxZoom: 15 });
      }
    }
  }, [provider, mode, issues, selectedIssueId, isSimulatedDemo]);

  useEffect(() => {
    if (mode !== "picker") return;

    if (provider === "google" && googleMapRef.current) {
      const map = googleMapRef.current;
      if (!pickedLocation) {
        googlePinRef.current?.setMap(null);
        googlePinRef.current = null;
        return;
      }
      if (!googlePinRef.current) {
        googlePinRef.current = new google.maps.Marker({
          position: pickedLocation,
          map,
          title: "Selected Issue Location",
          icon: {
            path: google.maps.SymbolPath.CIRCLE,
            scale: 10,
            fillColor: "#14D8C5",
            fillOpacity: 0.95,
            strokeColor: "#F5F7FA",
            strokeWeight: 2.5,
          },
        });
      } else {
        googlePinRef.current.setPosition(pickedLocation);
      }
      map.panTo(pickedLocation);
      return;
    }

    if (provider === "leaflet" && leafletMapRef.current) {
      const map = leafletMapRef.current;
      if (!pickedLocation) {
        if (leafletPinRef.current) {
          leafletPinRef.current.remove();
          leafletPinRef.current = null;
        }
        return;
      }
      if (!leafletPinRef.current) {
        leafletPinRef.current = L.circleMarker([pickedLocation.lat, pickedLocation.lng], {
          radius: 9,
          fillColor: "#14D8C5",
          color: "#F5F7FA",
          weight: 2.5,
          fillOpacity: 0.95,
        }).addTo(map);
      } else {
        leafletPinRef.current.setLatLng([pickedLocation.lat, pickedLocation.lng]);
      }
      map.panTo([pickedLocation.lat, pickedLocation.lng]);
    }
  }, [provider, mode, pickedLocation]);

  useEffect(() => {
    if (!focusCenter) return;
    if (provider === "google" && googleMapRef.current) {
      googleMapRef.current.panTo({ lat: focusCenter.lat, lng: focusCenter.lng });
      googleMapRef.current.setZoom(focusCenter.zoom ?? 14);
    } else if (provider === "leaflet" && leafletMapRef.current) {
      leafletMapRef.current.setView([focusCenter.lat, focusCenter.lng], focusCenter.zoom ?? 14);
    }
  }, [provider, focusCenter]);

  return (
    <div className="space-y-2">
      <div
        className={`relative w-full overflow-hidden rounded-xl border border-white/[0.1] bg-[#0B192B] ${heightClass}`}
      >
        <div ref={containerRef} className="h-full w-full" />

        {mode === "dashboard" && (
          <div className="pointer-events-none absolute bottom-3 left-3 z-[400] flex items-center gap-3 rounded-lg border border-white/[0.1] bg-[#07111F]/90 px-3 py-1.5 text-[11px] font-semibold text-[#C7D4E2] shadow-lg backdrop-blur">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#EF5350]" /> High
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#F5A623]" /> Medium
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#14B8A6]" /> Low
            </span>
          </div>
        )}
      </div>

      {provider === "leaflet" && (
        <div className="flex items-start gap-1.5 text-[11px] text-[#6E849C]">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#14D8C5]" />
          <span>
            {googleLoadFailed
              ? "Google Maps could not load with the provided key; showing dark OpenStreetMap fallback."
              : "Showing dark OpenStreetMap fallback. Set VITE_GOOGLE_MAPS_API_KEY in frontend/.env to enable Google Maps JS API."}
          </span>
        </div>
      )}
    </div>
  );
}
