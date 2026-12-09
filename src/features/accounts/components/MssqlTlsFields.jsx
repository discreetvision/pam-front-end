import { useState } from "react";
import TrustedCaField from "./TrustedCaField";

export default function MssqlTlsFields({ initialMode = "public_trust" }) {
  const [mode, setMode] = useState(initialMode);

  return <div className="space-y-2 sm:col-span-2">
    <label className="block text-sm font-medium">TLS verification mode
      <select name="tlsVerificationMode" value={mode} onChange={event => setMode(event.target.value)} className="auth-input mt-2">
        <option value="custom_ca">Verify with my CA (recommended)</option>
        <option value="public_trust">Verify with public trust</option>
        <option value="no_verify">Do not verify the certificate</option>
      </select>
    </label>
    {mode === "custom_ca" && <TrustedCaField required />}
    {mode === "no_verify" && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
      Local development only. Traffic stays encrypted, but PAM cannot verify the server’s identity.
    </p>}
  </div>;
}
