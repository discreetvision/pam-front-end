import { useEffect, useState } from "react";
import { Bot, Users } from "lucide-react";
import { workspaceApi, date } from "../../shared/api/workspaceApi";
import { navigateBrowser } from "../../app/routing/useBrowserRoute";
import "./agents.css";
const base = "/api/v1/agents/admin";
const root = "/smart-groups/assignments";
export function AssignmentTabs({ agent = false }) {
  return (
    <nav className="agent-switch" aria-label="Assignment recipients">
      <button aria-pressed={!agent} onClick={() => navigateBrowser(root)}>
        <Users size={16} />
        People
      </button>
      <button
        aria-pressed={agent}
        onClick={() => navigateBrowser(root + "?recipient=agent")}
      >
        <Bot size={17} />
        Agents
      </button>
    </nav>
  );
}
import {
  AssignmentForm,
  blankAssignment,
  assignmentDraft,
} from "../smart-groups/SmartGroupForms";
import {
  Panel,
  Table,
  Badge,
  Empty,
} from "../../shared/ui/workspace/WorkspaceShell";
import DashboardRows from "../../shared/ui/DashboardRows";
import { Plus, ArrowLeft } from "lucide-react";
const listUrl = root + "?recipient=agent";
const approvalLabels = {
  none: "None",
  admin: "Admin",
  lead: "Team Lead",
  both: "Admin and Team Lead",
};
function state(g) {
  if (g.status === "paused") return "paused";
  if (g.endsAt && Date.parse(g.endsAt) <= Date.now()) return "expired";
  if (g.startsAt && Date.parse(g.startsAt) > Date.now()) return "scheduled";
  return "active";
}
export default function AgentAssignments({ token }) {
  const params = new URLSearchParams(location.search);
  const [data, set] = useState(),
    [error, fail] = useState(""),
    [busy, wait] = useState(false),
    [notice, tell] = useState(""),
    [dialog, show] = useState(null),
    [ip, address] = useState(""),
    [query, search] = useState(""),
    [status, filter] = useState("all"),
    [scope, restrict] = useState("all"),
    [editing, edit] = useState(location.pathname.endsWith("/new") ? {} : null);
  const refresh = () =>
    Promise.all([
      workspaceApi(base, token),
      workspaceApi("/api/v1/admin/smart-groups", token),
    ]).then(([d, smart]) => set({ ...smart, agents: d.agents }));
  useEffect(() => {
    refresh().catch((e) => fail(e.message));
  }, [token]);
  function reset() {
    edit(null);
    fail("");
    navigateBrowser(listUrl);
  }
  async function run(agent, action, body = {}) {
    wait(true);
    fail("");
    tell("");
    try {
      const result = await workspaceApi(
        base + "/" + agent.id + "/" + action,
        token,
        "POST",
        { ...body, revision: agent.revision },
      );
      if (action === "grant-preview") return result;
      show(null);
      if (action === "grant-test") {
        tell(
          result.results.map((r) => r.name + " / " + r.status).join(" / ") ||
            "No matching resources",
        );
        return true;
      }
      await refresh();
      reset();
      tell(
        "Assignment updated. Confirm activation in Agents before connecting.",
      );
      return true;
    } catch (e) {
      fail(e.message);
      return false;
    } finally {
      wait(false);
    }
  }
  const rows = (data?.agents || []).flatMap((a) => [
    ...(a.grants || []).map((g) => ({ ...g, agent: a })),
    ...(a.group || a.accounts?.length
      ? [
          {
            agent: a,
            id: "legacy",
            legacy: true,
            name: a.group
              ? data.groups.find((g) => g.id === a.group)?.name ||
                "Unavailable group"
              : a.accounts
                  .map(
                    (id) =>
                      data.catalog.resources
                        .flatMap((r) => r.sources)
                        .find((r) => r.id === id)?.title ||
                      "Unavailable account",
                  )
                  .join(", "),
            assetGroupId: a.group,
            status: "active",
            level: "connect",
          },
        ]
      : []),
  ]);
  const filtered = rows.filter(
    (g) =>
      (g.name + " " + g.agent.name)
        .toLowerCase()
        .includes(query.trim().toLowerCase()) &&
      (status === "all" || state(g) === status) &&
      (scope === "all" || scope === (g.assetGroupId ? "group" : "account")),
  );
  const account = params.get("account"),
    resource = data?.catalog.resources
      .flatMap((r) => r.sources)
      .find((r) => r.id === account);
  const initial = editing?.id
    ? {
        ...assignmentDraft(editing),
        targetId: editing.agent.id,
        approver: editing.approver,
        minutes: editing.minutes,
        commands: editing.commands,
      }
    : {
        ...blankAssignment(),
        targetKind: "agent",
        targetId: params.get("agent") || "",
        assetGroupId: params.get("assetGroup") || "",
        minutes: 30,
        commands: 50,
        ...(resource
          ? { scope: "account", accountId: account, accountType: resource.type }
          : {}),
      };
  const submit = (action, body, previewToken) =>
    run(
      data.agents.find((a) => a.id === body.targetId),
      action,
      { id: editing?.id, data: body, previewToken },
    );
  function change(g, action) {
    show({ g, action });
    fail("");
    tell("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  return (
    <section className="smart-groups rw-stack">
      <AssignmentTabs agent />
      <header className="sg-header">
        <div>
          <p className="sg-kicker">SMART GROUP / ASSIGNMENTS</p>
          <h1>
            {editing
              ? editing.id
                ? "Edit agent assignment"
                : "Create agent assignment"
              : "Agent assignments"}
          </h1>
        </div>
        {editing ? (
          <button className="rw-action" onClick={reset}>
            <ArrowLeft size={14} />
            Back
          </button>
        ) : (
          <button
            className="rw-action rw-primary"
            onClick={() => {
              show(null);
              edit({});
              tell("");
            }}
          >
            <Plus size={15} />
            New assignment
          </button>
        )}
      </header>
      {dialog && (
        <Panel title={dialog.action + " / " + dialog.g.agent.name}>
          <form
            className="rw-form"
            onSubmit={(e) => {
              e.preventDefault();
              const { g, action } = dialog;
              run(
                g.agent,
                g.legacy
                  ? "revoke"
                  : action === "Dry run"
                    ? "grant-test"
                    : "grant-" + action.toLowerCase(),
                { id: g.id, ip },
              );
            }}
          >
            <strong>{dialog.g.name}</strong>
            {dialog.action === "Dry run" ? (
              <label className="sg-field">
                Source IP
                <input
                  required
                  value={ip}
                  onChange={(e) => address(e.target.value)}
                  placeholder="Enter the agent server IP"
                />
              </label>
            ) : (
              <p>
                Current sessions will close. The agent will need fresh
                activation.
                {dialog.g.deny && dialog.action !== "Resume"
                  ? " Removing a deny can restore access through other assignments."
                  : ""}
              </p>
            )}
            <div className="sg-form-actions">
              <button
                type="button"
                className="rw-action"
                onClick={() => show(null)}
              >
                Cancel
              </button>
              <button className="rw-action rw-primary" disabled={busy}>
                {dialog.action === "Dry run"
                  ? "Check policy"
                  : "Confirm " + dialog.action.toLowerCase()}
              </button>
            </div>
          </form>
        </Panel>
      )}
      {error && !editing && (
        <p role="alert" className="rw-message rw-error">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="rw-message">
          {notice}
        </p>
      )}
      {!data ? (
        <p role="status">{error || "Loading assignments…"}</p>
      ) : editing ? (
        !data.agents.length ? (
          <Empty
            title="No agents enrolled"
            description="Add an agent before assigning access."
            action={
              <button
                className="rw-action"
                onClick={() => navigateBrowser("/agents/new")}
              >
                Add Agent
              </button>
            }
          />
        ) : (
          <AssignmentForm
            agentMode
            key={editing.id || "new"}
            {...{ data, initial, busy, error }}
            onPreview={(body) => submit("grant-preview", body)}
            onSave={(body, key) => submit("grant-save", body, key)}
            onCancel={reset}
          />
        )
      ) : (
        <Panel title={"Assignments · " + rows.length}>
          <div className="sg-toolbar">
            <input
              type="search"
              className="rw-search"
              placeholder="Search agents or resources"
              aria-label="Search agent assignments"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            <select
              className="rw-search"
              aria-label="Filter assignment status"
              value={status}
              onChange={(e) => filter(e.target.value)}
            >
              <option value="all">All statuses</option>
              {["active", "scheduled", "paused", "expired"].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
            <select
              className="rw-search"
              aria-label="Filter assignment scope"
              value={scope}
              onChange={(e) => restrict(e.target.value)}
            >
              <option value="all">All scopes</option>
              <option value="group">Asset groups</option>
              <option value="account">Vault accounts</option>
            </select>
          </div>
          <DashboardRows
            rows={filtered}
            label="Agent assignments"
            filterKey={JSON.stringify([query, status, scope])}
          >
            {(page) => (
              <Table
                columns={[
                  "Resource",
                  "Recipient",
                  "Access",
                  "Rules",
                  "Expires",
                  "Status",
                  "Actions",
                ]}
                rows={page.map((g) => [
                  <strong>{g.name}</strong>,
                  <>
                    <strong>{g.agent.name}</strong>
                    <small>Agent · {g.agent.status}</small>
                  </>,
                  g.deny
                    ? "Explicit deny"
                    : g.level === "view"
                      ? "View only"
                      : "Connect",
                  g.legacy ? (
                    "Previous policy"
                  ) : (
                    <details>
                      <summary>
                        {g.rules.approval === "none"
                          ? "No approval"
                          : approvalLabels[g.rules.approval] + " approval"}
                      </summary>
                      <p>
                        {g.rules.weekdays
                          .map(
                            (i) =>
                              ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][
                                i
                              ],
                          )
                          .join(", ")}{" "}
                        · {g.rules.startHourUtc}–{g.rules.endHourUtc} UTC
                      </p>
                      <p>
                        {g.rules.officeOnly
                          ? g.rules.officeCidrs.join(", ")
                          : "Any network"}{" "}
                        ·{" "}
                        {g.rules.reasonRequired
                          ? "Reason required"
                          : "Task required"}
                      </p>
                    </details>
                  ),
                  g.endsAt ? date(g.endsAt) : "Permanent",
                  <Badge value={state(g)} />,
                  <div className="sg-inline-actions">
                    {!g.legacy && (
                      <>
                        <button
                          className="rw-action"
                          disabled={busy}
                          onClick={() => change(g, "Dry run")}
                        >
                          Dry run
                        </button>
                        <button
                          className="rw-action"
                          disabled={busy}
                          onClick={() => {
                            show(null);
                            edit(g);
                            tell("");
                          }}
                        >
                          Edit
                        </button>
                        <button
                          className="rw-action"
                          disabled={busy}
                          onClick={() =>
                            change(
                              g,
                              g.status === "paused" ? "Resume" : "Pause",
                            )
                          }
                        >
                          {g.status === "paused" ? "Resume" : "Pause"}
                        </button>
                      </>
                    )}
                    <button
                      className="rw-action"
                      disabled={busy}
                      onClick={() => change(g, "Revoke")}
                    >
                      Revoke
                    </button>
                  </div>,
                ])}
                empty="No matching agent assignments"
              />
            )}
          </DashboardRows>
        </Panel>
      )}
    </section>
  );
}
