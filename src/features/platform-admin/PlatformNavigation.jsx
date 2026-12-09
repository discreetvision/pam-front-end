import { Building2, ClipboardList, LayoutDashboard, ShieldCheck, UserRoundCog, ChartNoAxesColumn } from "lucide-react";
import { pagePath, platformNavigation } from "../../app/routing/routes.mjs";
import { navigateBrowser } from "../../app/routing/useBrowserRoute";

const icons = {
  Dashboard: LayoutDashboard,
  "Customer organizations": Building2,
  "Admin onboarding": UserRoundCog,
  "Admin audit": ClipboardList,
  Reports: ChartNoAxesColumn,
  "Security settings": ShieldCheck,
};

export default function PlatformNavigation({ activePage, mobile = false }) {
  return <nav aria-label="Platform administration" className={mobile ? "platform-nav platform-nav-mobile md:hidden" : "platform-nav platform-nav-sidebar"}>
    {platformNavigation.map(({ page, label }) => {
      const Icon = icons[page];
      const href = pagePath(page);
      return <a key={page} href={href} className="platform-nav-link" aria-current={activePage === page ? "page" : undefined}
        onClick={event => {
          if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          navigateBrowser(href);
        }}>
        <Icon size={16} strokeWidth={1.8} aria-hidden="true" />
        <span>{label}</span>
      </a>;
    })}
  </nav>;
}
