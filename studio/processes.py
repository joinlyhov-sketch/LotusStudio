"""Portable worker leases and media executable selection."""
from contextlib import contextmanager
import errno
import os
from pathlib import Path
import signal
import subprocess
import sys


@contextmanager
def job_lease(job):
    with (Path(job) / "worker.lock").open("a+b") as lock:
        try:
            if os.name == "nt":
                import msvcrt
                if os.fstat(lock.fileno()).st_size == 0:
                    lock.write(b"\0")
                    lock.flush()
                lock.seek(0)
                msvcrt.locking(lock.fileno(), msvcrt.LK_NBLCK, 1)
            else:
                import fcntl
                fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except OSError as error:
            if error.errno not in (errno.EACCES, errno.EAGAIN, errno.EDEADLK):
                raise
            yield False
        else:
            yield True


def stop_child(child):
    if child.poll() is not None:
        return
    if os.name == "nt":
        taskkill = Path(os.environ.get("SystemRoot", r"C:\Windows")) / "System32" / "taskkill.exe"
        try:
            subprocess.run([str(taskkill), "/PID", str(child.pid), "/T", "/F"], timeout=4,
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        except (OSError, subprocess.TimeoutExpired):
            pass
        if child.poll() is None:
            child.kill()
        child.wait()
        return
    try:
        os.killpg(child.pid, signal.SIGTERM)
        child.wait(timeout=4)
    except ProcessLookupError:
        child.wait()
    except subprocess.TimeoutExpired:
        try:
            os.killpg(child.pid, signal.SIGKILL)
        except ProcessLookupError:
            pass
        child.wait()


def media_tool(name):
    return os.environ.get("LOTUS_" + name.upper()) or name


if __name__ == "__main__":
    with job_lease(sys.argv[1]) as acquired:
        raise SystemExit(1 if acquired else 0)
