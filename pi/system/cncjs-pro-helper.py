#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
cncjs-pro System-Helper (Raspberry Pi)
======================================
Kleiner Dienst (Port 8100) für alles, was das Pendant am System tut:

  GET  /api/stats          CPU / RAM / Speicher / Temperatur / Laufzeit / Modell
  GET  /api/display        angeschlossene HDMI-Ausgänge + Modi (xrandr)
  POST /api/display        Auflösung setzen {output, mode}
  GET  /api/serial         USB-Serial-Ports (Maschine)
  POST /api/config/serial  PortPath/Baudrate in die Pendant-Konfiguration merken
  GET  /api/gpio           GPIO-Belegung (Konfiguration + Zustand)
  POST /api/gpio           Pin setzen {pin, mode: off|out|in, value}
  GET  /api/mounts         konfigurierte Netzlaufwerke (Zustand)
  POST /api/mounts/mount   {id oder remote/path/..., user, pass, boot, create}
  POST /api/mounts/unmount {id}
  POST /api/mounts/remove  {id}

Gesichert: alle POST brauchen 'Authorization: Bearer <CNCjs-Secret>'
(Secret stammt aus der Pendant-Konfiguration, env HELPER_SECRET_FILE).
GETs sind offen (nur Lesen). CORS offen, damit die Pendant-Origin anfragen darf.

GPIO über /sys/class/gpio. Mounts über CIFS (credentials-Datei 0600) / NFS.
"""
import glob
import json
import os
import shutil
import subprocess
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PORT = 8100
ETC_DIR = os.environ.get("HELPER_ETC_DIR", "/etc/cncjs-pro")
GPIO_CONF = os.path.join(ETC_DIR, "gpio.json")
MOUNT_CONF = os.path.join(ETC_DIR, "mounts.json")
SECRET_FILE = os.environ.get("HELPER_SECRET_FILE", "/opt/cncjs-pro/pendant/dist/config.json")


_secret_cache = {"mtime": None, "value": ""}


def read_secret() -> str:
    """Secret dynamisch aus der Pendant-Konfiguration (setup-Pi dreht das
    Secret bei jedem Lauf -> Cache nur über Datei-mtime)."""
    try:
        mtime = os.stat(SECRET_FILE).st_mtime
        if _secret_cache["mtime"] != mtime:
            with open(SECRET_FILE) as f:
                _secret_cache["value"] = str(json.load(f).get("secret", ""))
            _secret_cache["mtime"] = mtime
    except Exception:
        _secret_cache["mtime"] = None
        _secret_cache["value"] = ""
    return _secret_cache["value"]


def sh(cmd, timeout=15):
    """Befehl ausführen; (rc, stdout, stderr)."""
    try:
        p = subprocess.run(cmd, shell=isinstance(cmd, str), timeout=timeout,
                           capture_output=True, text=True)
        return p.returncode, p.stdout, p.stderr
    except Exception as e:
        return 1, "", str(e)


def json_bytes(data, status=200, cors_origin="*"):
    body = json.dumps(data, ensure_ascii=False).encode()
    return status, body, cors_origin


# ---- System-Statistik -------------------------------------------------------
def cpu_percent():
    def read():
        with open("/proc/stat") as f:
            line = f.readline()
        parts = [int(x) for x in line.split()[1:8]]
        return parts  # user nice system idle iowait irq softirq
    a = read()
    time.sleep(0.2)
    b = read()
    d = [y - x for x, y in zip(a, b)]
    total = sum(d)
    idle = d[3] + (d[4] if len(d) > 4 else 0)
    return round(100 * (1 - idle / total), 1) if total > 0 else 0.0


def read_int(path, scale=1.0, default=None):
    try:
        with open(path) as f:
            return int(float(f.read().strip()) / scale)
    except Exception:
        return default


def read_float(path, default=None):
    try:
        with open(path) as f:
            return float(f.read().strip())
    except Exception:
        return default


def stats():
    meminfo = {}
    try:
        with open("/proc/meminfo") as f:
            for line in f:
                k, v = line.split(":", 1)
                meminfo[k] = int(float(v.split()[0]))  # kB
    except Exception:
        pass
    total = meminfo.get("MemTotal", 0) // 1024
    avail = meminfo.get("MemAvailable", 0) // 1024
    used = max(0, total - avail) if total else 0
    disk_total = disk_used = None
    try:
        st = os.statvfs("/")
        disk_total = st.f_blocks * st.f_frsize / (1024 ** 3)
        disk_used = (st.f_blocks - st.f_bfree) * st.f_frsize / (1024 ** 3)
    except Exception:
        pass
    temp = read_float("/sys/class/thermal/thermal_zone0/temp")
    temp = temp / 1000.0 if temp is not None else None
    model = None
    try:
        with open("/proc/device-tree/model") as f:
            model = f.read().replace("\x00", "").strip() or None
    except Exception:
        pass
    return {
        "cpuPercent": cpu_percent(),
        "memUsedMb": used,
        "memTotalMb": total,
        "diskUsedGb": round(disk_used, 1) if disk_used is not None else None,
        "diskTotalGb": round(disk_total, 1) if disk_total is not None else None,
        "tempC": round(temp, 1) if temp is not None else None,
        "uptimeSec": read_int("/proc/uptime", 1, 0),
        "load": [round(l, 2) for l in os.getloadavg()],
        "model": model,
    }


# ---- Anzeige (xrandr als Nutzer cncjs, da der Kiosk-X dort läuft) -----------
def xenv():
    env = dict(os.environ)
    env["DISPLAY"] = ":0"
    for auth in ("/home/cncjs/.Xauthority", "/root/.Xauthority"):
        if os.path.exists(auth):
            env["XAUTHORITY"] = auth
            break
    return env


def display_info():
    rc, out, err = sh(["/usr/bin/xrandr", "-q"], timeout=8)
    if rc != 0:
        return {"outputs": [], "error": err.strip() or f"xrandr rc={rc}"}
    outputs, current = [], None
    for line in (out or "").splitlines():
        if " connected " in line or line.strip().endswith(" connected"):
            name = line.split()[0]
            cur = None
            m = [t for t in line.split() if "x" in t and t.replace("+", "").replace("-", "").replace("x", "").isdigit()]
            if len(m) >= 2:
                cur = m[0].split("x")[0] + "x" + m[1].split("+")[0]
            outputs.append({"output": name, "connected": True, "modes": [], "current": cur})
        elif outputs and line.strip() and not line.strip().startswith(" ") is False:
            mode = line.strip().split()[0]
            if "x" in mode and mode not in outputs[-1]["modes"]:
                outputs[-1]["modes"].append(mode)
            if "*" in line and outputs[-1]:
                outputs[-1]["current"] = mode
    return {"outputs": outputs}


def display_set(output, mode):
    if not output or not mode:
        return {"ok": False, "message": "output und mode angeben."}
    rc, out, err = sh(["/usr/bin/xrandr", "--output", output, "--mode", mode], timeout=10)
    return {"ok": rc == 0, "message": (out + err).strip() or ("Gesetzt." if rc == 0 else "Fehler")}


# ---- USB-Serial-Ports --------------------------------------------------------
def serial_ports():
    ports = []
    for base in ("/dev/serial/by-id", "/dev/serial/by-path"):
        for p in sorted(glob.glob(f"{base}/*"))[:24]:
            try:
                real = os.path.realpath(p)
                if not any(x["path"] == real for x in ports):
                    ports.append({"path": real, "label": os.path.basename(p)})
            except OSError:
                pass
    for p in sorted(glob.glob("/dev/ttyUSB*") + glob.glob("/dev/ttyACM*")):
        if not any(x["path"] == p for x in ports):
            ports.append({"path": p, "label": None})
    return {"ports": ports}


def _atomic_write(path, data):
    tmp = path + ".tmp"
    with open(tmp, "w") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
    os.replace(tmp, path)


def load_json(path, default):
    try:
        with open(path) as f:
            return json.load(f)
    except Exception:
        return default


def config_serial(body):
    port = str(body.get("portPath") or "").strip()
    baud = int(body.get("baudrate") or 115200)
    if not port.startswith("/"):
        return {"ok": False, "message": "PortPath muss wie /dev/ttyUSB0 aussehen."}
    cfg = load_json(SECRET_FILE, {})
    cfg["portPath"] = port
    cfg["baudrate"] = baud
    _atomic_write(SECRET_FILE, cfg)
    return {"ok": True, "message": f"Gemerkt: {port} @ {baud}"}


# ---- GPIO (sysfs, veraltet aber überall vorhanden) --------------------------
def gpio_sys_path(pin):
    return f"/sys/class/gpio/gpio{pin}"


def gpio_export(pin):
    if os.path.isdir(gpio_sys_path(pin)):
        return True
    try:
        with open("/sys/class/gpio/export", "w") as f:
            f.write(str(pin))
        time.sleep(0.05)
        return os.path.isdir(gpio_sys_path(pin))
    except Exception:
        return False


def gpio_unexport(pin):
    try:
        with open("/sys/class/gpio/unexport", "w") as f:
            f.write(str(pin))
    except Exception:
        pass


def gpio_read(pin):
    p = os.path.join(gpio_sys_path(pin), "value")
    if not os.path.exists(p):
        return None
    try:
        with open(p) as f:
            return int(f.read().strip())
    except Exception:
        return None


def gpio_setup(pin, mode, value):
    if mode == "out":
        if not gpio_export(pin):
            return "Pin konnte nicht exportiert werden"
        try:
            with open(os.path.join(gpio_sys_path(pin), "direction"), "w") as f:
                f.write("out")
            with open(os.path.join(gpio_sys_path(pin), "value"), "w") as f:
                f.write(str(1 if value else 0))
            return None
        except Exception as e:
            return str(e)
    if mode == "in":
        if not gpio_export(pin):
            return "Pin konnte nicht exportiert werden"
        try:
            with open(os.path.join(gpio_sys_path(pin), "direction"), "w") as f:
                f.write("in")
            return None
        except Exception as e:
            return str(e)
    return None


def gpio_get():
    cfg = load_json(GPIO_CONF, {"pins": []})
    pins = []
    for p in cfg.get("pins", []):
        pin = dict(p)
        if p.get("mode") in ("out", "in"):
            pin["value"] = gpio_read(p["pin"])
        pins.append(pin)
    return {"pins": pins}


def gpio_set(body):
    try:
        pin = int(body.get("pin"))
    except Exception:
        return {"ok": False, "message": "Pin fehlt."}
    mode = body.get("mode")
    value = 1 if body.get("value") else 0
    if mode not in ("off", "out", "in"):
        return {"ok": False, "message": "mode muss off|out|in sein."}
    cfg = load_json(GPIO_CONF, {"pins": []})
    pins = [p for p in cfg.get("pins", []) if p.get("pin") != pin]
    pins.append({"pin": pin, "mode": mode, "value": value if mode == "out" else 0, "action": body.get("action")})
    _atomic_write(GPIO_CONF, {"pins": pins})
    if mode == "off":
        gpio_unexport(pin)
        return {"ok": True}
    err = gpio_setup(pin, mode, value)
    return {"ok": err is None, "message": err or ""}


# ---- Netzlaufwerke -------------------------------------------------------------
def load_mounts():
    return load_json(MOUNT_CONF, {"mounts": []})


def save_mounts(data):
    _atomic_write(MOUNT_CONF, data)


def _mount_is_mounted(path):
    rc, out, _ = sh("mountpoint -q " + path.replace(" ", "\\ ") + "; echo $?")
    # portabler: mount-Ausgabe prüfen
    rc2, out2, _ = sh(["/bin/sh", "-c", f"grep -F '{path} ' /proc/mounts"])
    return rc2 == 0


def mount_entry_by_id(mid):
    data = load_mounts()
    for m in data.get("mounts", []):
        if m.get("id") == mid:
            return data, m
    return data, None


def mount_action(body):
    data = load_mounts()
    mounts = data.get("mounts", [])
    mid = body.get("id")
    create = body.get("create")
    entry = None
    if mid:
        for m in mounts:
            if m.get("id") == mid:
                entry = m
                break
    if entry is None:
        remote = str(body.get("remote") or "").strip()
        path = str(body.get("path") or "").strip()
        mtype = body.get("type") if body.get("type") in ("cifs", "nfs") else "cifs"
        if not remote or not path:
            return {"ok": False, "message": "remote und path angeben."}
        entry = {"id": f"m{int(time.time() * 1000)}", "type": mtype, "remote": remote,
                 "path": path, "boot": bool(body.get("boot")),
                 "user": body.get("user") or "", "domain": body.get("domain") or ""}
        mounts.append(entry)
        data["mounts"] = mounts
        save_mounts(data)

    os.makedirs(entry["path"], exist_ok=True)
    if entry["type"] == "cifs":
        cred = os.path.join(ETC_DIR, f"cred-{entry['id']}.txt")
        with open(cred, "w") as f:
            f.write(f"user={entry.get('user','')}\npassword={body.get('pass') or entry.get('pass','')}\n"
                    + (f"domain={entry['domain']}\n" if entry.get("domain") else ""))
        os.chmod(cred, 0o600)
        entry["cred"] = cred
        cmd = f"/bin/mount -t cifs -o credentials={cred},vers=3.0,iocharset=utf8,uid=cncjs,gid=cncjs {entry['remote']} {entry['path']}"
    else:
        cmd = f"/bin/mount -t nfs {entry['remote']} {entry['path']}"
    rc, out, err = sh(cmd, timeout=30)
    data["mounts"] = mounts
    save_mounts(data)
    if rc != 0:
        return {"ok": False, "message": (err or out).strip() or "Mount fehlgeschlagen."}
    # Automount beim Start (fstab-Marker)
    if entry.get("boot"):
        fstab_set(entry)
    return {"ok": True}


def fstab_set(entry):
    marker = f"# cncjs-pro {entry['id']}"
    try:
        with open("/etc/fstab") as f:
            lines = f.read().splitlines()
    except Exception:
        return
    lines = [l for l in lines if not l.startswith(marker)]
    opts = "defaults,_netdev"
    if entry["type"] == "cifs":
        opts += f",credentials={entry.get('cred','')},vers=3.0,uid=cncjs,gid=cncjs"
    lines.append(f"{marker}\n{entry['remote']} {entry['path']} {entry['type']} {opts} 0 0")
    with open("/etc/fstab.tmp", "w") as f:
        f.write("\n".join(lines) + "\n")
    os.replace("/etc/fstab.tmp", "/etc/fstab")


def fstab_remove(mid):
    marker = f"# cncjs-pro {mid}"
    try:
        with open("/etc/fstab") as f:
            lines = f.read().splitlines()
    except Exception:
        return
    out, skip = [], False
    for l in lines:
        if l.startswith(marker):
            skip = True
            continue
        if skip and l.startswith("#"):
            skip = False
        elif skip:
            continue  # gehört zur Markierung (Eintrag-Zeile)
        out.append(l)
    with open("/etc/fstab.tmp", "w") as f:
        f.write("\n".join(out) + "\n")
    os.replace("/etc/fstab.tmp", "/etc/fstab")


def unmount_action(mid):
    data, entry = mount_entry_by_id(mid)
    if not entry:
        return {"ok": False, "message": "Mount nicht gefunden."}
    rc, _, err = sh(f"/bin/umount {entry['path']}", timeout=30)
    return {"ok": rc == 0, "message": (err or "").strip() or ("" if rc == 0 else "Aushängen fehlgeschlagen.")}


def remove_action(mid):
    data, entry = mount_entry_by_id(mid)
    if not entry:
        return {"ok": False}
    sh(f"/bin/umount {entry['path']}", timeout=15)
    data["mounts"] = [m for m in data.get("mounts", []) if m.get("id") != mid]
    save_mounts(data)
    fstab_remove(mid)
    if entry.get("cred") and os.path.exists(entry["cred"]):
        os.unlink(entry["cred"])
    return {"ok": True}


def mounts_get():
    data = load_mounts()
    out = []
    for m in data.get("mounts", []):
        mm = dict(m)
        mm["mounted"] = _mount_is_mounted(m["path"])
        mm.pop("pass", None)
        out.append(mm)
    return {"mounts": out}


# ---- HTTP-Server -------------------------------------------------------------
class Handler(BaseHTTPRequestHandler):
    server_version = "cncjs-pro-helper/1.0"

    def _cors(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")

    def do_OPTIONS(self):
        self.send_response(204)
        self._cors()
        self.end_headers()

    def send_json(self, data, status=200):
        body = json.dumps(data, ensure_ascii=False).encode()
        self.send_response(status)
        self._cors()
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        route = self.path.split("?")[0]
        try:
            if route == "/api/stats":
                self.send_json(stats())
            elif route == "/api/display":
                self.send_json(display_info())
            elif route == "/api/serial":
                self.send_json(serial_ports())
            elif route == "/api/gpio":
                self.send_json(gpio_get())
            elif route == "/api/mounts":
                self.send_json(mounts_get())
            elif route == "/api/ping":
                self.send_json({"ok": True, "name": "cncjs-pro-helper"})
            else:
                self.send_json({"message": "Unbekannter Endpunkt"}, 404)
        except Exception as e:  # kein Dienst-Absturz auf Einzelaufruf
            self.send_json({"message": str(e)}, 500)

    def do_POST(self):
        route = self.path.split("?")[0]
        # Auth (mutation): Bearer == CNCjs-Secret (dynamisch gelesen)
        auth = self.headers.get("Authorization", "")
        secret = read_secret()
        if not secret or auth != f"Bearer {secret}":
            self.send_json({"message": "Nicht autorisiert (Bearer-Secret nötig)."}, 401)
            return
        try:
            length = int(self.headers.get("Content-Length") or 0)
            body = json.loads(self.rfile.read(length) or b"{}")
        except Exception:
            body = {}
        try:
            if route == "/api/display":
                self.send_json(display_set(body.get("output"), body.get("mode")))
            elif route == "/api/gpio":
                self.send_json(gpio_set(body))
            elif route == "/api/config/serial":
                self.send_json(config_serial(body))
            elif route == "/api/mounts/mount":
                self.send_json(mount_action(body))
            elif route == "/api/mounts/unmount":
                self.send_json(unmount_action(body.get("id")))
            elif route == "/api/mounts/remove":
                self.send_json(remove_action(body.get("id")))
            else:
                self.send_json({"message": "Unbekannter Endpunkt"}, 404)
        except Exception as e:
            self.send_json({"message": str(e)}, 500)

    def log_message(self, fmt, *args):  # ruhesam ins Journal
        pass


def main():
    os.makedirs(ETC_DIR, exist_ok=True)
    xserver = shutil.which("xrandr")
    if not xserver:
        print("[helper] xrandr nicht gefunden – /api/display liefert einen Fehler")
    server = ThreadingHTTPServer(("0.0.0.0", PORT), Handler)
    print(f"[helper] läuft auf Port {PORT} (secret: {'aktiv' if read_secret() else 'FEHLT'})")
    server.serve_forever()


if __name__ == "__main__":
    main()
