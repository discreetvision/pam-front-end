export function recordingStatusLabel(archive) {
  if (!archive) return 'No video archived';
  if (archive.expired || Date.parse(archive.retainUntil) <= Date.now()) return 'Retention expired';
  return archive.canPlay || archive.canDownload ? 'Recording available' : 'Playback restricted';
}
