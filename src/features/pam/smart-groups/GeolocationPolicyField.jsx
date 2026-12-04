import { useState } from "react";
import { LocateFixed } from "lucide-react";
import { getCurrentLocation } from "../../workspace/browserLocation";

export default function GeolocationPolicyField({ value, onChange }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function captureCenter() {
    setBusy(true);
    setError("");
    try {
      const { latitude, longitude, accuracyMeters } = await getCurrentLocation();
      onChange({ ...value, latitude, longitude, accuracyMeters });
    } catch (cause) {
      setError(cause.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <label className="sg-check">
        <input type="checkbox" checked={!!value} disabled={busy} onChange={event => {
          setError("");
          onChange(event.target.checked ? { latitude: null, longitude: null, accuracyMeters: null, radiusKm: 10 } : null);
        }} />
        <span>Geolocation policy</span>
      </label>
      {value && (
        <div className="ml-6 mt-2 min-w-0 space-y-2 border-l border-[#155968]/20 pl-3">
          <div className="flex flex-wrap items-end gap-3">
            <button type="button" className="rw-action min-h-[38px] justify-center" onClick={captureCenter} disabled={busy}>
              <LocateFixed size={16} aria-hidden="true" /> {busy ? "Getting location…" : "Use current location"}
            </button>
            <label className="sg-field w-32 max-w-full">
              <span>Allowed radius (km)</span>
              <input type="number" min="0.01" max="1000" step="any" required disabled={busy} value={value.radiusKm ?? ""}
                onChange={event => onChange({ ...value, radiusKm: event.target.value === "" ? null : Number(event.target.value) })} />
            </label>
          </div>
          {Number.isFinite(value.latitude) && <p className="break-words text-xs text-slate-600" role="status">
            {value.latitude.toFixed(6)}, {value.longitude.toFixed(6)} · Accuracy ±{Math.round(value.accuracyMeters)} m
          </p>}
          {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
        </div>
      )}
    </div>
  );
}
