import { lazy, Suspense, useEffect, useState } from "react";
import PamApp from "../features/pam/PamApp";
import { AdminAuthPage } from "../features/auth/AdminAuthPage";
import { clearStoredSession, readStoredSession, writeStoredSession } from "../features/auth/authStorage";
import { adminAuthApi } from "../features/auth/adminAuthApi";
import { AdminInvitationPage } from "../features/auth/AdminInvitationPage";
import SolutionFooter from "../components/SolutionFooter";
import { pagePath } from "../features/pam/routes.mjs";
const TeamLeadWorkspace = lazy(() => import('../features/workspace/TeamLeadWorkspace'));
import UserPortal from '../features/user/UserPortal';

export default function App() {
  const [session, setSession] = useState(() => readStoredSession());
  const [profile, setProfile] = useState(null);
  const [userVerification, setUserVerification] = useState(null);
  const [signInFeedback, setSignInFeedback] = useState({});
  const invitationRoute = window.location.pathname === "/admin/invitation";
  const userRoute = window.location.pathname === '/user' || window.location.pathname.startsWith('/user/');
  const invitationToken = new URLSearchParams(window.location.search).get("token") || "";

  useEffect(() => {
    if (userRoute || !session?.token) {
      setProfile(null);
      return;
    }

    let isMounted = true;

    adminAuthApi
      .me(session.token)
      .then((response) => {
        if (isMounted) {
          setProfile(response.admin || response.data?.admin || null);
        }
      })
      .catch((error) => {
        if (isMounted && error.status === 401) {
          clearStoredSession();
          setSession(null);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [session?.token, userRoute]);

  const handleAuthenticated = (nextSession) => {
    setSignInFeedback({});
    window.history.replaceState(null, "", pagePath("Dashboard"));
    setProfile(null);
    const safeSession = {
      token: nextSession.token,
      expiresIn: nextSession.expiresIn,
      admin: nextSession.admin,
    };

    writeStoredSession(safeSession);
    setSession(safeSession);
  };

  const handleLogout = async () => {
    const token = session?.token;
    if (!token) return;
    setSignInFeedback({});
    clearStoredSession();
    setSession(null);
    setProfile(null);
    try {
      await adminAuthApi.logout(token);
      setSignInFeedback({ message: "You signed out successfully." });
    } catch (error) {
      setSignInFeedback(error.status === 401
        ? { message: "Your session has ended." }
        : { error: "You signed out on this device. PAM couldn’t confirm that the server session closed." });
    }
  };

  const renderSignIn = (error, message) => <AdminAuthPage onAuthenticated={handleAuthenticated} onUserVerification={setUserVerification} initialError={error || signInFeedback.error} initialMessage={message || signInFeedback.message}/>;
  if (userRoute || userVerification) {
    return <UserPortal pending={userVerification} onVerificationEnd={() => setUserVerification(null)} renderSignIn={renderSignIn}/>;
  }
  if (invitationRoute) {
    return (
      <div className="flex min-h-screen flex-col">
        <AdminInvitationPage token={invitationToken} />
        <SolutionFooter />
      </div>
    );
  }

  if (!session?.token) {
    return renderSignIn();
  }

  if ((profile || session.admin)?.role === 'Lead') return <Suspense fallback={<p role="status" className="p-8">Loading team workspace...</p>}><TeamLeadWorkspace token={session.token} profile={profile || session.admin} onLogout={handleLogout}/></Suspense>;

  return <PamApp onSignOut={handleLogout} adminProfile={profile || session.admin} accessToken={session.token} />;
}
