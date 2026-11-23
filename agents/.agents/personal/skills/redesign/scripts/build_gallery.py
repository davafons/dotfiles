#!/usr/bin/env python3
"""Build the review gallery (index.html) and live viewer (view.html) for a mockup set.

Usage: python3 -I build_gallery.py gallery.json

gallery.json sits in the mockup root, next to one folder per direction:
{
  "title": "Acme redesign, round 1",
  "lede": "What changed, what is real data and what is sample data. <a href=\"round1.html\">Round 1</a>",
  "default": "d",
  "shots": "shots",
  "screens": {"home": "Home", "detail": "Detail page"},
  "directions": {
    "d": {"name": "D. Hybrid", "rec": true, "swatches": ["#064f6e", "#f8ed43"],
          "idea": "One paragraph.", "facts": {"Palette": "...", "Build cost": "...", "Risk": "..."}}
  }
}
Keys of directions and screens must not contain "-". Shots are named <dir>-<screen>-<state>.jpg
(scripts/shots.mjs): desktop-full fills the scrollable desktop frame, mobile fills the phone, and
every other state becomes a clickable thumbnail.
"""
import json
import pathlib
import re
import sys

HERE = pathlib.Path(__file__).resolve().parent.parent / "assets"
config_path = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "gallery.json").resolve()
root = config_path.parent
cfg = json.loads(config_path.read_text())
shots_dir = cfg.get("shots", "shots")
dirs, screens = cfg["directions"], cfg["screens"]
default = cfg.get("default") or next(iter(dirs))

order = ["desktop", "mobile-full", "dark-mobile"]
shots = {}
for f in sorted((root / shots_dir).glob("*.jpg")):
    m = re.match(r"([^-]+)-([^-]+)-(.+)\.jpg$", f.name)
    if not m or m[1] not in dirs or m[2] not in screens:
        continue
    d, s, state = m.groups()
    entry = shots.setdefault(d, {}).setdefault(s, {"desktop": None, "mobile": None, "states": []})
    path = f"{shots_dir}/{f.name}"
    if state == "desktop-full":
        entry["desktop"] = path
    elif state == "mobile":
        entry["mobile"] = path
    else:
        label = {"desktop": "first screen (desktop)", "mobile-full": "full page (phone)"}.get(
            state, state.replace("-mobile", " (phone)").replace("-", " ")
        )
        entry["states"].append([path, label, order.index(state) if state in order else 99])
for d in shots.values():
    for e in d.values():
        e["states"] = [s[:2] for s in sorted(e["states"], key=lambda s: s[2])]

missing = [f"{d}/{s}" for d in dirs for s in screens
           if not (shots.get(d, {}).get(s, {}).get("desktop") and shots[d][s]["mobile"])]
if missing:
    sys.exit(f"missing desktop-full or mobile shots for: {', '.join(missing)}")

values = {
    "TITLE": cfg["title"],
    "LEDE": cfg.get("lede", ""),
    "SHOTS": json.dumps(shots, ensure_ascii=False),
    "DIRS": json.dumps(dirs, ensure_ascii=False),
    "DIRNAMES": json.dumps({k: v["name"] for k, v in dirs.items()}, ensure_ascii=False),
    "SCREENS": json.dumps(screens, ensure_ascii=False),
    "DEFAULT": json.dumps(default),
}
for template, name in (("gallery.template.html", "index.html"), ("view.template.html", "view.html")):
    text = (HERE / template).read_text()
    text = re.sub(r"/\*([A-Z]+)\*/", lambda m: values.get(m[1], m[0]), text)
    (root / name).write_text(text)
print(f"wrote {root / 'index.html'} and {root / 'view.html'}")
