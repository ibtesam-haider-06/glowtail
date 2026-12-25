"""Cross-compiles the Mac game with Zig and packs Glowtail-Mac.zip.

Run:  python make_mac_zip.py OUTPUT.zip
"""

import struct
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
CONSOLE = HERE.parent / "console"
SHARED = ["game.h", "game.cpp", "glowworm.h", "glowworm.cpp", "firefly.h", "firefly.cpp",
          "point.h", "config.h", "tests.cpp"]
OWN = ["main_mac.cpp", "Play Glowtail.command", "build-mac.command", "HOW-TO-RUN-MAC.txt"]
RUNNABLE = {"glowtail", "Play Glowtail.command", "build-mac.command"}


def compile_for(target, out):
    sources = [HERE / "main_mac.cpp"] + [CONSOLE / n for n in ("game.cpp", "glowworm.cpp", "firefly.cpp")]
    subprocess.run([sys.executable, "-m", "ziglang", "c++", "-target", target, "-std=c++17", "-O2", "-s",
                    "-Wall", "-Wextra", f"-I{CONSOLE}", *map(str, sources), "-o", str(out)], check=True)
    return out.read_bytes()


def universal(slices):
    """One file holding both processor versions (the same layout Apple's lipo writes)."""
    align = 14  # 16 KB
    header = struct.pack(">II", 0xCAFEBABE, len(slices))
    offset = 1 << align
    body = b""
    for data in slices:
        cpu_type, cpu_subtype = struct.unpack_from("<II", data, 4)
        header += struct.pack(">IIIII", cpu_type, cpu_subtype, offset + len(body), len(data), align)
        body += data + b"\0" * (-len(data) % (1 << align))
    return header.ljust(offset, b"\0") + body


def main():
    out = Path(sys.argv[1]).resolve()
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
        binary = universal([compile_for("aarch64-macos.11.0", Path(tmp) / "arm"),
                            compile_for("x86_64-macos.11.0", Path(tmp) / "intel")])

    files = [("glowtail", binary)]
    for folder, names in ((HERE, OWN), (CONSOLE, SHARED)):
        for name in names:
            files.append((name, (folder / name).read_bytes().replace(b"\r\n", b"\n")))

    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as zf:
        for name, data in files:
            info = zipfile.ZipInfo(f"Glowtail-Mac/{name}", (2026, 12, 24, 12, 0, 0))
            info.create_system = 3  # Unix, so the Mac keeps the "can run" permission
            info.external_attr = (0o100755 if name in RUNNABLE else 0o100644) << 16
            info.compress_type = zipfile.ZIP_DEFLATED
            zf.writestr(info, data)
    print(out, out.stat().st_size, "bytes")


if __name__ == "__main__":
    main()
