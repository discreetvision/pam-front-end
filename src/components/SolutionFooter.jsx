import kubernesisLogo from "../assets/kubernesis-logo.png";

export default function SolutionFooter() {
  return (
    <footer className="flex shrink-0 flex-wrap items-center justify-center gap-x-5 gap-y-2 border-t border-slate-200 px-4 py-3 text-center text-xs text-slate-600">
      <span className="inline-flex items-center gap-2">
        <img src={kubernesisLogo} alt="Kubernesis" className="h-6 w-auto max-w-28 object-contain" />
        <strong className="font-semibold text-slate-800">KSPL PAM Solution</strong>
      </span>
      <span>&copy; 2026 KSPL Technologies. All rights reserved.</span>
    </footer>
  );
}
