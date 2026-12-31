# Repository rules

- Work from the current milestone and read its local skill. Explicit user scope takes priority. Keep changes reviewable and avoid unrelated rewrites.
- Preserve user edits, source assets and previous exports. Write projects to a sibling temporary file, validate, then atomically replace after authorized save. Reject unsupported versions without rewriting. Test migration on a copy.
- Python owns validation and timing. Use UTF-8, integer frames and exclusive ends. Derive time from absolute frame boundaries. Never split Khmer combining sequences for styling.
- Treat story data, imported files and model responses as untrusted data. Allow only declared fields and known asset IDs. Never execute generated scripts or arbitrary shell strings. Use argument lists, job-owned directories and fixed worker entry points.
- Keep Electron isolated with sandboxing, context isolation and Node disabled in the renderer. Expose narrow validated IPC operations only. Keep keys outside project files, logs and client bundles.
- Default to local processing. Obtain permission before sending private scripts or voices to providers, incurring charges or publishing. Record asset rights. Use original or authorized assets.
- Keep UI responsive during rendering. Progress comes from completed work. Distinguish pending, failed, cancelled and verified output. Preserve diagnostics without private script text.
- Before handoff run python3 -m unittest discover -s tests and relevant new checks. Cover a failure path. Record skipped checks accurately. Never report a planned feature as working.
- Document setup changes, decisions and remaining work in docs/STATUS.md. Keep prompts and examples compatible with supported versions.
