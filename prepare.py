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


# نصوص الواجهة المضمّنة: توحيد المصطلح الرسمي (بدون تغيير أي وظيفة)
SITE_REPLACEMENTS = [
    ("<h1>من الكذاب؟</h1>", "<h1>من الكاذب؟</h1>"),
    ("من الكذاب؟ — لعبة السهرة", "من الكاذب؟ — لعبة السهرة"),
    ('content="من الكذاب؟ — لعبة السهرة بتجمعكم على كلمة واحدة"', 'content="من الكاذب؟ — لعبة السهرة بتجمعكم على كلمة واحدة"'),
    ("كل اللاعبين معاهم نفس الكلمة… إلا واحد. ده الكذاب، وعليكم تعرفوا مين.",
     "كل اللاعبين لديهم الكلمة نفسها… إلا واحدًا. هذا هو الكاذب، وعليكم تحديده."),
    ("لعبة اجتماعية — بتتلعب مع أصحابك في نفس الغرفة", "لعبة اجتماعية — تُلعب مع أصدقائك في الغرفة نفسها"),
    ("كل اللاعبين معاهم نفس الكلمة إلا واحد — اعرف مين.", "كل اللاعبين لديهم الكلمة نفسها إلا واحدًا — حدّده."),
    ("العب دلوقتي", "ابدأ اللعب"),
    ("العب مع صحابك", "اللعب مع الأصدقاء"),
    ("المتصدرين", "المتصدرون"),
    ("إزاي نلعب؟", "كيف نلعب؟"),
    ("الشرح", "التعليمات"),
    ("من غير حساب ولا كود — جولة مع الكمبيوتر في ٥ ثواني.", "بدون حساب أو رمز — جولة مع الكمبيوتر في ٥ ثوانٍ."),
    ("مين اللي كلمته مش زي الباقي؟", "من الذي تختلف كلمته عن الباقين؟"),
    ("بعد ما الكل يتكلم، كل واحد بيصوّت:", "بعد أن يتحدث الجميع، يصوّت كل لاعب:"),
    ("أحلى كذبة", "أفضل كذبة"),
    ("دوس عشان تشوف كلمتك إنت بس", "اضغط لعرض كلمتك وحدك"),
    ("خمّن الكلمة التانية", "خمّن الكلمة الأخرى"),
    ("اكتب الكلمة التانية", "أدخل الكلمة الأخرى"),
    ("من الكذاب في رأيك؟", "من هو الكاذب في رأيك؟"),
    ("يلا نلعب", "ابدأ اللعب"),
    ("جرّب تاني", "أعد المحاولة"),
    ("اطلب جولة تانية", "اطلب جولة أخرى"),
    ("العب تاني — نفس اللاعبين", "اللعب مجددًا — نفس اللاعبين"),
    ("العب تاني", "اللعب مجددًا"),
    ("شوف السوق", "عرض المتجر"),
    ("روح السوق", "الانتقال إلى المتجر"),
    ("الكلمات اللي اتقالت", "الكلمات المذكورة"),
    ("اقراها في سرك، وبعدين سيب التليفون يعدي", "اقرأها في سرّك، ثم مرّر الجهاز"),
    ("قول وخلّي الدور للي بعده", "تأكيد وتمرير الدور"),
    ("صاحب الغرفة هو اللي يبدأ الجولة الجاية.", "يبدأ مضيف الغرفة الجولة التالية."),
    ("لما الكل يبقى جاهز، الأدوار هتبدأ بالترتيب.", "عند جاهزية الجميع تبدأ الأدوار بالترتيب."),
    ("مش موضّح، بصّوا عليه.", "غير موضّح، انظروا إليه."),
    ("جرّب تسجيل الدخول تاني", "أعد تسجيل الدخول"),
    ("سجّل بجوجل الأول عشان النقط تتحفظ على حسابك.", "سجّل بحساب Google أولًا لحفظ النقاط في حسابك."),
    ("لاعبين — جرّب تدخل تاني.", "لاعبين — أعد المحاولة."),
    ("مش قادر أوصل للغرفة", "تعذّر الاتصال بالغرفة"),
    ("السيرفر مشغول دلوقتي", "الخادم مشغول حاليًا"),
    ("اللاعب ده مش داخل بحساب.", "هذا اللاعب غير مسجّل بحساب."),
    ("خد النقط", "استلام النقاط"),
    ("النهارده", "اليوم"),
    ("الشكل مش موجود.", "الشكل غير موجود."),
    ("لو الكود صح وانت صاحب الغرفة، اعملها جديدة.", "إذا كان الرمز صحيحًا وكنت مضيف الغرفة، أنشئ غرفة جديدة."),
    ("اللاعب اللي طلب غرفة أكبر من", "اللاعب الذي طلب غرفة أكبر من"),
    ("ولو الجولة بدأت خلاص، هتدخل فيها على طول بكلمة ودور وتصويت.", "وإذا بدأت الجولة، ستنضم فورًا بكلمة ودور وتصويت."),
    ("مفيش باكدجات معروضة دلوقتي.", "لا توجد حزم معروضة حاليًا."),
    ("لسه مفتحش حاجة.", "لم يُفتح شيء بعد."),
    ("التبديل بيتحفظ على طول — مفيش زرار حفظ تاني.", "يُحفظ التبديل فورًا — لا يوجد زر حفظ آخر."),
    ("كل ده بيتحفظ على تليفونك ويفضل زي ما هو في المرة الجاية.", "يُحفظ كل ذلك على جهازك ويبقى كما هو في المرة التالية."),
    ("الأول كان سهل، قول حاجة تانية عن كلمتك.", "التلميح الأول كان سهلًا، قدّم تلميحًا آخر عن كلمتك."),
    ("حاجات البيت", "أدوات المنزل"),
    ("خروجات الصحاب", "خروجات الأصدقاء"),
    ("أكل مصري", "مأكولات مصرية"),
    ("سينما مصرية", "سينما مصرية"),
    ("'<span class=\"fver\">' + VERSION + '' + '</span>' +", "'' +"),
]

# توحيد المصطلح: «الكذاب» ← «الكاذب» في كل النصوص
GLOBAL_REPLACEMENTS = [("الكذاب", "الكاذب"), ("معاهم", "معهم")]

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
    hits = 0
    for a, b in SITE_REPLACEMENTS:
        if a in html:
            html = html.replace(a, b)
            hits += 1
    for a, b in GLOBAL_REPLACEMENTS:
        html = html.replace(a, b)
    print("ui copy: %d/%d strings normalised" % (hits, len(SITE_REPLACEMENTS)))
    if "</head>" not in html or "</body>" not in html:
        print("unexpected page: head/body missing", file=sys.stderr)
        sys.exit(4)
    html = html.replace("</head>", '<script src="shim.js"></script>\n</head>', 1)
    html = html.replace("</body>", '<script src="kz-plus.js"></script>\n<script src="kz-bt.js"></script>\n<script src="kz-lang.js"></script>\n</body>', 1)

    with open(os.path.join(assets, "index.html"), "w", encoding="utf-8") as f:
        f.write(html)
    with open(os.path.join(assets, "shim.js"), "w", encoding="utf-8") as f:
        f.write(SHIM)
    os.makedirs(os.path.join(assets, "music"), exist_ok=True)
    shutil.copyfile(os.path.join(ROOT, "ambient.ogg"), os.path.join(assets, "music", "ambient.ogg"))
    shutil.copyfile(os.path.join(ROOT, "kz-bt.js"), os.path.join(assets, "kz-bt.js"))
    shutil.copyfile(os.path.join(ROOT, "kz-lang.js"), os.path.join(assets, "kz-lang.js"))
    face_b64 = base64.b64encode(open(os.path.join(icons_src, "face_small.png"), "rb").read()).decode()
    plus = open(os.path.join(ROOT, "kz-plus.js"), encoding="utf-8").read()
    plus = plus.replace(FACE_TOKEN, "data:image/png;base64," + face_b64)
    with open(os.path.join(assets, "kz-plus.js"), "w", encoding="utf-8") as f:
        f.write(plus)
    print("assets ready:", assets, os.path.getsize(os.path.join(assets, "index.html")), "bytes")


if __name__ == "__main__":
    main()
