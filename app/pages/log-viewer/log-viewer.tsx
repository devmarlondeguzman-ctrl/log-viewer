"use client";

import { useEffect, useState } from "react";
import { formatBytes, formatDate, requestJson } from "../shared/api";
import type { Application, LogContent, LogFile } from "../shared/types";

export default function LogViewerPage({
  applications,
  selectedAppId,
  appError,
  onSelectApplication,
}: {
  applications: Application[];
  selectedAppId: string;
  appError: string;
  onSelectApplication: (id: string) => void;
}) {
  const [files, setFiles] = useState<LogFile[]>([]);
  const [selectedLog, setSelectedLog] = useState<LogContent | null>(null);
  const [selectedLogAppId, setSelectedLogAppId] = useState("");
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [loadingLog, setLoadingLog] = useState(false);
  const [loadingEarlier, setLoadingEarlier] = useState(false);
  const [logError, setLogError] = useState("");
  const [wrapLines, setWrapLines] = useState(true);

  const selectedApp =
    applications.find(
      (application) => String(application.id) === selectedAppId,
    ) ?? applications[0];
  const activeAppId = selectedApp ? String(selectedApp.id) : "";
  const visibleLog = selectedLogAppId === activeAppId ? selectedLog : null;

  useEffect(() => {
    if (!activeAppId) return;
    let active = true;
    void Promise.resolve().then(async () => {
      setLoadingFiles(true);
      setLogError("");
      setSelectedLog(null);
      setSelectedLogAppId("");
      try {
        const result = await requestJson<{ files: LogFile[] }>(
          `/api/applications/${activeAppId}/logs`,
        );
        if (active) setFiles(result.files);
      } catch (error) {
        if (active) {
          setLogError(error instanceof Error ? error.message : "Could not load log files.");
          setFiles([]);
        }
      } finally {
        if (active) setLoadingFiles(false);
      }
    });
    return () => {
      active = false;
    };
  }, [activeAppId]);

  async function openLog(file: LogFile) {
    if (!activeAppId) return;
    setLoadingLog(true);
    setLogError("");
    try {
      const result = await requestJson<LogContent>(
        `/api/applications/${activeAppId}/logs?file=${encodeURIComponent(file.name)}`,
      );
      setSelectedLog(result);
      setSelectedLogAppId(activeAppId);
    } catch (error) {
      setLogError(error instanceof Error ? error.message : "Could not read the selected log.");
    } finally {
      setLoadingLog(false);
    }
  }

  async function loadEarlier() {
    if (!activeAppId || !visibleLog?.hasEarlier) return;
    const currentLog = visibleLog;
    setLoadingEarlier(true);
    setLogError("");
    try {
      const earlier = await requestJson<LogContent>(
        `/api/applications/${activeAppId}/logs?file=${encodeURIComponent(currentLog.name)}&before=${currentLog.startOffset}`,
      );
      setSelectedLog({
        ...currentLog,
        ...earlier,
        content: `${earlier.content}${earlier.content && !earlier.content.endsWith("\n") ? "\n" : ""}${currentLog.content}`,
        endOffset: currentLog.endOffset,
      });
    } catch (error) {
      setLogError(error instanceof Error ? error.message : "Could not load earlier log lines.");
    } finally {
      setLoadingEarlier(false);
    }
  }

  return (
    <section>
      <div className="page-heading log-heading">
       
        <label className="app-select-wrap">
          <span>APPLICATION</span>
          <select
            value={activeAppId}
            onChange={(event) => onSelectApplication(event.target.value)}
            disabled={applications.length === 0}
          >
            {applications.length === 0 && <option value="">No applications</option>}
            {applications.map((application) => (
              <option key={application.id} value={application.id}>{application.name}</option>
            ))}
          </select>
        </label>
      </div>
      {appError && <div className="notice notice-error page-notice" role="alert">{appError}</div>}
      <div className="log-workbench">
        <aside className="file-browser">
          <div className="file-browser-heading">
            <div><h2>Text files</h2><span>{selectedApp?.name ?? "Select an application"}</span></div>
            <span className="file-count">{files.length}</span>
          </div>
          <div className="file-browser-path" title={selectedApp?.path}>{selectedApp?.path ?? "Choose an application to view logs"}</div>
          {logError && <div className="notice notice-error file-notice" role="alert">{logError}</div>}
          <div className="file-list">
            {loadingFiles ? (
              <div className="file-list-empty">Loading text files…</div>
            ) : applications.length === 0 ? (
              <div className="file-list-empty">Add an application to see its logs.</div>
            ) : files.length === 0 ? (
              <div className="file-list-empty">No .log, .txt, .out, or .err files in this folder.</div>
            ) : files.map((file) => (
              <button
                key={file.name}
                className={`file-item ${visibleLog?.name === file.name ? "selected" : ""}`}
                onClick={() => void openLog(file)}
              >
                <span className="file-icon"><i /></span>
                <span className="file-item-copy"><strong>{file.name}</strong><small>{formatBytes(file.size)} <i /> {formatDate(file.modifiedAt)}</small></span>
                <span className="file-arrow">›</span>
              </button>
            ))}
          </div>
          <div className="file-browser-foot"><span className="status-dot" /> Showing files in this folder only</div>
        </aside>
        <section className="log-viewer">
          <div className="viewer-toolbar">
            <div className="viewer-file">
              <span className="file-icon file-icon-small"><i /></span>
              <div><strong>{visibleLog?.name ?? "No file selected"}</strong><span>{visibleLog ? `${formatBytes(visibleLog.size)} · Modified ${formatDate(visibleLog.modifiedAt)}` : "Select a file from the list to view its contents"}</span></div>
            </div>
            {visibleLog && (
              <div className="viewer-actions">
                <label className="wrap-checkbox">
                  <input
                    type="checkbox"
                    checked={wrapLines}
                    onChange={(event) => setWrapLines(event.target.checked)}
                  />
                  <span>Wrap</span>
                </label>
                <a
                  className="button button-outline download-button"
                  href={`/api/applications/${activeAppId}/logs?file=${encodeURIComponent(visibleLog.name)}&download=1`}
                  download={visibleLog.name}
                  aria-label={`Download ${visibleLog.name}`}
                >
                  <svg aria-hidden="true" viewBox="0 0 16 16" fill="none">
                    <path
                      d="M8 2.5v7m0 0 2.75-2.75M8 9.5 5.25 6.75M3 10.5v2.25c0 .41.34.75.75.75h8.5c.41 0 .75-.34.75-.75V10.5"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <span>Download</span>
                </a>
                
              </div>
            )}
          </div>
          <div className="code-surface">
            {loadingLog ? (
              <div className="viewer-empty"><div className="empty-file-icon">···</div><strong>Opening log file</strong><span>Loading file contents…</span></div>
            ) : visibleLog ? (
              <>
                {visibleLog.hasEarlier && (
                  <button
                    className="load-earlier-button"
                    onClick={() => void loadEarlier()}
                    disabled={loadingEarlier}
                  >
                    {loadingEarlier ? "Loading earlier lines…" : "↑  Load earlier lines"}
                  </button>
                )}
                <div
                  className={`code-lines ${wrapLines ? "wrap-lines" : "no-wrap-lines"}`}
                  role="region"
                  aria-label={`${visibleLog.name} contents`}
                  tabIndex={0}
                >
                  {visibleLog.content.split(/\r?\n/).map((line, index) => (
                    <div className="code-line" key={index}><span className="line-number">{index + 1}</span><code>{line || " "}</code></div>
                  ))}
                </div>
              </>
            ) : (
              <div className="viewer-empty">
                <div className="empty-file-icon"><span /></div>
                <strong>Your log preview will appear here</strong>
                <span>Choose a text file from the list to get started.</span>
              </div>
            )}
          </div>
          <div className="viewer-status"><span><i /> UTF-8</span><span>{visibleLog ? `${visibleLog.content.split(/\r?\n/).length} lines loaded` : "Ready"}</span><span>256 KB / LOAD</span></div>
        </section>
      </div>
    </section>
  );
}
