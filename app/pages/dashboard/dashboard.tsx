"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import ApplicationsPage from "../applications/applications";
import LogViewerPage from "../log-viewer/log-viewer";
import LoginPage from "../login/login";
import UserPage from "../user/user";
import { requestJson } from "../shared/api";
import type { Application, User } from "../shared/types";

type WorkspaceView = "applications" | "logs" | "users";

function canAccessView(user: User | null, view: WorkspaceView) {
  if (view === "applications") return user?.canAccessApplications === true;
  if (view === "logs") return user?.canAccessLogs === true;
  return user?.canAccessUsers === true;
}

function getFirstAccessibleView(user: User | null): WorkspaceView {
  if (user?.canAccessApplications) return "applications";
  if (user?.canAccessLogs) return "logs";
  return "users";
}

export default function Dashboard() {
  const [authView, setAuthView] = useState<"loading" | "login" | "ready">("loading");
  const [user, setUser] = useState<User | null>(null);
  const [initialError, setInitialError] = useState("");

  useEffect(() => {
    let active = true;
    async function initialize() {
      try {
        const session = await requestJson<{ user: User | null }>("/api/auth/session");
        if (!active) return;
        if (session.user) {
          setUser(session.user);
          setAuthView("ready");
        } else {
          setAuthView("login");
        }
      } catch (error) {
        if (!active) return;
        setInitialError(error instanceof Error ? error.message : "Unable to connect.");
        setAuthView("login");
      }
    }
    void initialize();
    return () => {
      active = false;
    };
  }, []);

  if (authView === "loading") {
    return (
      <main className="loading-screen">
        <div className="loading-mark">L</div>
      </main>
    );
  }

  if (authView !== "ready") {
    return (
      <LoginPage
        initialError={initialError}
        onAuthenticated={(authenticatedUser) => {
          setUser(authenticatedUser);
          setInitialError("");
          setAuthView("ready");
        }}
      />
    );
  }

  return (
    <Workspace
      user={user}
      onUserUpdate={(updatedUser) => setUser(updatedUser)}
      onLogout={() => {
        setUser(null);
        setAuthView("login");
      }}
    />
  );
}

function Workspace({
  user,
  onLogout,
  onUserUpdate,
}: {
  user: User | null;
  onLogout: () => void;
  onUserUpdate: (user: User) => void;
}) {
  const [view, setView] = useState<WorkspaceView>("applications");
  const [applications, setApplications] = useState<Application[]>([]);
  const [selectedAppId, setSelectedAppId] = useState("");
  const [loadingApps, setLoadingApps] = useState(true);
  const [appError, setAppError] = useState("");
  const [toast, setToast] = useState("");
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);

  const loadApplications = useCallback(async () => {
    setLoadingApps(true);
    setAppError("");
    try {
      const result = await requestJson<{ applications: Application[] }>("/api/applications");
      setApplications(result.applications);
    } catch (error) {
      setAppError(error instanceof Error ? error.message : "Could not load applications.");
    } finally {
      setLoadingApps(false);
    }
  }, []);

  useEffect(() => {
    if (!user?.canAccessApplications && !user?.canAccessLogs) {
      return;
    }
    let active = true;
    void requestJson<{ applications: Application[] }>("/api/applications")
      .then((result) => {
        if (active) setApplications(result.applications);
      })
      .catch((error: unknown) => {
        if (active) {
          setAppError(error instanceof Error ? error.message : "Could not load applications.");
        }
      })
      .finally(() => {
        if (active) setLoadingApps(false);
      });
    return () => {
      active = false;
    };
  }, [user?.canAccessApplications, user?.canAccessLogs]);

  async function saveApplication(
    name: string,
    path: string,
    application: Application | null,
  ) {
    const url = application ? `/api/applications/${application.id}` : "/api/applications";
    await requestJson(url, {
      method: application ? "PUT" : "POST",
      body: JSON.stringify({ name, path }),
    });
    await loadApplications();
    setToast(application ? "Application updated." : "Application added.");
    window.setTimeout(() => setToast(""), 3200);
  }

  async function deleteApplication(application: Application) {
    if (!window.confirm(`Delete “${application.name}” from the application list?`)) return;
    try {
      await requestJson(`/api/applications/${application.id}`, { method: "DELETE" });
      await loadApplications();
      setToast("Application deleted.");
      window.setTimeout(() => setToast(""), 3200);
    } catch (error) {
      setAppError(error instanceof Error ? error.message : "Could not delete application.");
    }
  }

  async function logout() {
    setLogoutError("");
    setLoggingOut(true);
    try {
      await requestJson("/api/auth/logout", { method: "POST" });
      onLogout();
    } catch (error) {
      setLogoutError(error instanceof Error ? error.message : "Could not sign out.");
    } finally {
      setLoggingOut(false);
    }
  }

  function openLogoutDialog() {
    setLogoutError("");
    setLogoutDialogOpen(true);
  }

  const activeView = canAccessView(user, view)
    ? view
    : getFirstAccessibleView(user);
  const viewTitle = activeView === "applications"
    ? "Application list"
    : activeView === "logs"
      ? "Log Viewer"
      : "User management";

  return (
    <div className="workspace">
      <aside className="sidebar">
        <Link className="sidebar-brand" href="/" aria-label="Logscope home">
          <Image
            className="brand-mark"
            src="/app-logo.png"
            alt=""
            width={31}
            height={31}
            priority
          />
          <span>Log Viewer</span>
        </Link>

        <nav className="side-nav" aria-label="Main navigation">
          {user?.canAccessApplications && (
            <button
              className={`side-link ${activeView === "applications" ? "active" : ""}`}
              onClick={() => setView("applications")}
            >
              <span className="nav-icon nav-grid"><i /><i /><i /><i /></span>
              <span>Application list</span>
            </button>
          )}
          {user?.canAccessLogs && (
            <button
              className={`side-link ${activeView === "logs" ? "active" : ""}`}
              onClick={() => setView("logs")}
            >
              <span className="nav-icon nav-lines"><i /><i /><i /></span>
              <span>Logs</span>
            </button>
          )}
          {user?.canAccessUsers && (
            <button
              className={`side-link ${activeView === "users" ? "active" : ""}`}
              onClick={() => setView("users")}
            >
              <span className="nav-icon nav-user-icon" aria-hidden="true" />
              <span>User management</span>
            </button>
          )}
        </nav>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumbs"><strong>{viewTitle}</strong></div>
          <div className="topbar-right">
            <button
              className="topbar-user"
              type="button"
              onClick={openLogoutDialog}
              aria-haspopup="dialog"
              aria-controls="logout-dialog"
              aria-label={`Sign out options for ${user?.name ?? "User"}`}
            >
              <div className="topbar-avatar" aria-hidden="true">
                {user?.name.slice(0, 1).toUpperCase() ?? "A"}
              </div>
              <span className="topbar-user-name">{user?.name ?? "User"}</span>
            </button>
          </div>
        </header>

        <div className="page-content">
          {activeView === "applications" ? (
            <ApplicationsPage
              applications={applications}
              loading={loadingApps}
              error={appError}
              onSave={saveApplication}
              onDelete={deleteApplication}
            />
          ) : activeView === "logs" ? (
            <LogViewerPage
              applications={applications}
              selectedAppId={selectedAppId}
              appError={appError}
              onSelectApplication={setSelectedAppId}
            />
          ) : (
            <UserPage
              currentUser={user}
              onCurrentUserUpdate={onUserUpdate}
            />
          )}
        </div>
      </main>
      {toast && <div className="toast"><span className="toast-check">✓</span>{toast}</div>}
      {logoutDialogOpen && (
        <div
          className="modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setLogoutDialogOpen(false);
            }
          }}
        >
          <section
            id="logout-dialog"
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="logout-dialog-title"
          >
            <div className="modal-heading">
              <div>
                <div className="eyebrow">ACCOUNT</div>
                <h2 id="logout-dialog-title">Sign out?</h2>
              </div>
              <button
                className="modal-close"
                onClick={() => setLogoutDialogOpen(false)}
                aria-label="Close dialog"
                disabled={loggingOut}
              >
                ×
              </button>
            </div>
            <p className="modal-description">
              Are you sure you want to sign out, {user?.name ?? "User"}?
            </p>
            {logoutError && (
              <div className="notice notice-error" role="alert">
                {logoutError}
              </div>
            )}
            <div className="modal-actions">
              <button
                className="button button-outline"
                onClick={() => setLogoutDialogOpen(false)}
                disabled={loggingOut}
              >
                Cancel
              </button>
              <button
                className="button button-primary"
                onClick={() => void logout()}
                disabled={loggingOut}
              >
                {loggingOut ? "Signing out…" : "Sign out"}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
