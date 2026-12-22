"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { formatDate, requestJson } from "../shared/api";
import type { ManagedUser, User } from "../shared/types";

type UserFormValues = {
  name: string;
  email: string;
  password: string;
  isActive: boolean;
  roleName: string;
  canAccessApplications: boolean;
  canAccessLogs: boolean;
  canAccessUsers: boolean;
};

export default function UserPage({
  currentUser,
  onCurrentUserUpdate,
}: {
  currentUser: User | null;
  onCurrentUserUpdate: (user: User) => void;
}) {
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<ManagedUser | null>(null);

  const loadUsers = useCallback(async () => {
    setError("");
    try {
      const result = await requestJson<{ users: ManagedUser[] }>("/api/users");
      setUsers(result.users);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load users.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void requestJson<{ users: ManagedUser[] }>("/api/users")
      .then((result) => {
        if (active) setUsers(result.users);
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : "Could not load users.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function saveUser(values: UserFormValues) {
    const url = editing ? `/api/users/${editing.id}` : "/api/users";
    const method = editing ? "PUT" : "POST";
    const result = await requestJson<{ user: ManagedUser }>(url, {
      method,
      body: JSON.stringify(values),
    });
    await loadUsers();
    setDialogOpen(false);
    setEditing(null);
    if (result.user.id === currentUser?.id) {
      onCurrentUserUpdate(result.user);
    }
  }

  async function setUserStatus(user: ManagedUser) {
    if (currentUser?.id === user.id) return;
    const isActive = !user.isActive;
    if (
      user.isActive &&
      !window.confirm(`Deactivate ${user.name}? They will no longer be able to sign in.`)
    ) {
      return;
    }

    setError("");
    try {
      const result = await requestJson<{ user: ManagedUser }>(`/api/users/${user.id}`, {
        method: "PUT",
        body: JSON.stringify({
          name: user.name,
          email: user.email,
          isActive,
          roleName: user.roleName,
          canAccessApplications: user.canAccessApplications,
          canAccessLogs: user.canAccessLogs,
          canAccessUsers: user.canAccessUsers,
        }),
      });
      setUsers((currentUsers) =>
        currentUsers.map((current) =>
          current.id === result.user.id ? { ...current, ...result.user } : current,
        ),
      );
    } catch (updateError) {
      setError(
        updateError instanceof Error ? updateError.message : "Could not update user status.",
      );
    }
  }

  const activeCount = users.filter((item) => item.isActive).length;

  return (
    <section>
      <div className="page-heading">
   
        <button
          className="button button-primary"
          onClick={() => {
            setEditing(null);
            setDialogOpen(true);
          }}
        >
          <span className="plus-icon">＋</span> Add user
        </button>
      </div>
      {error && <div className="notice notice-error page-notice" role="alert">{error}</div>}
      <div className="table-card">
        <div className="table-heading">
          <div><h2>User accounts</h2><p>{activeCount} active · {users.length - activeCount} inactive</p></div>
          <span className="table-total">{users.length} {users.length === 1 ? "USER" : "USERS"}</span>
        </div>
        {loading ? (
          <div className="table-message">Loading users…</div>
        ) : users.length === 0 ? (
          <div className="table-message">No users found.</div>
        ) : (
          <div className="table-scroll">
            <table className="user-table">
              <thead><tr><th>USER</th><th>ROLE</th><th>STATUS</th><th>CREATED</th><th><span className="sr-only">Actions</span></th></tr></thead>
              <tbody>
                {users.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <div className="user-table-cell">
                        <span className="avatar">{item.name.slice(0, 1).toUpperCase()}</span>
                        <span className="app-name">
                          {item.name}
                          {item.id === currentUser?.id && <small>You</small>}
                          <small>{item.email}</small>
                        </span>
                      </div>
                    </td>
                    <td>
                      <span className="role-name">{item.roleName}</span>
                      <small className="role-pages">{formatPageAccess(item)}</small>
                    </td>
                    <td><span className={`status-pill ${item.isActive ? "status-active" : "status-inactive"}`}>{item.isActive ? "Active" : "Inactive"}</span></td>
                    <td className="date-cell">{formatDate(item.createdAt)}</td>
                    <td>
                      <div className="user-actions">
                        <button
                          className="button button-outline user-action-button"
                          onClick={() => {
                            setEditing(item);
                            setDialogOpen(true);
                          }}
                        >
                          Edit
                        </button>
                        <button
                          className={`button button-outline user-action-button ${item.isActive ? "deactivate-action" : ""}`}
                          onClick={() => void setUserStatus(item)}
                          disabled={item.id === currentUser?.id}
                        >
                          {item.id === currentUser?.id ? "Current user" : item.isActive ? "Deactivate" : "Activate"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {dialogOpen && (
        <UserDialog
          user={editing}
          isCurrentUser={editing?.id === currentUser?.id}
          onClose={() => {
            setDialogOpen(false);
            setEditing(null);
          }}
          onSave={saveUser}
        />
      )}
    </section>
  );
}

function UserDialog({
  user,
  isCurrentUser,
  onClose,
  onSave,
}: {
  user: ManagedUser | null;
  isCurrentUser: boolean;
  onClose: () => void;
  onSave: (values: UserFormValues) => Promise<void>;
}) {
  const [name, setName] = useState(user?.name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [password, setPassword] = useState("");
  const [isActive, setIsActive] = useState(user?.isActive ?? true);
  const [roleName, setRoleName] = useState(user?.roleName ?? "User");
  const [canAccessApplications, setCanAccessApplications] = useState(
    user?.canAccessApplications ?? true,
  );
  const [canAccessLogs, setCanAccessLogs] = useState(user?.canAccessLogs ?? true);
  const [canAccessUsers, setCanAccessUsers] = useState(user?.canAccessUsers ?? false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSaving(true);
    try {
      await onSave({
        name,
        email,
        password,
        isActive,
        roleName,
        canAccessApplications,
        canAccessLogs,
        canAccessUsers,
      });
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save user.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="modal" role="dialog" aria-modal="true" aria-labelledby="user-dialog-title">
        <div className="modal-heading">
          <div><div className="eyebrow">{user ? "ACCOUNT SETTINGS" : "WORKSPACE ACCESS"}</div><h2 id="user-dialog-title">{user ? "Edit user" : "Add user"}</h2></div>
          <button className="modal-close" onClick={onClose} aria-label="Close dialog">×</button>
        </div>
        {/* <p className="modal-description">{user ? "Update account details, status, or password." : "Create an account with access to this workspace."}</p> */}
        {error && <div className="notice notice-error" role="alert">{error}</div>}
        <form className="modal-form" onSubmit={submit}>
          <label className="field"><span>Name</span><input value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" maxLength={120} required autoFocus /></label>
          <label className="field"><span>Email address</span><input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" required /></label>
          <label className="field">
            <span>Role</span>
            <input
              value={roleName}
              onChange={(event) => setRoleName(event.target.value)}
              maxLength={120}
              required
              placeholder="For example: Log Viewer"
            />
          </label>
          <fieldset className="page-access-fieldset">
            <legend>Pages this role can access</legend>
            <label>
              <input
                type="checkbox"
                checked={canAccessApplications}
                onChange={(event) => setCanAccessApplications(event.target.checked)}
              />
              <span>Application list</span>
            </label>
            <label>
              <input
                type="checkbox"
                checked={canAccessLogs}
                onChange={(event) => setCanAccessLogs(event.target.checked)}
              />
              <span>Log Viewer</span>
            </label>
            <label>
              <input
                type="checkbox"
                checked={canAccessUsers}
                onChange={(event) => setCanAccessUsers(event.target.checked)}
                disabled={isCurrentUser}
              />
              <span>User management</span>
            </label>
            {isCurrentUser}
          </fieldset>
          <label className="field">
            <span>{user ? "New password" : "Password"}</span>
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="new-password"
              minLength={password || !user ? 12 : undefined}
              required={!user}
              placeholder={user ? "Leave blank to keep current password" : "At least 12 characters"}
            />
          </label>
          <label className="field">
            <span>Account status</span>
            <select
              className="user-status-select"
              value={isActive ? "active" : "inactive"}
              onChange={(event) => setIsActive(event.target.value === "active")}
              disabled={isCurrentUser}
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
            {isCurrentUser}
          </label>
          <div className="modal-actions"><button type="button" className="button button-outline" onClick={onClose}>Cancel</button><button className="button button-primary" disabled={saving || (!canAccessApplications && !canAccessLogs && !canAccessUsers)}>{saving ? "Saving…" : user ? "Save changes" : "Create user"}</button></div>
        </form>
      </section>
    </div>
  );
}

function formatPageAccess(user: ManagedUser) {
  const pages = [
    user.canAccessApplications ? "Application list" : "",
    user.canAccessLogs ? "Log Viewer" : "",
    user.canAccessUsers ? "User management" : "",
  ].filter(Boolean);
  return pages.join(", ");
}
