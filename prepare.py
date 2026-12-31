#!/usr/bin/env python3
"""يجهّز اللي البناء محتاجه: الأيقونات، الثيم، وأصول اللعبة المحقونة.

- بيجيب صفحة اللعبة من الموقع (أو من index.html لو موجود جانبنا) ويتأكد إنها النسخة
  المثبتة بالـhash عشان البناء يبقى ثابت.
- بيحوّل وضع اللعبة لـ«local» (من غير سيرفر) ويحقن shim.js + kz-plus.js.
- بيرسم أيقونة التطبيق PNG من غير أي مكتبة خارجية.
"""
import base64
import hashlib
import os
import shutil
import sys
import urllib.request

SITE = "https://kazzab.i1dev.workers.dev/"
SOURCE_SHA = "fca368a4779603681027d59d65e6a5693db069706be91caf8bfb695cd8125c6e"
ROOT = os.path.dirname(os.path.abspath(__file__))

ICONS = [(48, "mipmap-mdpi"), (72, "mipmap-hdpi"), (96, "mipmap-xhdpi"),
         (144, "mipmap-xxhdpi"), (192, "mipmap-xxxhdpi")]
FACE_TOKEN = "__FACE_URI__"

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


def main():
    out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "build")
    res = os.path.join(out, "res")
    assets = os.path.join(out, "assets")
    os.makedirs(assets, exist_ok=True)

    # الثيم + الألوان + الأيقونات (PNG جاهزة في icons/ — مفيش أي مكتبة صور مطلوبة في البناء)
    os.makedirs(os.path.join(res, "values"), exist_ok=True)
    shutil.copyfile(os.path.join(ROOT, "styles.xml"), os.path.join(res, "values", "styles.xml"))
    shutil.copyfile(os.path.join(ROOT, "colors.xml"), os.path.join(res, "values", "colors.xml"))
    icons_src = ROOT
    for size, folder in ICONS:
        d = os.path.join(res, folder)
        os.makedirs(d, exist_ok=True)
        shutil.copyfile(os.path.join(icons_src, "icon_%d.png" % size), os.path.join(d, "ic_launcher.png"))
    # adaptive icon (أندرويد ٨+): خلفية غامقة + وش الشخص المقنّع
    anydpi = os.path.join(res, "mipmap-anydpi-v26")
    os.makedirs(anydpi, exist_ok=True)
    shutil.copyfile(os.path.join(ROOT, "ic_launcher.xml"), os.path.join(anydpi, "ic_launcher.xml"))
    shutil.copyfile(os.path.join(icons_src, "icon_fg_432.png"),
                    os.path.join(res, "mipmap-xxxhdpi", "ic_launcher_foreground.png"))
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
    face_b64 = base64.b64encode(open(os.path.join(icons_src, "face_small.png"), "rb").read()).decode()
    plus = open(os.path.join(ROOT, "kz-plus.js"), encoding="utf-8").read()
    plus = plus.replace(FACE_TOKEN, "data:image/png;base64," + face_b64)
    with open(os.path.join(assets, "kz-plus.js"), "w", encoding="utf-8") as f:
        f.write(plus)
    print("assets ready:", assets, os.path.getsize(os.path.join(assets, "index.html")), "bytes")


if __name__ == "__main__":
    main()
