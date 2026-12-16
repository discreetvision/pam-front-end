import { useEffect, useState } from "react";
import { Bot, KeyRound, UserRound, FileUp } from "lucide-react";
import {
  workspaceApi,
  downloadFile,
  downloadReport,
} from "../../shared/api/workspaceApi";
import { navigateBrowser } from "../../app/routing/useBrowserRoute";
const base = "/api/v1/agents/admin";
const defaults = {
  name: "",
  purpose: "",
  owner: "",
  department: "",
  environment: "unspecified",
  notes: "",
  doors: ["rest"],
  second: false,
  expires: "",
  publicKey: "",
  certificate: "",
  directoryId: null,
};
export function identityDraft(a) {
  const d = new Date(a.expires);
  return {
    ...Object.fromEntries(
      Object.keys(defaults).map((k) => [k, a[k] ?? defaults[k]]),
    ),
    id: a.id,
    revision: a.revision,
    expires: new Date(d - d.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16),
  };
}
export function AgentForm({ draft = defaults, data, submit, cancel, busy }) {
  const [f, set] = useState({ ...defaults, ...draft }),
    [mode, auth] = useState("generate");
  const change = (key, value) => set((old) => ({ ...old, [key]: value }));
  function text(key, label, required = true, maxLength = 160) {
    return (
      <label>
        {label}
        <input
          required={required}
          maxLength={maxLength}
          value={f[key]}
          onChange={(e) => change(key, e.target.value)}
        />
      </label>
    );
  }
  return (
    <form
      className="agent-enroll"
      onSubmit={(e) => {
        e.preventDefault();
        submit({
          ...f,
          publicKey: mode === "upload" ? f.publicKey : "",
          certificate: mode === "certificate" ? f.certificate : "",
          expires: new Date(f.expires).toISOString(),
        });
      }}
    >
      <section className="agent-card">
        <h2>
          <Bot size={18} />
          Agent identity
        </h2>
        <div className="agent-fields">
          {text("name", "Agent name")}
          {text("purpose", "Purpose")}
          {text("department", "Department", false, 120)}
          <label>
            Environment
            <select
              value={f.environment}
              onChange={(e) => change("environment", e.target.value)}
            >
              {[
                "unspecified",
                "production",
                "staging",
                "development",
                "test",
              ].map((v) => (
                <option key={v} value={v}>
                  {v === "unspecified"
                    ? "Select environment"
                    : v[0].toUpperCase() + v.slice(1)}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label>
          Notes
          <textarea
            rows={2}
            maxLength={500}
            value={f.notes}
            onChange={(e) => change("notes", e.target.value)}
          />
        </label>
      </section>
      <section className="agent-card">
        <h2>
          <UserRound size={18} />
          Ownership and expiry
        </h2>
        <div className="agent-fields">
          <label>
            Owner
            <select
              required
              value={f.owner}
              onChange={(e) => change("owner", e.target.value)}
            >
              <option value="">Choose an administrator or team lead</option>
              {data.users.map((u) => (
                <option value={u.id} key={u.id}>
                  {u.displayName} · {u.role === "Lead" ? "Team Lead" : "Admin"}
                </option>
              ))}
            </select>
          </label>
          <label>
            Expires · local time
            <input
              type="datetime-local"
              required
              value={f.expires}
              onChange={(e) => change("expires", e.target.value)}
            />
          </label>
        </div>
        <label className="agent-check">
          <input
            type="checkbox"
            checked={f.second}
            onChange={(e) => change("second", e.target.checked)}
          />
          Require a second administrator to approve activation
        </label>
      </section>
      <section className="agent-card">
        <h2>
          <KeyRound size={18} />
          Authentication
        </h2>
        <div className="agent-buttons">
          {["rest", "mcp"].map((d) => (
            <label key={d} className="agent-check">
              <input
                type="checkbox"
                checked={f.doors.includes(d)}
                onChange={(e) =>
                  change(
                    "doors",
                    e.target.checked
                      ? [...f.doors, d]
                      : f.doors.filter((v) => v !== d),
                  )
                }
              />
              {d.toUpperCase()}
            </label>
          ))}
        </div>
        {!f.doors.length && <p role="alert">Choose REST, MCP or both.</p>}
        {!f.id && (
          <>
            <label>
              Identity verification
              <select value={mode} onChange={(e) => auth(e.target.value)}>
                <option value="generate">Generate an Ed25519 key pair</option>
                <option value="upload">Use an existing public key</option>
                <option value="certificate">
                  Use a client certificate (mTLS)
                </option>
              </select>
            </label>
            {mode === "generate" ? (
              <p>Saving starts a one-time private key download.</p>
            ) : mode === "upload" ? (
              <label>
                Ed25519 public key file (.pem)
                <input
                  type="file"
                  accept=".pem,.pub"
                  required
                  onChange={async (e) => {
                    const input = e.currentTarget,
                      file = input.files[0];
                    change("publicKey", "");
                    input.setCustomValidity(
                      "Choose a valid Ed25519 public key file.",
                    );
                    if (!file || file.size > 1024) return;
                    const value = (await file.text()).trim();
                    if (
                      input.files[0] !== file ||
                      !/^-----BEGIN PUBLIC KEY-----[\sA-Za-z0-9+/=]+-----END PUBLIC KEY-----$/.test(
                        value,
                      )
                    )
                      return;
                    input.setCustomValidity("");
                    change("publicKey", value);
                  }}
                />
              </label>
            ) : (
              <label>
                Certificate SHA-256 fingerprint
                <input
                  required
                  type="password"
                  autoComplete="off"
                  pattern="[a-fA-F0-9]{64}"
                  placeholder="64 hexadecimal characters"
                  value={f.certificate}
                  onChange={(e) => change("certificate", e.target.value)}
                />
              </label>
            )}
          </>
        )}
      </section>
      <div className="agent-note">
        {f.id
          ? "Changes close current sessions and require fresh activation."
          : "New agents start pending with no asset access."}
      </div>
      <div className="agent-buttons">
        <button
          className="rw-action rw-primary"
          disabled={busy || !f.doors.length}
        >
          {busy ? "Saving…" : f.id ? "Save changes" : "Add Agent"}
        </button>
        <button
          type="button"
          className="rw-action"
          disabled={busy}
          onClick={cancel}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
export function ImportAgents({ token, refresh }) {
  const [text, set] = useState(""),
    [rows, results] = useState([]),
    [error, fail] = useState(""),
    [busy, wait] = useState(false),
    [done, finish] = useState(false);
  async function run(commit) {
    wait(true);
    fail("");
    try {
      const r = await workspaceApi(base + "/import", token, "POST", {
        text,
        commit,
      });
      results(r.results);
      finish(commit);
      if (commit) await refresh();
    } catch (e) {
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  return (
    <section className="agent-card">
      <header>
        <h2>
          <FileUp size={18} />
          Import agent identities
        </h2>
        <button
          className="rw-action"
          onClick={() =>
            downloadFile(
              "agents.csv",
              new Blob([
                "name,purpose,owner,expires,doors,second,department,environment,publicKey,certificate\r\n",
              ]),
            )
          }
        >
          CSV template
        </button>
      </header>
      <p>
        CSV or JSON · Up to 100 agents. Include name, purpose, owner email,
        future UTC expiry, and REST, MCP or REST|MCP. Supply a public key (PEM)
        or certificate fingerprint for each agent.
      </p>
      <p>
        Optional fields include second (true or false), department, environment
        and notes. Use ISO dates such as 2028-01-01T00:00:00Z.
      </p>
      <input
        type="file"
        accept=".csv,.json"
        disabled={busy}
        onChange={async (e) => {
          const file = e.target.files[0];
          results([]);
          finish(false);
          set("");
          fail("");
          if (!file) return;
          if (file.size > 250000) return fail("File exceeds 250 KB.");
          const value = await file.text();
          if (/PRIVATE KEY/i.test(value))
            return fail("Private keys cannot be imported.");
          set(value);
        }}
      />
      <div className="agent-buttons">
        <button
          className="rw-action"
          disabled={!text || busy || done}
          onClick={() => run(false)}
        >
          Preview
        </button>
        {rows.length > 0 && (
          <>
            <button
              disabled={busy || done || !rows.some((r) => r.status === "Ready")}
              className="rw-action rw-primary"
              onClick={() => run(true)}
            >
              Import ready agents
            </button>
            <button
              className="rw-action"
              onClick={() =>
                downloadReport(
                  "agent-results.csv",
                  ["Row", "Name", "Status", "Message", "Agent ID"],
                  rows.map((r) => [r.row, r.name, r.status, r.message, r.id]),
                )
              }
            >
              Download report
            </button>
          </>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
      {rows.map((r) => (
        <p key={r.row}>
          {r.row} · {r.name} · {r.status} {r.message}
        </p>
      ))}
    </section>
  );
}
export function DirectoryAgents({ token, data, select }) {
  const [rows, set] = useState(),
    [error, fail] = useState(""),
    [q, search] = useState("");
  useEffect(() => {
    workspaceApi(base + "/directory", token)
      .then((r) => set(r.entries))
      .catch((e) => fail(e.message));
  }, [token]);
  return (
    <section className="agent-card">
      <h2>Microsoft Entra service principals</h2>
      <p>Choose an enabled service identity already imported into PAM.</p>
      <input
        type="search"
        aria-label="Search directory"
        placeholder="Search by application or client ID"
        value={q}
        onChange={(e) => search(e.target.value)}
      />
      {error && <p role="alert">{error}</p>}
      {rows
        ?.filter((r) =>
          (r.name + " " + r.appId).toLowerCase().includes(q.toLowerCase()),
        )
        .map((r) => {
          const enrolled = data.agents.some((a) => a.directoryId === r.id);
          return (
            <header key={r.id}>
              <div>
                <strong>{r.name}</strong>
                <p>
                  {r.source} · {r.appId}
                </p>
              </div>
              <button
                disabled={enrolled}
                className="rw-action"
                onClick={() => select({ name: r.name, directoryId: r.id })}
              >
                {enrolled ? "Enrolled" : "Add Agent"}
              </button>
            </header>
          );
        })}
      {!rows?.length && (
        <button
          className="rw-action"
          onClick={() => navigateBrowser("/accounts/directory")}
        >
          Open directory import
        </button>
      )}
    </section>
  );
}
