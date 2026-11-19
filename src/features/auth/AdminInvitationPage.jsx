import { useEffect, useState } from "react";
import { CheckCircle2, KeyRound, ShieldCheck } from "lucide-react";
import { adminAuthApi } from "./adminAuthApi";

export function AdminInvitationPage({ token }) {
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (token && window.location.search.includes("token=")) window.history.replaceState({}, "", "/admin/invitation");
  }, [token]);

  async function submit(event) {
    event.preventDefault(); setError("");
    if (password !== confirmation) { setError("Passwords do not match."); return; }
    setBusy(true);
    try {
      await adminAuthApi.acceptAdminInvitation(token, password);
      setDone(true);
      window.history.replaceState({}, "", "/");
    } catch (cause) { setError(cause.message || "Unable to accept this invitation."); }
    finally { setBusy(false); }
  }

  return <main className="auth-shell min-h-screen px-4 py-12"><section className="mx-auto w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-xl shadow-slate-900/5 sm:p-9"><div className="mb-7 flex items-center gap-3"><span className="grid size-11 place-items-center rounded-xl bg-[#e6f2f4] text-[#155968]"><ShieldCheck size={22}/></span><div><p className="font-bold text-slate-900">KubernesisPam</p><p className="text-xs text-slate-500">Administrator invitation</p></div></div>
    {done ? <div className="text-center"><CheckCircle2 className="mx-auto text-emerald-600" size={42}/><h1 className="mt-4 text-xl font-semibold text-slate-900">Invitation accepted</h1><p className="mt-2 text-sm leading-6 text-slate-600">Your password is set. Continue to sign in and enroll multi-factor authentication.</p><a href="/" className="mt-6 inline-flex min-h-11 items-center justify-center rounded-lg bg-[#155968] px-5 text-sm font-semibold text-white">Continue to sign in</a></div> : <><h1 className="text-xl font-semibold text-slate-900">Set your administrator password</h1><p className="mt-2 text-sm leading-6 text-slate-500">Choose a unique password with at least 12 characters. This invitation can only be used once.</p>
      {!token && <p role="alert" className="mt-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-800">This invitation link is missing its token.</p>}
      <form onSubmit={submit} className="mt-6 space-y-4"><label className="block text-sm font-medium text-slate-700">New password<input autoComplete="new-password" required minLength={12} maxLength={128} type="password" value={password} onChange={(event) => setPassword(event.target.value)} className="auth-input mt-2" placeholder="At least 12 characters"/></label><label className="block text-sm font-medium text-slate-700">Confirm password<input autoComplete="new-password" required minLength={12} maxLength={128} type="password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} className="auth-input mt-2" placeholder="Enter password again"/></label>{error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}<button disabled={busy || !token} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#155968] px-4 text-sm font-semibold text-white hover:bg-[#124b59] disabled:opacity-50"><KeyRound size={16}/>{busy ? "Setting password…" : "Accept invitation"}</button></form></>}
  </section></main>;
}
