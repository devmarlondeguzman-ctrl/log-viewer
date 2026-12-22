"use client";

import { useState, type FormEvent } from "react";
import { formatDate } from "../shared/api";
import type { Application } from "../shared/types";

type Props = {
  applications: Application[];
  loading: boolean;
  error: string;
  onSave: (
    name: string,
    path: string,
    application: Application | null,
  ) => Promise<void>;
  onDelete: (application: Application) => void;
};

export default function ApplicationsPage({
  applications,
  loading,
  error,
  onSave,
  onDelete,
}: Props) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Application | null>(null);

  function openDialog(application: Application | null = null) {
    setEditing(application);
    setDialogOpen(true);
  }

  async function saveApplication(name: string, path: string) {
    await onSave(name, path, editing);
    setDialogOpen(false);
    setEditing(null);
  }

  return (
    <section>
      <div className="page-heading">
        <button className="button button-primary" onClick={() => openDialog()}>
          <span className="plus-icon">＋</span> Add application
        </button>
      </div>

      {error && (
        <div className="notice notice-error page-notice" role="alert">
          {error}
        </div>
      )}
      <div className="table-card">
        {loading ? (
          <div className="table-message">Loading applications…</div>
        ) : applications.length === 0 ? (
          <div className="empty-apps">
            <div className="empty-graphic">
              <span>＋</span>
            </div>
            <h3>No applications yet</h3>
            <p>Add a folder to start browsing its application logs.</p>
            <button
              className="button button-outline"
              onClick={() => openDialog()}
            >
              Add your first application <span>→</span>
            </button>
          </div>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>APPLICATION</th>
                  <th>FOLDER PATH</th>
                  <th>LAST UPDATED</th>
                  <th>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {applications.map((application) => (
                  <tr key={application.id}>
                    <td>
                      <div className="application-cell">
                        <span className="app-folder-icon">▰</span>
                        <span className="app-name">
                          {application.name}
                          <small>Application</small>
                        </span>
                      </div>
                    </td>
                    <td>
                      <code className="path-code" title={application.path}>
                        {application.path}
                      </code>
                    </td>
                    <td className="date-cell">
                      {application.updated_at
                        ? formatDate(application.updated_at)
                        : "—"}
                    </td>
                    <td>
                      <div className="row-actions">
                        <button
                          className="icon-button"
                          title="Edit application"
                          aria-label={`Edit ${application.name}`}
                          onClick={() => openDialog(application)}
                        >
                          ✎
                        </button>
                        <button
                          className="icon-button icon-danger"
                          title="Delete application"
                          aria-label={`Delete ${application.name}`}
                          onClick={() => onDelete(application)}
                        >
                          ×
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
        <ApplicationDialog
          mode={editing ? "edit" : "create"}
          application={editing}
          onClose={() => {
            setDialogOpen(false);
            setEditing(null);
          }}
          onSave={saveApplication}
        />
      )}
    </section>
  );
}

function ApplicationDialog({
  mode,
  application,
  onClose,
  onSave,
}: {
  mode: "create" | "edit";
  application: Application | null;
  onClose: () => void;
  onSave: (name: string, path: string) => Promise<void>;
}) {
  const [name, setName] = useState(application?.name ?? "");
  const [directory, setDirectory] = useState(application?.path ?? "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSaving(true);
    try {
      await onSave(name, directory);
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Could not save application.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="application-dialog-title"
      >
        <div className="modal-heading">
          <div>
            <div className="eyebrow">
              {mode === "create" ? "NEW CONNECTION" : "APPLICATION SETTINGS"}
            </div>
            <h2 id="application-dialog-title">
              {mode === "create" ? "Add application" : "Edit application"}
            </h2>
          </div>
          <button
            className="modal-close"
            onClick={onClose}
            aria-label="Close dialog"
          >
            ×
          </button>
        </div>

        {error && (
          <div className="notice notice-error" role="alert">
            {error}
          </div>
        )}
        <form className="modal-form" onSubmit={submit}>
          <label className="field">
            <span>Application name</span>
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g. BPLS / Helpcard / Others / API"
              maxLength={120}
              required
              autoFocus
            />
          </label>
          <label className="field">
            <span>Folder path</span>
            <input
              value={directory}
              onChange={(event) => setDirectory(event.target.value)}
              placeholder="e.g. C:\logs\helpcard"
              required
            />
           
          </label>
          <div className="modal-actions">
            <button
              type="button"
              className="button button-outline"
              onClick={onClose}
            >
              Cancel
            </button>
            <button className="button button-primary" disabled={saving}>
              {saving
                ? "Saving…"
                : mode === "create"
                  ? "Add application"
                  : "Save changes"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
