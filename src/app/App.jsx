import { useEffect, useState } from "react";
import PamApp from "../features/pam/PamApp";
import { AdminAuthPage } from "../features/auth/AdminAuthPage";
import { clearStoredSession, readStoredSession, writeStoredSession } from "../features/auth/authStorage";
import { adminAuthApi } from "../features/auth/adminAuthApi";

export default function App() {
  const [session, setSession] = useState(() => readStoredSession());
  const [profile, setProfile] = useState(null);

  useEffect(() => {
    if (!session?.token) {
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
  }, [session?.token]);

  const handleAuthenticated = (nextSession) => {
    const safeSession = {
      token: nextSession.token,
      expiresIn: nextSession.expiresIn,
      admin: nextSession.admin,
    };

    writeStoredSession(safeSession);
    setSession(safeSession);
  };

  const handleLogout = () => {
    if (session?.token) adminAuthApi.logout(session.token).catch(() => {});
    clearStoredSession();
    setSession(null);
    setProfile(null);
  };

  if (!session?.token) {
    return <AdminAuthPage onAuthenticated={handleAuthenticated} />;
  }

  return <PamApp onSignOut={handleLogout} adminProfile={profile || session.admin} accessToken={session.token} />;
}
