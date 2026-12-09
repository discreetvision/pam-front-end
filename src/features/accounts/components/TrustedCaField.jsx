import { useRef, useState } from "react";

export default function TrustedCaField({ name = "trustedCa", required = false }) {
  const input = useRef(null);
  const [error, setError] = useState("");

  async function upload(event) {
    const picker = event.currentTarget;
    const [file] = picker.files;
    if (!file) return;
    setError("");
    try {
      if (file.size > 16384) throw new Error("Choose a PEM file up to 16 KB.");
      const pem = (await file.text()).trim();
      if (!pem.startsWith("-----BEGIN CERTIFICATE-----")) throw new Error("Choose a PEM certificate.");
      if (input.current) input.current.value = pem;
    } catch (cause) {
      if (input.current) input.current.value = "";
      setError(cause.message);
    } finally {
      picker.value = "";
    }
  }

  return <div className="min-w-0 sm:col-span-2">
    <label className="block text-sm font-medium">Trusted CA certificate{required ? "" : " (optional)"}
      <textarea ref={input} name={name} required={required} rows={3} maxLength={16384} spellCheck={false} className="auth-input mt-2 font-mono text-xs" placeholder="Paste a PEM certificate or choose a file below" />
    </label>
    <label className="mt-2 block text-xs text-slate-600">Upload PEM
      <input type="file" accept=".pem,.crt,.cer" onChange={upload} className="ml-2 max-w-full text-xs" />
    </label>
    {error && <p role="alert" className="mt-1 text-xs text-rose-800">{error}</p>}
  </div>;
}
