"""Fixed asset-ingest worker invoked with a path chosen in a native dialog."""
import json
import subprocess
import sys
import wave

from .media import intake
from .project import ProjectError

request = json.load(sys.stdin)
try:
    result = {"ok": True, **intake(request["source"], request["root"], request["kind"],
                                   request["creator"], request["license"], request["fps"])}
except ProjectError as error:
    result = {"ok": False, "code": error.code, "message": str(error)}
except FileNotFoundError:
    result = {"ok": False, "code": "media_tool", "message": "The selected file or FFprobe is unavailable."}
except (OSError, ValueError, EOFError, wave.Error, subprocess.SubprocessError):
    result = {"ok": False, "code": "media_error", "message": "Could not read the selected media. Check its format."}
print(json.dumps(result))
