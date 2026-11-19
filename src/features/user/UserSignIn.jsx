import { useState } from 'react';
import kubernesisLogo from "../../assets/kubernesis-logo.png";
import SolutionFooter from "../../components/SolutionFooter";
import { ArrowLeft, Eye, EyeOff, LockKeyhole, ShieldCheck } from 'lucide-react';
import LoginRoleTabs from '../auth/LoginRoleTabs';

export default function UserSignIn({ email, setEmail, password, setPassword, newPassword, setNewPassword, code, setCode, pending, enrollment, error, busy, login, finish, onReset, onRetryEnrollment }) {
  const [visible, setVisible] = useState(false);
  return <div className="auth-page flex min-h-screen flex-col bg-[var(--app-canvas)] text-slate-900">
    <main className="auth-grid mx-auto grid w-full max-w-[1400px] flex-1 lg:grid-cols-[1.1fr_.9fr]">
      <section className="hidden flex-col justify-between px-12 py-12 lg:flex xl:px-20">
        <a href="/user/login" className="flex items-center gap-3 text-lg font-semibold text-[var(--app-ink)]"><img src={kubernesisLogo} alt="" className="h-10 w-auto max-w-32 shrink-0 object-contain" />KSPLPAM</a>
        <div className="max-w-xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-[var(--app-border)] bg-[var(--app-canvas)] px-3 py-2 text-xs font-semibold tracking-widest text-[var(--app-ink)]"><ShieldCheck size={15}/> SECURE USER ACCESS</span>
          <h1 className="mt-6 text-5xl font-semibold leading-tight tracking-tight text-[var(--app-ink)] xl:text-6xl">Your access.<br/>Protected at every step.</h1>
          <p className="mt-6 max-w-md text-base leading-7 text-slate-400">Sign in to connect to the resources assigned to you.</p>
          <div className="mt-9 grid grid-cols-3 gap-3">{[['MFA', 'Verified sign-in'], ['Access', 'Assigned resources'], ['Sessions', 'Protected connections']].map(([title, text]) => <div key={title} className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-canvas)] p-4"><p className="font-semibold text-[var(--app-ink)]">{title}</p><p className="mt-1 text-xs text-slate-500">{text}</p></div>)}</div>
        </div>
        <p className="text-xs text-slate-500">KSPLPAM &middot; Privileged access management</p>
      </section>
      <section className="flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-[520px] rounded-3xl border border-[var(--app-border)] bg-white p-6 shadow-[0_12px_40px_rgba(24,24,27,.08)] sm:p-9">
          <p className="mb-6 text-sm font-semibold text-[var(--app-ink)] lg:hidden">KSPLPAM</p>

          {pending && <button type="button" disabled={busy} onClick={onReset} className="mb-6 inline-flex items-center gap-2 text-sm text-slate-500"><ArrowLeft size={16}/>Back to sign in</button>}
          <p className="text-xs font-bold tracking-[.3em] text-[var(--app-ink)]">{pending ? 'VERIFY YOUR ACCOUNT' : 'USER SIGN IN'}</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight text-[var(--app-ink)]">{pending ? pending.requiresEnrollment ? 'Secure your account' : 'Verify your sign-in' : 'Welcome back'}</h2>
          <p className="mt-2 text-sm leading-6 text-slate-500">{pending ? 'Complete verification to access your resources.' : 'Enter your email and password to continue.'}</p>
          {!pending && <LoginRoleTabs role="user" disabled={busy}/>}
          {error && <p role="alert" className="mt-5 rounded-xl border border-rose-100 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
          {!pending ? <form className="mt-7 space-y-5" onSubmit={login}>
            <label className="block text-sm font-medium text-slate-700">Email<input type="email" autoComplete="username" className="auth-input mt-2" required maxLength={254} placeholder="Enter your email" value={email} onChange={event => setEmail(event.target.value)} disabled={busy}/></label>
            <label className="block text-sm font-medium text-slate-700">Password<span className="relative mt-2 block"><input type={visible ? 'text' : 'password'} autoComplete="current-password" className="auth-input pr-12" required maxLength={128} placeholder="Enter your password" value={password} onChange={event => setPassword(event.target.value)} disabled={busy}/><button type="button" aria-label={visible ? 'Hide password' : 'Show password'} aria-pressed={visible} onClick={() => setVisible(value => !value)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">{visible ? <EyeOff size={18}/> : <Eye size={18}/>}</button></span></label>
            <button className="auth-primary" disabled={busy}><LockKeyhole size={17}/>{busy ? 'Checking credentials…' : 'Continue securely'}</button>
          </form> : <form className="mt-6 space-y-5" onSubmit={finish}>
            {enrollment?.requiresEnrollment && <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-center"><p className="text-sm font-medium text-slate-700">Scan with your authenticator app</p><img className="mx-auto my-4 h-44 w-44 rounded-lg bg-white" alt="Authenticator enrollment QR code" src={enrollment.qrDataUrl}/><details className="text-left text-xs text-slate-500"><summary className="cursor-pointer">Enter setup key manually</summary><code className="mt-2 block break-all rounded-lg bg-white p-3 text-slate-700">{enrollment.secret}</code></details></div>}
            {pending.requiresPasswordChange && <label className="block text-sm font-medium text-slate-700">New password<input className="auth-input mt-2" type="password" autoComplete="new-password" required minLength={8} maxLength={128} pattern="(?=.*[A-Z])(?=.*[a-z])(?=.*[0-9])(?=.*[^A-Za-z0-9\s]).{8,128}" value={newPassword} onChange={event => setNewPassword(event.target.value)} disabled={busy}/><span className="mt-2 block text-xs font-normal leading-5 text-slate-500">Use at least 8 characters with uppercase, lowercase, a number and a special character.</span></label>}
            <label className="block text-sm font-medium text-slate-700">Authenticator code<input className="auth-input mt-2 text-center text-xl tracking-[.35em]" required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} placeholder="000000" value={code} onChange={event => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} disabled={busy}/></label>
            <button className="auth-primary" disabled={busy || !enrollment}>{busy ? 'Verifying…' : 'Verify and sign in'}</button>
            {!enrollment && <button type="button" disabled={busy} onClick={onRetryEnrollment} className="w-full text-sm font-medium text-[var(--app-ink)]">Retry loading verification</button>}
          </form>}
          <p className="mt-6 flex items-center justify-center gap-2 text-xs text-slate-400"><ShieldCheck size={14}/>Protected with multi-factor authentication</p>
        </div>
      </section>
    </main>
    <SolutionFooter />
  </div>;
}
