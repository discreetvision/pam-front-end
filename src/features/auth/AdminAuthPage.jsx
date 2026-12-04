import { useEffect, useState } from "react";
import ProductBrand from "../../components/ProductBrand";
import SolutionFooter from "../../components/SolutionFooter";
import { ArrowLeft, CheckCircle2, Copy, Eye, EyeOff, KeyRound, LockKeyhole, QrCode, ShieldCheck, Smartphone } from "lucide-react";
import { adminAuthApi } from "./adminAuthApi";


const initial = { email: "", password: "", name: "" };

export function AdminAuthPage({ onAuthenticated, onUserVerification, initialError = "", initialMessage = "" }) {
  const [view, setView] = useState("login");
  const [credentials, setCredentials] = useState(initial);
  const [showPassword, setShowPassword] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [challenge, setChallenge] = useState(null);
  const [methods, setMethods] = useState([]);
  const [method, setMethod] = useState("google_authenticator");
  const [enrollmentMethod, setEnrollmentMethod] = useState("google_authenticator");
  const [code, setCode] = useState("");
  const [enrollmentToken, setEnrollmentToken] = useState("");
  const [enrollment, setEnrollment] = useState(null);
  const [recoveryCodes, setRecoveryCodes] = useState([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(initialMessage);
  const [error, setError] = useState(initialError);

  useEffect(() => {
    setError(initialError);
    setMessage(initialMessage);
  }, [initialError, initialMessage]);

  const update = (field) => (event) => setCredentials((value) => ({ ...value, [field]: event.target.value }));
  const feedback = () => { setError(""); setMessage(""); };
  const fail = (cause) => setError(cause?.message || "Unable to complete this request.");

  async function beginEnrollment(token, selectedMethod = enrollmentMethod) {
    setBusy(true); feedback(); setCode("");
    try {
      const data = await adminAuthApi.beginTotpEnrollment(token, selectedMethod);
      if (selectedMethod !== "email" && (!data.secret || !data.qrCodeDataUrl || !data.otpauthUrl)) throw new Error("Authenticator setup could not be loaded. Please sign in and try again.");
      setEnrollment({ ...data, token, method: selectedMethod });
      setView("enroll");
      setMessage(selectedMethod === "email" ? "Enter the code sent to your email address." : "Scan this code with your authenticator app, then enter the current 6-digit code.");
    } catch (cause) { setEnrollment(null); setView("login"); fail(cause); }
    finally { setBusy(false); }
  }

  async function handleLogin(event) {
    event.preventDefault(); feedback();
    const replacingPassword = view === "leadPassword";
    if (replacingPassword && newPassword !== confirmPassword) {
      setError("The new passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      const result = await adminAuthApi.signIn({
        email: credentials.email, password: credentials.password,
        newPassword: replacingPassword ? newPassword : undefined,
      });
      if (result.requiresLeadPasswordChange) {
        setView("leadPassword");
        return;
      }
      setCredentials(value => ({ ...value, password: "" }));
      setNewPassword("");
      setConfirmPassword("");
      if (result.setupToken) {
        onUserVerification(result);
        return;
      }
      if (result.enrollmentRequired && result.enrollmentToken) {
        setEnrollmentToken(result.enrollmentToken);
        setView("chooseMfa");
        if (replacingPassword) setMessage("Password saved. Choose your two-factor authentication method.");
        return;
      }
      if (!result.challengeId || !result.mfaMethods?.length) throw new Error(result.message || "The server returned an invalid sign-in response.");
      setChallenge(result.challengeId); setMethods(result.mfaMethods); setMethod(result.mfaMethods[0]); setCode(""); setView("verify");
      setMessage(result.mfaMethods[0] === "email" ? "A sign-in code was sent to your registered email address." : "Enter a fresh code from your enrolled authenticator app.");
    } catch (cause) { fail(cause); }
    finally { setBusy(false); }
  }

  async function handleVerify(event) {
    event.preventDefault(); feedback();
    const valid = method === "recovery" ? /^(?:[A-Fa-f0-9]{32}|(?:[A-Fa-f0-9]{8}-){3}[A-Fa-f0-9]{8})$/.test(code) : /^\d{6}$/.test(code);
    if (!valid) { setError(method === "recovery" ? "Enter one of your recovery codes." : "Enter the 6-digit verification code."); return; }
    setBusy(true);
    try {
      const result = await adminAuthApi.verifyMfa({ challengeId: challenge, method, code });
      onAuthenticated({ token: result.accessToken, admin: result.admin, expiresIn: result.expiresIn });
    } catch (cause) { fail(cause); }
    finally { setBusy(false); }
  }

  async function handleBootstrap(event) {
    event.preventDefault(); feedback(); setBusy(true);
    try {
      const result = await adminAuthApi.bootstrap({ email: credentials.email, password: credentials.password, displayName: credentials.name });
      setEnrollmentToken(result.enrollmentToken);
      setView("chooseMfa");
    } catch (cause) { fail(cause); }
    finally { setBusy(false); }
  }

  async function handleConfirmEnrollment(event) {
    event.preventDefault(); feedback();
    if (!/^\d{6}$/.test(code)) { setError("Enter the 6-digit authenticator code."); return; }
    setBusy(true);
    try {
      const result = await adminAuthApi.confirmTotpEnrollment(enrollment.token, enrollment.method, code, enrollment.challengeId);
      setRecoveryCodes(result.recoveryCodes || []); setEnrollmentToken(""); setChallenge(null); setCode(""); setView("recovery");
    } catch (cause) { fail(cause); }
    finally { setBusy(false); }
  }

  async function finishRecoverySetup() {
    const completedMethod = enrollment?.method;
    setRecoveryCodes([]); setEnrollment(null); setView("login"); setMessage(completedMethod === "email" ? "Email two-factor authentication is enabled." : "Authenticator two-factor authentication is enabled.");
  }

  async function leaveEnrollment() {
    feedback();
    if (enrollment?.token) await adminAuthApi.logoutEnrollment(enrollment.token).catch(() => {});
    setEnrollment(null); setEnrollmentToken(""); setView("login");
  }

  const title = view === "leadPassword" ? "Set your new password" : view === "setup" ? "Create the PAM owner" : view === "chooseMfa" ? "Choose your 2FA method" : view === "verify" ? "Verify your Two-Factor Authentication" : view === "enroll" ? "Secure Your Account" : view === "recovery" ? "Save your recovery codes" : "Welcome back";

  return (
    <div className="auth-page auth-stage flex min-h-screen flex-col text-slate-900">
      <main className="auth-grid mx-auto grid w-full max-w-[1400px] flex-1 lg:grid-cols-[1.1fr_.9fr]">
        <section className="hidden flex-col justify-between px-12 py-12 lg:flex xl:px-20">
          <ProductBrand href="#/" />
          <div className="max-w-xl">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[var(--app-border)] bg-[var(--app-canvas)] px-3 py-2 text-xs font-bold tracking-widest text-[var(--app-ink)]"><ShieldCheck size={15}/> PRIVILEGED ACCESS MANAGEMENT</div>
            <h1 className="text-5xl font-semibold leading-tight tracking-tight text-[var(--app-ink)] xl:text-6xl">Every privileged action, protected.</h1>
            <p className="mt-6 max-w-lg text-base leading-7 text-slate-400">Secure access with multi-factor authentication at sign-in.</p>
            <div className="mt-9 grid grid-cols-3 gap-3">{[["MFA", "Authenticator access"], ["RBAC", "Role-based views"], ["Audit", "Sign-in tracking"]].map(([a, b]) => <div key={a} className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-canvas)] p-4"><p className="font-semibold text-[var(--app-ink)]">{a}</p><p className="mt-1 text-xs text-slate-500">{b}</p></div>)}</div>
          </div>
          <p className="text-xs text-slate-600">© 2026 KSPLPAM · Secure access</p>
        </section>

        <section className="flex items-center justify-center p-4 sm:p-8">
          <div className="auth-sign-in-card w-full max-w-[520px] border p-6 sm:p-9">
            <ProductBrand className="mb-7 lg:hidden" />
            {view === "leadPassword" && <button type="button" disabled={busy} onClick={() => {
              feedback(); setNewPassword(""); setConfirmPassword(""); setCredentials(value => ({ ...value, password: "" })); setView("login");
            }} className="mb-6 flex items-center gap-2 text-sm font-medium text-slate-500"><ArrowLeft size={16}/>Back to sign in</button>}

            {["setup", "chooseMfa", "enroll"].includes(view) && <button type="button" onClick={() => { if (view === "enroll") leaveEnrollment(); else { feedback(); setView("login"); } }} className="mb-6 flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-slate-800"><ArrowLeft size={16}/>Back to sign in</button>}
            <p className="text-xs font-bold tracking-[.40em] text-[var(--app-ink)]">{view === "setup" ? "FIRST-TIME SETUP" : view === "enroll" ? "REQUIRED SECURITY SETUP" : view === "recovery" ? "ONE-TIME DISPLAY" : view === "verify" ? "MULTI-FACTOR AUTHENTICATION" : "SECURE SIGN IN"}</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight text-[var(--app-ink)]">{title}</h2>
            <p className={`${view === "verify" ? "mt-5" : "mt-2"} text-sm leading-6 text-slate-500`}>{view === "setup" ? "Create the first super administrator. Bootstrap is available only while no administrator exists." : view === "chooseMfa" ? "Choose Microsoft Authenticator, Google Authenticator, or email OTP for this account." : view === "enroll" ? enrollment?.method === "email" ? `A setup code was sent to ${credentials.email}.` : "Connect an authenticator app to finish setting up this account." : view === "recovery" ? "These codes are shown once. Store them somewhere secure; each code can be used one time." : view === "verify" ? method === "email" ? `Enter the sign-in code sent to ${credentials.email}.` : method === "microsoft_authenticator" ? "Open Authenticator App and Enter its current six-digit code." : "Open Google Authenticator and enter its current six-digit code." : view === "leadPassword" ? "Replace your temporary password before setting up MFA." : "Enter your email and password to continue."}</p>


            {view === "login" && <form className="mt-7 space-y-4" onSubmit={handleLogin}>
              <label className="block text-sm font-medium text-slate-700">Email<input required autoComplete="username" type="email" value={credentials.email} onChange={update("email")} className="auth-input mt-2" placeholder="Enter your work email"/></label>
              <label className="block text-sm font-medium text-slate-700">Password<span className="relative mt-2 block"><input required autoComplete="current-password" type={showPassword ? "text" : "password"} value={credentials.password} onChange={update("password")} className="auth-input pr-12" placeholder="Enter your password"/><button type="button" onClick={() => setShowPassword((value) => !value)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" aria-label="Toggle password visibility">{showPassword ? <EyeOff size={18}/> : <Eye size={18}/>}</button></span></label>
              <button disabled={busy} className="auth-primary">{busy ? "Checking credentials…" : <><LockKeyhole size={17}/> Continue securely</>}</button>
              <button type="button" onClick={() => { feedback(); setView("setup"); }} className="w-full py-2 text-sm font-medium text-[var(--app-ink)] hover:text-[var(--app-ink)]">First-time PAM owner setup</button>
            </form>}

            {view === "leadPassword" && <form className="mt-7 space-y-4" onSubmit={handleLogin}>
              <label className="block text-sm font-medium text-slate-700">New password
                <input className="auth-input mt-2" type="password" autoComplete="new-password" required minLength={8} maxLength={128} pattern="(?=.*[A-Z])(?=.*[a-z])(?=.*[0-9])(?=.*[^A-Za-z0-9\s]).{8,128}" value={newPassword} onChange={event => setNewPassword(event.target.value)} disabled={busy}/>
              </label>
              <label className="block text-sm font-medium text-slate-700">Confirm new password
                <input className="auth-input mt-2" type="password" autoComplete="new-password" required minLength={8} maxLength={128} value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} disabled={busy}/>
              </label>
              <p className="text-xs text-slate-500">Use at least 8 characters with uppercase, lowercase, a number and a special character.</p>
              <button disabled={busy} className="auth-primary">{busy ? "Saving…" : "Save and continue to MFA"}</button>
            </form>}

            {view === "setup" && <form className="mt-7 space-y-4" onSubmit={handleBootstrap}>
              <label className="block text-sm font-medium text-slate-700">Owner name<input required maxLength={120} value={credentials.name} onChange={update("name")} className="auth-input mt-2" placeholder="Full name"/></label>
              <label className="block text-sm font-medium text-slate-700">Work email<input required type="email" autoComplete="email" value={credentials.email} onChange={update("email")} className="auth-input mt-2" placeholder="owner@company.com"/></label>
              <label className="block text-sm font-medium text-slate-700">Password<input required minLength={12} maxLength={128} autoComplete="new-password" type="password" value={credentials.password} onChange={update("password")} className="auth-input mt-2" placeholder="At least 12 characters"/></label>
              <button disabled={busy} className="auth-primary">{busy ? "Creating secure account…" : "Create super administrator"}</button>
            </form>}

            {view === "chooseMfa" && <form className="mt-7 space-y-4" onSubmit={(event) => { event.preventDefault(); beginEnrollment(enrollmentToken, enrollmentMethod); }}>
              <div className="space-y-2">{[["email", "Email code (Gmail delivery)"], ["microsoft_authenticator", "Microsoft Authenticator"], ["google_authenticator", "Google Authenticator"]].map(([value, label]) => <button key={value} type="button" disabled={busy} onClick={() => { setEnrollmentMethod(value); beginEnrollment(enrollmentToken, value); }} className={`flex w-full items-center gap-3 rounded-xl border p-4 text-left text-sm font-medium transition ${enrollmentMethod === value ? "border-emerald-500 bg-emerald-50 text-emerald-900" : "border-slate-200 text-slate-700 hover:border-emerald-300"}`}><span className="grid h-5 w-5 place-items-center rounded-full border border-current text-xs">{enrollmentMethod === value ? "✓" : ""}</span>{label}</button>)}</div>
              {busy && <p role="status" className="text-sm text-slate-500">Preparing {enrollmentMethod === "google_authenticator" ? "Google Authenticator" : enrollmentMethod === "microsoft_authenticator" ? "Microsoft Authenticator" : "email"} setup…</p>}
            </form>}

            {view === "verify" && <form className="mt-0 space-y-4" onSubmit={handleVerify}>
              <input required aria-label="6-digit verification code" autoComplete="one-time-code" inputMode="numeric" maxLength={6} value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))} className="auth-input h-14 rounded-xl border-slate-200 bg-slate-50 text-center text-2xl font-semibold tracking-[.4em] shadow-inner placeholder:text-sm placeholder:font-normal placeholder:tracking-normal placeholder:text-slate-400" placeholder="6-digit code"/>
              <button disabled={busy} className="auth-primary min-h-[52px] rounded-xl">{busy ? "Verifying…" : "Verify and sign in"}</button>
            </form>}

            {view === "enroll" && enrollment && <form className="mt-7" onSubmit={handleConfirmEnrollment}>
              {enrollment.method === "email" ? <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-center"><p className="font-semibold text-slate-800">Check your email</p><p className="mt-2 text-sm text-slate-500">Enter the six-digit code sent to {credentials.email}. The code expires in five minutes.</p></div> : <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-center"><div className="mx-auto mb-3 grid h-10 w-10 place-items-center rounded-xl bg-white text-emerald-700 shadow-sm"><QrCode size={21}/></div><p className="text-sm font-semibold text-slate-800">Set up an authenticator app</p><p className="mt-1 text-xs text-slate-500">Scan this same QR with Google Authenticator, Microsoft Authenticator, or both. Then you can choose either app at sign-in.</p><img className="mx-auto mt-4 h-48 w-48 rounded-lg bg-white p-2" src={enrollment.qrCodeDataUrl} alt="Authenticator setup QR code"/><div className="mt-4 rounded-xl border border-dashed border-slate-300 bg-white p-3 text-left"><p className="text-[10px] font-bold uppercase tracking-[.18em] text-slate-500">Manual setup key</p><code className="mt-2 block break-all text-xs text-slate-700">{enrollment.secret}</code><button type="button" onClick={() => navigator.clipboard?.writeText(enrollment.secret).then(() => setMessage("Setup key copied."), () => setError("Could not copy the setup key. Select and copy it manually."))} className="mt-3 inline-flex items-center gap-2 text-xs font-semibold text-emerald-700"><Copy size={14}/>Copy setup key</button></div></div>}
              <label className="mt-5 block text-sm font-medium text-slate-700">Enter the current code<input required autoComplete="one-time-code" inputMode="numeric" maxLength={6} value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))} className="auth-input mt-2 text-center text-xl tracking-[.35em]" placeholder="000000"/></label>
              <button disabled={busy} className="auth-primary mt-5">{busy ? "Confirming…" : <><CheckCircle2 size={17}/> Verify and enable</>}</button>
            </form>}

            {view === "recovery" && <div className="mt-7">
              <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-4 font-mono text-sm">{recoveryCodes.map((item) => <code key={item} className="rounded bg-white px-2 py-2 text-center">{item}</code>)}</div>
              <p className="mt-3 text-xs leading-5 text-amber-700">Save these codes now. Each code works once if your authenticator is unavailable. They cannot be displayed again.</p>
              <button type="button" onClick={() => navigator.clipboard?.writeText(recoveryCodes.join("\n")).then(() => setMessage("Recovery codes copied."), () => setError("Could not copy recovery codes. Select and copy them manually."))} className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 py-3 text-sm font-semibold text-slate-700"><Copy size={16}/> Copy recovery codes</button>
              <button type="button" onClick={finishRecoverySetup} className="auth-primary mt-3">I saved my recovery codes</button>
            </div>}

            {message && view !== "verify" && <p role="status" className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800">{message}</p>}
            {error && <p role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-700">{error}</p>}
            <div className="mt-6 flex items-center justify-center gap-2 rounded-lg bg-[#f3faf8] py-2.5 text-xs text-[#438174]"><KeyRound size={14}/> Sign-ins and MFA events are audited</div>
          </div>
        </section>
      </main>
      <SolutionFooter />
    </div>
  );
}
