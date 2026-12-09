import ProductBrand from "./ProductBrand";

export default function SolutionFooter({ pinned = false, sidebar = false }) {
  if (sidebar) {
    return (
      <div className="w-fit min-w-0 max-w-full text-left leading-tight [font-size:10px]">
        <ProductBrand className="block" imageClassName="w-32" />
        <div className="mt-0.5 font-semibold text-[var(--app-ink,#1e293b)]">PAM Solution</div>
        <p className="mt-1 text-[var(--app-muted,#475569)]">
          &copy; 2026 Kubernesis Technologies.<br />All rights reserved.
        </p>
      </div>
    );
  }

  const layout = `mx-auto flex max-w-[1600px] flex-wrap items-center justify-center gap-x-5 gap-y-1 px-4 py-2 text-center ${pinned ? "sm:justify-between sm:px-7" : ""}`;
  return (
    <footer className={`shrink-0 border-t border-[var(--app-border,#e2e8f0)] bg-[var(--app-canvas,#fff)] text-xs text-slate-600 ${pinned ? "sticky bottom-0 z-[5] pb-[env(safe-area-inset-bottom)]" : ""}`}>
      <div className={layout}>
        <span className="inline-flex items-center gap-2">
          <ProductBrand imageClassName="w-28" />
          <strong className="font-semibold text-slate-800">PAM Solution</strong>
        </span>
        <span>&copy; 2026 <span className="product-brand-text">Kubernesis</span> Technologies. All rights reserved.</span>
      </div>
    </footer>
  );
}
