import argparse
import json
import shutil
import struct
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
from xml.sax.saxutils import escape

ROOT = Path(__file__).resolve().parents[1]
WIDTH, HEIGHT = 1280, 640
POSITIONS = [(60, 157), (470, 157), (880, 157), (880, 357), (470, 357), (60, 357)]
CARD_W, CARD_H = 340, 140
COLORS = {
    "INPUT": ("#eff6ff", "#1d4ed8"),
    "MODEL": ("#f5f3ff", "#6d28d9"),
    "PI SDK": ("#eff6ff", "#1d4ed8"),
    "TOOL": ("#fff7ed", "#9a3412"),
    "DATA": ("#f0fdfa", "#0f766e"),
    "CHECK": ("#fffbeb", "#92400e"),
    "CONTROL": ("#f5f3ff", "#6d28d9"),
    "DECISION": ("#fef2f2", "#b91c1c"),
    "OUTPUT": ("#f0fdf4", "#166534"),
}


def text(x, y, value, size, color="#111827", weight=400):
    return (f'<text x="{x}" y="{y}" font-size="{size}" fill="{color}" '
            f'font-weight="{weight}">{escape(value)}</text>')


def make_svg(key, diagram):
    lines = [
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{WIDTH}" height="{HEIGHT}" '
        f'viewBox="0 0 {WIDTH} {HEIGHT}" data-quality-profile="showcase">',
        "<style>text{font-family:'PingFang SC','Hiragino Sans GB','Noto Sans CJK SC',sans-serif}</style>",
        '<defs><marker id="arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" '
        'orient="auto"><path d="M0 0 L8 4 L0 8 Z" fill="#2563eb"/></marker></defs>',
        f'<rect width="{WIDTH}" height="{HEIGHT}" fill="#fff"/>',
        '<rect x="60" y="30" width="7" height="82" rx="3" fill="#2563eb"/>',
        text(83, 49, "PI HARNESS STUDY  /  " + key.upper(), 15, "#1d4ed8", 650),
        text(81, 87, diagram["title"], 38, weight=700),
        text(83, 119, diagram["subtitle"], 18, "#475569"),
    ]
    if len(diagram["steps"]) != len(POSITIONS):
        raise ValueError(f"{key} must have six flow steps")
    for i, ((x, y), (role, title, first, second)) in enumerate(zip(POSITIONS, diagram["steps"]), 1):
        fill, accent = COLORS[role]
        lines += [
            f'<g data-graph-role="node" data-node-id="s{i}" data-graph-bounds="{x} {y} {x+CARD_W} {y+CARD_H}">',
            f'<rect x="{x}" y="{y}" width="{CARD_W}" height="{CARD_H}" rx="8" fill="{fill}" '
            'stroke="#cbd5e1" stroke-width="1.4"/>',
            text(x+17, y+28, f"{i:02d}  /  {role}", 14, accent, 650),
            text(x+17, y+61, title, 25, weight=650),
            text(x+17, y+94, first, 16, "#334155"),
            text(x+17, y+118, second, 16, "#334155"),
            "</g>",
        ]

    for i, ((x, y), (nx, ny)) in enumerate(zip(POSITIONS, POSITIONS[1:]), 1):
        if nx == x:
            a, b = (x+CARD_W//2, y+CARD_H), (nx+CARD_W//2, ny)
        elif nx > x:
            a, b = (x+CARD_W, y+CARD_H//2), (nx, ny+CARD_H//2)
        else:
            a, b = (x, y+CARD_H//2), (nx+CARD_W, ny+CARD_H//2)
        lines.append(f'<line data-graph-role="edge" data-edge-id="e{i}" data-source="s{i}" '
                     f'data-target="s{i+1}" x1="{a[0]}" y1="{a[1]}" x2="{b[0]}" y2="{b[1]}" '
                     'stroke="#2563eb" stroke-width="2" marker-end="url(#arrow)"/>')
    lines += [
        '<rect x="60" y="548" width="1160" height="58" rx="8" fill="#f8fafc" stroke="#e2e8f0"/>',
        text(78, 584, "核验", 17, "#1d4ed8", 650),
        text(135, 584, diagram["evidence"], 17, "#334155"),
        "</svg>",
    ]
    return "\n".join(lines)


def main():
    parser = argparse.ArgumentParser(description="Render the lesson flow diagrams with Chromium.")
    parser.add_argument("--chrome", default=shutil.which("chromium") or
                        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome")
    parser.add_argument("--validator", type=Path, help="Optional Fireworks validate_svg.py path")
    options = parser.parse_args()
    diagrams = json.loads((ROOT / "diagrams/sources/flows.json").read_text(encoding="utf-8"))
    with TemporaryDirectory(prefix="pi-study-diagrams-") as tmp:
        temp = Path(tmp)
        for key, diagram in diagrams.items():
            svg = make_svg(key, diagram)
            src = temp / (key + ".svg")
            src.write_text(svg, encoding="utf-8")
            if options.validator:
                for check in ("xml", "markers", "geometry", "composition"):
                    subprocess.run([sys.executable, str(options.validator), str(src), "--check", check],
                                   check=True, stdout=subprocess.DEVNULL)
            html = temp / (key + ".html")
            html.write_text('<meta charset="utf-8"><style>html,body{margin:0;overflow:hidden}</style>'
                            + svg, encoding="utf-8")
            png = temp / (key + ".png")
            result = subprocess.run([
                options.chrome, "--headless", "--no-first-run", "--no-default-browser-check",
                "--disable-background-networking", "--disable-component-update", "--hide-scrollbars",
                "--host-resolver-rules=MAP * ~NOTFOUND", f"--user-data-dir={temp / 'profile'}",
                f"--window-size={WIDTH},{HEIGHT}", "--force-device-scale-factor=1.5",
                f"--screenshot={png}", html.as_uri(),
            ], stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, text=True, timeout=30)
            if result.returncode or not png.exists():
                raise RuntimeError(result.stderr[-1200:])
            header = png.read_bytes()[:24]
            if header[:8] != b"\x89PNG\r\n\x1a\n" or struct.unpack(">II", header[16:24]) != (1920, 960):
                raise ValueError(f"Unexpected PNG dimensions for {key}")
            dest = ROOT / diagram["folder"] / "images" / ("api-integration.png" if key == "api" else "flow.png")
            dest.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(png, dest)
            print(dest.relative_to(ROOT))


if __name__ == "__main__":
    main()
