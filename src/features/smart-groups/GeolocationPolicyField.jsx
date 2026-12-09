import { useId, useState } from "react";
import { LoaderCircle, LocateFixed, MapPin } from "lucide-react";
import { getCurrentLocation } from "../session-access/browserLocation";

export default function GeolocationPolicyField({ value, onChange, locating, onLocating, validationError }) {
  const helpId = useId();
  const [captureError, setCaptureError] = useState("");
  const [captured, setCaptured] = useState(false);

  async function captureCenter() {
    onLocating(true);
    setCaptureError("");
    setCaptured(false);
    try {
      const { latitude, longitude, accuracyMeters } = await getCurrentLocation();
      onChange({ ...value, latitude, longitude, accuracyMeters });
      setCaptured(true);
    } catch (cause) {
      setCaptureError(cause.message);
    } finally {
      onLocating(false);
    }
  }

  function update(key, rawValue) {
    setCaptured(false);
    setCaptureError("");
    onChange({ ...value, [key]: rawValue === "" ? undefined : Number(rawValue) });
  }

  return (
    <div>
      <label className="sg-check items-start">
        <input type="checkbox" checked={Boolean(value)} disabled={locating} onChange={event => {
          setCaptureError("");
          setCaptured(false);
          onChange(event.target.checked ? { radiusKm: 10 } : null);
        }} />
        <span>Location restriction<small>Allow connections within a radius of a specified point.</small></span>
      </label>
      {value && (
        <fieldset className="mt-3 min-w-0 space-y-3 border-y border-slate-200 py-3" disabled={locating}
          aria-describedby={helpId}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="inline-flex items-center gap-2 text-sm font-semibold">
              <MapPin size={16} aria-hidden="true" /> Allowed location
            </p>
            <button type="button" className="rw-action min-h-[38px]" onClick={captureCenter}>
              {locating ? <LoaderCircle size={16} className="animate-spin" aria-hidden="true" /> : <LocateFixed size={16} aria-hidden="true" />}
              {locating ? "Getting location…" : "Use current location"}
            </button>
          </div>
          <div className="sg-field-pair">
            <label className="sg-field">
              <span>Latitude</span>
              <input type="number" min={-90} max={90} step="any" required placeholder="e.g. 28.5495"
                value={value.latitude ?? ""} onChange={event => update("latitude", event.target.value)} />
            </label>
            <label className="sg-field">
              <span>Longitude</span>
              <input type="number" min={-180} max={180} step="any" required placeholder="e.g. 77.2502"
                value={value.longitude ?? ""} onChange={event => update("longitude", event.target.value)} />
            </label>
            <label className="sg-field">
              <span>Accuracy (meters) <span className="font-normal text-slate-500">· Optional</span></span>
              <input type="number" min={0} max={100000} step="any" placeholder="e.g. 25"
                value={value.accuracyMeters ?? ""} onChange={event => update("accuracyMeters", event.target.value)} />
            </label>
            <label className="sg-field">
              <span>Allowed radius (km)</span>
              <input type="number" min={0.01} max={1000} step="any" required
                value={value.radiusKm ?? ""} onChange={event => update("radiusKm", event.target.value)} />
            </label>
          </div>
          <p id={helpId} className="text-xs text-slate-600">
            Enter decimal coordinates or use your current location. Leave accuracy blank to apply no extra margin for the center point.
          </p>
          {captured && <p className="text-xs text-teal-800" role="status">Location filled in. You can edit any value.</p>}
          {(captureError || validationError) && <p role="alert" className="text-sm text-rose-700">{captureError || validationError}</p>}
        </fieldset>
      )}
    </div>
  );
}
