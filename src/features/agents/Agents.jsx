import { useEffect, useState } from "react";
import {
  workspaceApi,
  downloadFile,
  date,
} from "../../shared/api/workspaceApi";
import "./agents.css";
import { generateAgentKey } from "./agentKeys.mjs";
const base = "/api/v1/agents/admin";
import {
  AgentForm,
  identityDraft,
  ImportAgents,
  DirectoryAgents,
} from "./AgentOnboarding";
import {
  navigateBrowser,
  useBrowserRoute,
} from "../../app/routing/useBrowserRoute";
import { sections } from "./AgentNavigation";
export default function Agents({ token }) {
  useBrowserRoute();
  const [data, set] = useState(),
    [draft, form] = useState(),
    [error, fail] = useState(""),
    [busy, wait] = useState(false),
    [rotation, rotate] = useState(),
    [test, preview] = useState(),
    [logins, onlyLogins] = useState(true),
    [query, search] = useState(""),
    [status, filter] = useState("all"),
    [notice, tell] = useState("");
  const path = window.location.pathname;
  const tab = path.startsWith("/agents/") ? path.slice(7) : "";
  const onboarding = data?.admin && (draft || tab === "/new");
  const cancel = () => {
    form(null);
    if (data?.admin) navigateBrowser("/agents");
  };
  useEffect(() => {
    form(null);
    rotate(null);
    fail("");
    search("");
    filter("all");
  }, [path]);
  const refresh = () => workspaceApi(base, token).then(set);
  useEffect(() => {
    let live = true;
    const load = () =>
      workspaceApi(base, token)
        .then((d) => {
          if (live) set(d);
        })
        .catch((e) => {
          if (live) fail(e.message);
        });
    load();
    const timer = setInterval(load, 10000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [token]);
  async function act(path, body = {}) {
    wait(true);
    fail("");
    preview(null);
    try {
      const rotating = path.endsWith("/regenerate-key");
      const generated =
        rotating || (!path && !body.publicKey && !body.certificate)
          ? await generateAgentKey()
          : null;
      const result = await workspaceApi(
        base + path,
        token,
        "POST",
        generated ? { ...body, publicKey: generated.publicKey } : body,
      );
      if (generated) {
        rotate(null);
        downloadFile(result.id + ".pem", generated.file);
        if (rotating)
          tell(
            "Key replaced. Check Downloads for the new PEM file. Owner confirmation is required before access.",
          );
      }
      if (result.verified)
        preview({ id: path.split("/")[1], verified: result.verified });

      if (result.results)
        preview({ id: path.split("/")[1], rows: result.results });
      if (path === "" || path.endsWith("/configure")) {
        tell(
          path
            ? "Agent updated. Activation required."
            : generated
              ? "Agent added. Save the downloaded PEM file now. Confirm ownership to activate."
              : "Agent added. Confirm ownership to activate.",
        );
        cancel();
      }
      await refresh();
    } catch (e) {
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  function save(f) {
    if (Date.parse(f.expires) <= Date.now())
      return fail("Choose a future expiry.");
    const { id, ...body } = f;
    act(id ? "/" + id + "/configure" : "", body);
  }
  const visible = data?.agents.filter(
    (a) =>
      [
        a.name,
        a.purpose,
        a.department,
        a.id,
        data.users.find((u) => u.id === a.owner)?.displayName,
      ]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()) &&
      (status === "all" || status === a.status),
  );
  const list = !onboarding && !tab;
  return (
    <section className="agent-panel">
      {data?.admin && (
        <nav className="agent-mobile">
          {sections.map(([p, label]) => (
            <button
              key={p}
              className="rw-action"
              onClick={() => navigateBrowser("/agents" + p)}
            >
              {label}
            </button>
          ))}
        </nav>
      )}
      <header>
        <h1>
          {draft?.id
            ? "Edit agent"
            : onboarding
              ? "Add Agent"
              : sections.find(([p]) => p === tab)?.[1] || "Agents"}
        </h1>
        {list && data?.admin && (
          <button
            className="rw-action rw-primary"
            onClick={() => {
              tell("");
              navigateBrowser("/agents/new");
            }}
          >
            + Add Agent
          </button>
        )}
      </header>
      {!data && !error && <p role="status">Loading agents...</p>}
      {list && notice && (
        <p role="status" className="agent-note">
          {notice}
        </p>
      )}
      {list && data && (
        <>
          <div className="agent-counts">
            {["all", "active", "pending", "suspended", "expired"].map((v) => (
              <button
                key={v}
                aria-pressed={status === v}
                onClick={() => filter(v)}
              >
                {v}
                <strong>
                  {
                    data.agents.filter((a) => v === "all" || a.status === v)
                      .length
                  }
                </strong>
              </button>
            ))}
          </div>
          <input
            type="search"
            placeholder="Search agents, owners or departments"
            aria-label="Search agents"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </>
      )}
      {error && <p role="alert">{error}</p>}
      {onboarding ? (
        <AgentForm
          key={draft?.id || draft?.directoryId || "new"}
          draft={draft}
          data={data}
          busy={busy}
          cancel={cancel}
          submit={save}
        />
      ) : data?.admin && tab === "/files" ? (
        <ImportAgents token={token} refresh={refresh} />
      ) : data?.admin && tab === "/directory" ? (
        <DirectoryAgents token={token} data={data} select={form} />
      ) : list && data && !visible.length ? (
        <div className="agent-card">
          <h2>
            {data.agents.length
              ? "No agents match these filters"
              : "No agents yet"}
          </h2>
        </div>
      ) : (
        list &&
        visible?.map((a) => {
          const owner = data.me === a.owner;
          const btn = (name, action, body) => (
            <button
              className="rw-action"
              disabled={busy}
              onClick={() => act("/" + a.id + "/" + action, body)}
            >
              {name}
            </button>
          );
          const r = a.request,
            s = a.session;
          return (
            <article className="agent-card" key={a.id}>
              <header>
                <h2>{a.name}</h2>
                <strong>{a.status.toUpperCase()}</strong>
              </header>
              <p>{a.purpose}</p>
              <p>
                {data.users.find((u) => u.id === a.owner)?.displayName ||
                  "Owner inactive"}{" "}
                · {a.department || "No department"} ·{" "}
                {a.environment || "Unspecified"} ·{" "}
                {a.doors.join(" / ").toUpperCase()} · Expires {date(a.expires)}
              </p>
              <code>{a.id}</code>
              <p>
                {a.second ? "Two approvals" : "Owner confirmation"} ·{" "}
                {a.directoryId ? "Microsoft Entra" : "Local PAM"}
              </p>
              {a.keyChangedAt && (
                <p>Signing key replaced {date(a.keyChangedAt)}</p>
              )}
              {s && (
                <p>
                  Live · {s.name} · {s.task} · {s.count}/
                  {s.maxCommands || a.commands} · Until {date(s.until)}
                </p>
              )}
              {r && (
                <p>
                  {r.status} · {r.name} · {r.task} · {r.summary || r.action}{" "}
                  {r.service} {r.database}{" "}
                  {r.workflow && " / " + r.workflow + " approval"} · Until{" "}
                  {date(r.until)}
                </p>
              )}
              <div className="agent-buttons">
                {a.status === "pending" &&
                  owner &&
                  !a.confirmed &&
                  btn("Confirm ownership", "confirm", { revision: a.revision })}
                {a.status === "pending" &&
                  data.admin &&
                  !owner &&
                  a.confirmed &&
                  btn("Activate", "activate", { revision: a.revision })}
                {r?.status === "pending" &&
                  (data.admin
                    ? ["admin", "both"].includes(r.workflow) &&
                      !r.decisions?.admin
                    : data.me === (r.approver || a.approver) &&
                      !r.decisions?.lead) && (
                    <>
                      {btn("Approve", "approve", { id: r.id })}
                      {btn("Reject", "reject", { id: r.id })}
                    </>
                  )}
                {data.admin && (
                  <>
                    <button
                      className="rw-action"
                      onClick={() => form(identityDraft(a))}
                    >
                      Edit / renew
                    </button>
                    {!a.certificate && (
                      <button
                        className="rw-action"
                        disabled={busy}
                        onClick={() => {
                          rotate({ id: a.id, revision: a.revision });
                          fail("");
                          tell("");
                        }}
                      >
                        Regenerate Key
                      </button>
                    )}
                    {btn("Verify audit", "verify")}
                  </>
                )}
                {(owner || data.admin) &&
                  a.status === "active" &&
                  btn("Suspend now", "suspend")}
              </div>
              {data.admin && rotation?.id === a.id && (
                <section
                  className="agent-note"
                  aria-label="Confirm key regeneration"
                >
                  <strong>Replace the signing key for {a.name}?</strong>
                  <p>
                    The old key and tokens will stop working. This closes the
                    current session and cancels pending requests. Asset
                    assignments stay in place.
                  </p>
                  <p>
                    Save the new PEM file when the download starts. It cannot be
                    downloaded again. The owner must confirm access again.
                    {a.second ? " A second admin must also approve." : ""}
                  </p>
                  <div className="agent-buttons">
                    <button
                      type="button"
                      className="rw-action"
                      disabled={busy}
                      onClick={() => rotate(null)}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      className="rw-action rw-primary"
                      disabled={busy}
                      onClick={() =>
                        act("/" + a.id + "/regenerate-key", {
                          revision: rotation.revision,
                        })
                      }
                    >
                      Regenerate and download
                    </button>
                  </div>
                </section>
              )}
              {test?.id === a.id && test.verified && (
                <p>Verified {test.verified} linked audit records.</p>
              )}
            </article>
          );
        })
      )}
      {!onboarding && data && (tab === "/activity" || !data.admin) && (
        <section className="agent-card">
          <header>
            <h2>
              {data.admin && logins ? "Agent sign-ins" : "Recent activity"}
            </h2>
            {data.admin && (
              <div className="agent-switch">
                <button aria-pressed={logins} onClick={() => onlyLogins(true)}>
                  Sign-ins
                </button>
                <button
                  aria-pressed={!logins}
                  onClick={() => onlyLogins(false)}
                >
                  All activity
                </button>
              </div>
            )}
          </header>
          {!data.events.some(
            (e) => !data.admin || !logins || e.action === "token",
          ) && <p>No events yet.</p>}
          {data.events
            .filter((e) => !data.admin || !logins || e.action === "token")
            .map((e) => (
              <p key={e.digest}>
                {date(e.at)} · {data.agents.find((a) => a.id === e.agent)?.name}{" "}
                ·{" "}
                {e.summary ||
                  [
                    e.ip,
                    e.door,
                    e.action,
                    e.operation,
                    e.task,
                    e.outcome,
                    e.output,
                    e.flagged ? "Injection warning" : "",
                  ]
                    .filter(Boolean)
                    .join(" · ")}{" "}
                {e.actor && " · " + e.actor}
              </p>
            ))}
        </section>
      )}
    </section>
  );
}
