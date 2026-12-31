# M4 Blender worker

Use a trusted script running inside Blender. Launch with background mode, factory startup, disabled auto-execution and a nonzero Python exception exit code. Pass validated job data after the argument separator. For [start,end) use Blender frames 1 through end-start inclusive and map output index i to start+i-1. Emit machine-readable events on a dedicated prefix. Keep diagnostic output separate.
