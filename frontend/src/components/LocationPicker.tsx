import { useState, type ReactNode } from "react";
import { Crosshair, Loader2, MapPin } from "lucide-react";

export interface LocationValue {
  latitude: string;
  longitude: string;
  areaName: string;
}

export function LocationPicker({
  value,
  onChange,
  mapSlot,
}: {
  value: LocationValue;
  onChange: (next: LocationValue) => void;
  mapSlot?: ReactNode;
}) {
  const [locating, setLocating] = useState(false);
  const [geoMessage, setGeoMessage] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const handleDetectGps = () => {
    setGeoMessage(null);
    if (!navigator.geolocation) {
      setGeoMessage({
        type: "err",
        text: "Geolocation is not supported by this browser. Enter coordinates manually below.",
      });
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onChange({
          ...value,
          latitude: pos.coords.latitude.toFixed(6),
          longitude: pos.coords.longitude.toFixed(6),
        });
        setGeoMessage({
          type: "ok",
          text: `GPS locked (±${Math.round(pos.coords.accuracy)}m accuracy).`,
        });
        setLocating(false);
      },
      (err) => {
        const msg =
          err.code === err.PERMISSION_DENIED
            ? "Location permission denied. Please enter coordinates manually or pick on the map."
            : "Could not detect GPS signal. Please enter coordinates manually or pick on the map.";
        setGeoMessage({ type: "err", text: msg });
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#F5F7FA]">
          <MapPin className="h-4 w-4 text-[#14D8C5]" />
          Issue Location
          <span className="text-xs font-normal text-[#EF5350]">*required</span>
        </div>
        <button
          type="button"
          onClick={handleDetectGps}
          disabled={locating}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#39A9FF]/35 bg-[#39A9FF]/12 px-3.5 py-1.5 text-xs font-semibold text-[#7DC7FF] transition-colors hover:bg-[#39A9FF]/20 disabled:opacity-60"
        >
          {locating ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Crosshair className="h-3.5 w-3.5" />
          )}
          {locating ? "Detecting GPS..." : "Detect My GPS"}
        </button>
      </div>

      {geoMessage && (
        <p
          className={`rounded-lg px-3 py-2 text-xs font-medium ${
            geoMessage.type === "ok"
              ? "border border-[#14D8C5]/30 bg-[#14D8C5]/10 text-[#5EEAD4]"
              : "border border-[#F5A623]/30 bg-[#F5A623]/10 text-[#FCD48B]"
          }`}
        >
          {geoMessage.text}
        </p>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="lat-input" className="mb-1 block text-xs font-medium text-[#9BAEC2]">
            Latitude (-90 to 90)
          </label>
          <input
            id="lat-input"
            type="number"
            step="any"
            value={value.latitude}
            onChange={(e) => onChange({ ...value, latitude: e.target.value })}
            placeholder="e.g. 28.613939"
            className="w-full rounded-xl border border-white/[0.12] bg-[#0B192B] px-3 py-2 font-mono text-sm text-[#F5F7FA] placeholder:text-[#6E849C] transition-colors focus:border-[#14D8C5] focus:outline-none focus:ring-2 focus:ring-[#14D8C5]/20"
          />
        </div>
        <div>
          <label htmlFor="lng-input" className="mb-1 block text-xs font-medium text-[#9BAEC2]">
            Longitude (-180 to 180)
          </label>
          <input
            id="lng-input"
            type="number"
            step="any"
            value={value.longitude}
            onChange={(e) => onChange({ ...value, longitude: e.target.value })}
            placeholder="e.g. 77.209021"
            className="w-full rounded-xl border border-white/[0.12] bg-[#0B192B] px-3 py-2 font-mono text-sm text-[#F5F7FA] placeholder:text-[#6E849C] transition-colors focus:border-[#14D8C5] focus:outline-none focus:ring-2 focus:ring-[#14D8C5]/20"
          />
        </div>
      </div>

      <div>
        <label htmlFor="area-input" className="mb-1 block text-xs font-medium text-[#9BAEC2]">
          Area / Ward / Landmark
        </label>
        <input
          id="area-input"
          type="text"
          value={value.areaName}
          onChange={(e) => onChange({ ...value, areaName: e.target.value })}
          placeholder="e.g. MG Road Sector 14, Near Metro Gate 2"
          className="w-full rounded-xl border border-white/[0.12] bg-[#0B192B] px-3 py-2 text-sm text-[#F5F7FA] placeholder:text-[#6E849C] transition-colors focus:border-[#14D8C5] focus:outline-none focus:ring-2 focus:ring-[#14D8C5]/20"
        />
      </div>

      {mapSlot}

      <p className="text-[11px] text-[#6E849C]">
        Coordinates come strictly from your browser GPS or manual selection — Gemini never invents locations from images.
      </p>
    </div>
  );
}
