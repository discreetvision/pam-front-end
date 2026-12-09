import { useState } from 'react';
import { Download } from 'lucide-react';
import ConnectionRecordingDialog from '../pam/connections/ConnectionRecordingDialog';

export default function RecordingDownloadAction({ session, role, token, asset }) {
  const [open, setOpen] = useState(false);
  const archive = session.recordingArchive;
  if (!archive?.canDownload) return null;
  return <>
    <button type="button" className="rw-action" onClick={() => setOpen(true)}><Download size={14} aria-hidden="true"/> Download video</button>
    {open && <ConnectionRecordingDialog token={token} role={role}
      recording={{ id: session.id, action: 'download', format: archive.format, asset }} onClose={() => setOpen(false)} />}
  </>;
}
