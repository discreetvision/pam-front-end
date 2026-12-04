import { useId, useRef, useState } from "react";
import { ShieldCheck, Upload } from "lucide-react";

export default function SshHostKeyField() {
  const id = useId();
  const field = useRef(null);
  const [error, setError] = useState("");

  async function readPublicKey(event) {
    const picker = event.currentTarget;
    const [file] = picker.files;
    if (!file) return;
    picker.value = "";
    setError("");

    try {
      if (file.size > 8192) throw new Error("Choose an OpenSSH public key file up to 8 KB.");
      const key = (await file.text()).trim();
      if (!/^(?:ssh-\S+|ecdsa-\S+) [A-Za-z0-9+/]+={0,2}(?:[ \t][^\r\n]*)?$/.test(key)) {
        throw new Error("Choose the server’s OpenSSH .pub file.");
      }
      if (field.current) field.current.value = key;
    } catch (cause) {
      setError(cause.message);
    }
  }

  return (
    <div className="min-w-0 rounded-xl border border-[#155968]/20 bg-[#155968]/[.04] p-4 sm:col-span-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label htmlFor={id} className="inline-flex items-center gap-2 text-sm font-semibold text-[#154a55]">
          <ShieldCheck size={17} aria-hidden="true" /> SSH server public host key
        </label>
        <label className="relative inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#155968]/25 bg-white px-3 py-2 text-xs font-semibold text-[#154a55] focus-within:ring-2 focus-within:ring-[#155968]">
          <Upload size={14} aria-hidden="true" /> Upload .pub
          <input type="file" accept=".pub" onChange={readPublicKey} className="sr-only" />
        </label>
      </div>
      <textarea
        ref={field}
        id={id}
        name="sshHostPublicKey"
        required
        rows={2}
        maxLength={8192}
        spellCheck={false}
        autoCapitalize="none"
        autoCorrect="off"
        aria-describedby={`${id}-help`}
        onChange={() => setError("")}
        className="auth-input mt-3 font-mono text-xs"
        placeholder="ssh-ed25519 AAAA..."
      />
      <p id={`${id}-help`} className="mt-2 text-xs text-slate-600">
        Paste or upload the verified public key, such as <code>ssh_host_ed25519_key.pub</code>.
      </p>
      {error && <p role="alert" className="mt-2 text-xs text-rose-700">{error}</p>}
    </div>
  );
}
