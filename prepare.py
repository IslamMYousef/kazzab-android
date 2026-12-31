#!/usr/bin/env python3
"""يجهّز اللي البناء محتاجه: الأيقونات، الثيم، وأصول اللعبة المحقونة.

- بيجيب صفحة اللعبة من الموقع (أو من index.html لو موجود جانبنا) ويتأكد إنها النسخة
  المثبتة بالـhash عشان البناء يبقى ثابت.
- بيحوّل وضع اللعبة لـ«local» (من غير سيرفر) ويحقن shim.js + kz-plus.js.
- بيرسم أيقونة التطبيق PNG من غير أي مكتبة خارجية.
"""
import hashlib
import os
import shutil
import struct
import sys
import urllib.request
import zlib

SITE = "https://kazzab.i1dev.workers.dev/"
SOURCE_SHA = "fca368a4779603681027d59d65e6a5693db069706be91caf8bfb695cd8125c6e"
ROOT = os.path.dirname(os.path.abspath(__file__))

GOLD = (240, 162, 27)
GOLD_D = (198, 129, 14)
BG_TOP = (27, 23, 18)
BG_BOT = (13, 11, 9)
SIZES = [(48, "mipmap-mdpi"), (72, "mipmap-hdpi"), (96, "mipmap-xhdpi"),
         (144, "mipmap-xxhdpi"), (192, "mipmap-xxxhdpi")]

SHIM = """/* وضع التطبيق: مفيش سيرفر — بنمنع أي محاولة نت تفشل ببطء أو تعلق الواجهة. */
(function () {
  if (window.__kzOffline) return;
  window.__kzOffline = 1;
  var orig = window.fetch;
  window.fetch = function (u) {
    var s = '';
    try { s = String(u && u.url ? u.url : u); } catch (e) {}
    if (!s || s.charAt(0) === '/' || s.indexOf('kazzab.local') >= 0 || s.indexOf('file:') === 0) {
      return Promise.reject(new Error('offline'));
    }
    return orig.apply(window, arguments);
  };
  try {
    var WS = window.WebSocket;
    window.WebSocket = function (url) {
      var u = String(url || '');
      if (u.indexOf('kazzab.local') >= 0) {
        var self = this;
        self.readyState = 3;
        self.send = function () {};
        self.close = function () {};
        setTimeout(function () { try { if (self.onerror) self.onerror({}); } catch (e) {} }, 0);
        return;
      }
      return new WS(url);
    };
    window.WebSocket.prototype = WS.prototype;
  } catch (e) {}
})();
"""


def png_bytes(w, h, rows):
    raw = b"".join(b"\x00" + r for r in rows)

    def chunk(tag, data):
        return (struct.pack(">I", len(data)) + tag + data
                + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF))

    return (b"\x89PNG\r\n\x1a\n"
            + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0))
            + chunk(b"IDAT", zlib.compress(raw, 9))
            + chunk(b"IEND", b""))


def icon_png(size):
    ss = 4 if size <= 192 else 2
    W = size * ss
    acc = [[[0, 0, 0, 0] for _ in range(size)] for _ in range(size)]
    for py in range(W):
        ny = (py + 0.5) / W
        for px in range(W):
            nx = (px + 0.5) / W
            r = g = b = a = 0.0
            dx = abs(nx - 0.5) - (0.5 - 0.18)
            dy = abs(ny - 0.5) - (0.5 - 0.18)
            inside = max(dx, dy) <= 0
            if not inside and max(dx, 0) ** 2 + max(dy, 0) ** 2 < 0.18 ** 2:
                inside = True
            if inside:
                r = BG_TOP[0] + (BG_BOT[0] - BG_TOP[0]) * ny
                g = BG_TOP[1] + (BG_BOT[1] - BG_TOP[1]) * ny
                b = BG_TOP[2] + (BG_BOT[2] - BG_TOP[2]) * ny
                a = 255.0
            cx, cy = nx - 0.5, ny - 0.5
            dist = (cx * cx + cy * cy) ** 0.5
            if abs(dist - 0.335) < 0.030:
                r, g, b, a = GOLD[0], GOLD[1], GOLD[2], 255.0
            for ex in (-0.115, 0.115):
                ddx, ddy = nx - (0.5 + ex), ny - 0.455
                if (ddx * ddx + ddy * ddy) ** 0.5 < 0.048:
                    r, g, b, a = GOLD[0], GOLD[1], GOLD[2], 255.0
            if abs(dist - 0.175) < 0.026 and cy > 0.045:
                r, g, b, a = GOLD_D[0], GOLD_D[1], GOLD_D[2], 255.0
            cell = acc[py // ss][px // ss]
            cell[0] += r
            cell[1] += g
            cell[2] += b
            cell[3] += a
    n = ss * ss
    rows = []
    for y in range(size):
        row = bytearray()
        for x in range(size):
            c = acc[y][x]
            row += bytes((int(c[0] / n), int(c[1] / n), int(c[2] / n), int(c[3] / n)))
        rows.append(bytes(row))
    return png_bytes(size, size, rows)


def main():
    out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "build")
    res = os.path.join(out, "res")
    assets = os.path.join(out, "assets")
    os.makedirs(assets, exist_ok=True)

    # الثيم + الأيقونات
    os.makedirs(os.path.join(res, "values"), exist_ok=True)
    shutil.copyfile(os.path.join(ROOT, "styles.xml"), os.path.join(res, "values", "styles.xml"))
    for size, folder in SIZES:
        d = os.path.join(res, folder)
        os.makedirs(d, exist_ok=True)
        with open(os.path.join(d, "ic_launcher.png"), "wb") as f:
            f.write(icon_png(size))
    print("icons + theme ready")

    # صفحة اللعبة
    local = os.path.join(ROOT, "index.html")
    if os.path.exists(local) and os.path.getsize(local) > 10000:
        html = open(local, encoding="utf-8").read()
        src = "repo"
    else:
        req = urllib.request.Request(SITE, headers={"User-Agent": "kazzab-apk-build"})
        html = urllib.request.urlopen(req, timeout=60).read().decode("utf-8")
        src = "live"

    pin = os.environ.get("KZ_SOURCE_SHA", SOURCE_SHA)
    got = hashlib.sha256(html.encode("utf-8")).hexdigest()
    if pin and pin != "auto" and pin != got:
        print("SOURCE CHANGED: pinned %s got %s" % (pin, got), file=sys.stderr)
        sys.exit(2)
    print("source sha256 %s (%s)" % (got, src))

    if "window.KZ_MODE = 'ws';" not in html:
        print("unexpected page: KZ_MODE marker missing", file=sys.stderr)
        sys.exit(3)
    html = html.replace("window.KZ_MODE = 'ws';", "window.KZ_MODE = 'local';", 1)
    html = html.replace("(MODE === 'local' ? ' · معاينة' : '')", "''", 1)
    if "</head>" not in html or "</body>" not in html:
        print("unexpected page: head/body missing", file=sys.stderr)
        sys.exit(4)
    html = html.replace("</head>", '<script src="shim.js"></script>\n</head>', 1)
    html = html.replace("</body>", '<script src="kz-plus.js"></script>\n</body>', 1)

    with open(os.path.join(assets, "index.html"), "w", encoding="utf-8") as f:
        f.write(html)
    with open(os.path.join(assets, "shim.js"), "w", encoding="utf-8") as f:
        f.write(SHIM)
    shutil.copyfile(os.path.join(ROOT, "kz-plus.js"), os.path.join(assets, "kz-plus.js"))
    print("assets ready:", assets, os.path.getsize(os.path.join(assets, "index.html")), "bytes")


if __name__ == "__main__":
    main()
