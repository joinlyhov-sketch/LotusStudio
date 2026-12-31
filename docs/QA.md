# Regression checklist

- Run the Python suite from a clean extraction. The market sample should export three captions covering six seconds without gaps.
- Inspect frames 1, 48 and 108. Check the text against the fixture at native resolution. Inspect the Khmer font fallback and ensure no cut-off marks.
- Test 24, 25 and 30 fps, a one-frame shot, the one-hour limit, duplicate IDs and malformed input. Preserve the original file on failure.
- For the editor, test keyboard-only operation, cancelled file dialogs, unsaved edits, paths containing spaces and Khmer, and reopening a saved copy.
- For production, interrupt a render, change one shot and resume. Verify stale frames are discarded. Inspect exported media with ffprobe and play it outside the editor.
- Record command, environment, expected result, observed result and pass, fail or untested for every applicable check.
