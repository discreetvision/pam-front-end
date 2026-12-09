export function RequestLocationNotice() {
  return <p className="text-xs">Submitting shares your current location and accuracy with authorized request reviewers.</p>;
}

export default function RequestLocation({ location }) {
  if (!location) return null;

  return <dl className="grid gap-2 rounded-lg border border-[var(--app-border)] p-3 text-xs sm:grid-cols-3" aria-label="Location shared with request">
    <div><dt>Latitude</dt><dd className="font-medium tabular-nums">{location.latitude.toFixed(6)}</dd></div>
    <div><dt>Longitude</dt><dd className="font-medium tabular-nums">{location.longitude.toFixed(6)}</dd></div>
    <div><dt>Accuracy</dt><dd className="font-medium tabular-nums">±{Number(location.accuracyMeters.toFixed(1))} m</dd></div>
  </dl>;
}
