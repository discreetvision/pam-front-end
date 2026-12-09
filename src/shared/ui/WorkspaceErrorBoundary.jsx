import { Component } from "react";

export default class WorkspaceErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;

    return (
      <main className="pam-recovery">
        <section role="alert" className="pam-recovery-card">
          <h1>Workspace couldn’t load</h1>
          <p>Reload the page to try again. If the problem continues, contact your PAM administrator.</p>
          <button type="button" onClick={() => window.location.reload()}>Reload workspace</button>
        </section>
      </main>
    );
  }
}
