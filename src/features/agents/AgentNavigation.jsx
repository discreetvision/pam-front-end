import {
  Bot,
  Plus,
  FileUp,
  Building2,
  Activity,
  ChevronRight,
} from "lucide-react";
import { navigateBrowser } from "../../app/routing/useBrowserRoute";
export const sections = [
  ["", "All agents", Bot],
  ["/new", "Add Agent", Plus],
  ["/files", "Import from file", FileUp],
  ["/directory", "From directory", Building2],
  ["/activity", "Login monitoring", Activity],
];
export default function AgentNavigation() {
  return (
    <nav className="sg-navigation" aria-label="Agent onboarding">
      {sections.map(([path, name, Icon]) => (
        <a
          key={path}
          href={"/agents" + path}
          aria-current={
            location.pathname === "/agents" + path ? "page" : undefined
          }
          onClick={(e) => {
            if (e.ctrlKey || e.metaKey) return;
            e.preventDefault();
            navigateBrowser("/agents" + path);
          }}
        >
          <Icon size={17} />
          <span>{name}</span>
          <ChevronRight size={14} />
        </a>
      ))}
    </nav>
  );
}
