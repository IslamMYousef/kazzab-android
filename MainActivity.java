package com.islam.kazzab;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;

/**
 * «من الكذاب؟» — غلاف أندرويد حقيقي للعبة.
 * الصفحة كلها متخزنة جوه التطبيق (assets) وبتتقدم من أصل ثابت https://kazzab.local/
 * عشان localStorage والأصوات تشتغل من غير نت خالص.
 */
public class MainActivity extends Activity {

    private static final String HOST = "kazzab.local";
    private static final String BASE = "https://" + HOST + "/";
    private static final String ONLINE_URL = "https://kazzab.i1dev.workers.dev/";

    private static final int REQ_BT = 4242;
    private static final int REQ_NOTIF = 4343;

    private WebView web;
    private Map<String, String> mime;
    private BtLink bt;
    private final Handler ui = new Handler(Looper.getMainLooper());

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        mime = new HashMap<String, String>();
        mime.put("html", "text/html");
        mime.put("js", "application/javascript");
        mime.put("css", "text/css");
        mime.put("json", "application/json");
        mime.put("webmanifest", "application/manifest+json");
        mime.put("svg", "image/svg+xml");
        mime.put("png", "image/png");
        mime.put("jpg", "image/jpeg");
        mime.put("jpeg", "image/jpeg");
        mime.put("webp", "image/webp");
        mime.put("mp3", "audio/mpeg");
        mime.put("woff2", "font/woff2");
        mime.put("txt", "text/plain");

        bt = new BtLink(this, new BtLink.Listener() {
            public void onStatus(String msg) { jsCall("KZBTJS", "onStatus", msg, null); }
            public void onDevices(String json) { jsRaw("KZBTJS.onDevices(" + json + ")"); }
            public void onPeerConnected(String id) { jsCall("KZBTJS", "onPeer", id, null); }
            public void onPeerLeft(String id) { jsCall("KZBTJS", "onPeerLeft", id, null); }
            public void onMessage(String fromId, String text) { jsCall("KZBTJS", "onMessage", fromId, text); }
            public void onClientConnected() { jsRaw("KZBTJS.onClientConnected()"); }
            public void onStopped(String reason) { jsCall("KZBTJS", "onStopped", reason, null); }
        });

        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#12100E"));

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setGeolocationEnabled(false);
        if (Build.VERSION.SDK_INT >= 21) {
            s.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
        }

        try { Notifier.schedule(this); } catch (Exception e) { }
        web.addJavascriptInterface(new Bridge(), "KZApp");
        web.addJavascriptInterface(new BtBridge(), "KZBT");
        web.addJavascriptInterface(new NotifBridge(), "KZNOTIF");
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return serve(request.getUrl() == null ? "" : request.getUrl().toString());
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, String url) {
                return serve(url == null ? "" : url);
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return openOutside(url);
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return openOutside(request.getUrl() == null ? "" : request.getUrl().toString());
            }
        });

        setContentView(web);
        applyInsets();
        web.loadUrl(BASE + "index.html");
    }

    /** كل حاجة جوه التطبيق بتتقدم من الـassets، وأي حاجة بره الأصل الثابت بتتقفل. */
    private WebResourceResponse serve(String url) {
        if (url == null || !url.startsWith(BASE)) return notFound();
        String path = url.substring(BASE.length());
        int q = path.indexOf('?');
        if (q >= 0) path = path.substring(0, q);
        int h = path.indexOf('#');
        if (h >= 0) path = path.substring(0, h);
        if (path.length() == 0 || path.endsWith("/")) path = path + "index.html";
        try {
            InputStream in = getAssets().open(path);
            return new WebResourceResponse(mimeOf(path), "utf-8", in);
        } catch (IOException e) {
            return notFound();
        }
    }

    private String mimeOf(String path) {
        int dot = path.lastIndexOf('.');
        String ext = dot >= 0 ? path.substring(dot + 1).toLowerCase() : "";
        String m = mime.get(ext);
        return m == null ? "application/octet-stream" : m;
    }

    private WebResourceResponse notFound() {
        return new WebResourceResponse("text/plain", "utf-8",
                new ByteArrayInputStream("offline".getBytes()));
    }

    /** الروابط اللي بره اللعبة (غرف أونلاين، مشاركة) بتتفتح في المتصفح. */
    private boolean openOutside(String url) {
        if (url == null || url.length() == 0) return false;
        if (url.startsWith(BASE)) return false;
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
        } catch (Exception ignored) {
        }
        return true;
    }

    private void applyInsets() {
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            web.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
                @Override
                public WindowInsets onApplyWindowInsets(View v, WindowInsets insets) {
                    android.graphics.Insets b = insets.getInsets(
                            WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                    v.setPadding(b.left, b.top, b.right, b.bottom);
                    return insets;
                }
            });
        }
    }

    @Override
    public void onBackPressed() {
        if (web == null) {
            super.onBackPressed();
            return;
        }
        web.evaluateJavascript(
                "(function(){try{return (window.KZP && KZP.onBack) ? (KZP.onBack() ? '1' : '0') : '0';}catch(e){return '0';}})()",
                new android.webkit.ValueCallback<String>() {
                    @Override
                    public void onReceiveValue(String value) {
                        if (value != null && value.indexOf("1") >= 0) return;
                        if (web.canGoBack()) web.goBack();
                        else finish();
                    }
                });
    }


    private void jsRaw(final String script) {
        ui.post(new Runnable() {
            public void run() {
                if (web != null) web.evaluateJavascript("(function(){try{" + script + "}catch(e){}})()", null);
            }
        });
    }

    /** نداء JS آمن: الدالة بتتنادى بس لو موجودة. */
    private void jsCall(String obj, String fn, String a, String b) {
        String arg1 = a == null ? "''" : quote(a);
        String arg2 = b == null ? "''" : quote(b);
        jsRaw("window." + obj + " && " + obj + "." + fn + " && " + obj + "." + fn + "(" + arg1 + ", " + arg2 + ")");
    }

    private String quote(String s) {
        try { return org.json.JSONObject.quote(s == null ? "" : s); }
        catch (Exception e) { return "''"; }
    }

    @Override
    protected void onPause() {
        super.onPause();
        jsRaw("window.KZP && KZP.onAppPause && KZP.onAppPause()");
    }

    @Override
    protected void onResume() {
        super.onResume();
        jsRaw("window.KZP && KZP.onAppResume && KZP.onAppResume()");
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] granted) {
        super.onRequestPermissionsResult(code, perms, granted);
        if (code == REQ_NOTIF) return;
        if (code != REQ_BT) return;
        boolean ok = BtLink.hasPermissions(this);
        jsRaw("KZBTJS && KZBTJS.onPerms(" + (ok ? "true" : "false") + ")");
    }

    public class NotifBridge {

        @JavascriptInterface
        public String state() {
            return Notifier.stateJson(MainActivity.this);
        }

        @JavascriptInterface
        public void set(final boolean on, final int h, final int m) {
            runOnUiThread(new Runnable() {
                public void run() {
                    try {
                        if (on && Build.VERSION.SDK_INT >= 33
                                && checkSelfPermission("android.permission.POST_NOTIFICATIONS")
                                   != android.content.pm.PackageManager.PERMISSION_GRANTED) {
                            requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, REQ_NOTIF);
                        }
                        Notifier.set(MainActivity.this, on, h, m);
                    } catch (Exception e) { }
                }
            });
        }

        @JavascriptInterface
        public void played() {
            try { Notifier.markPlayed(MainActivity.this); } catch (Exception e) { }
        }
    }

    public class BtBridge {

        @JavascriptInterface
        public boolean available() {
            return bt != null && bt.adapterReady();
        }

        @JavascriptInterface
        public boolean enabled() {
            return bt != null && bt.isEnabled();
        }

        @JavascriptInterface
        public boolean granted() {
            return BtLink.hasPermissions(MainActivity.this);
        }

        @JavascriptInterface
        public void askPerms() {
            runOnUiThread(new Runnable() {
                public void run() {
                    if (BtLink.hasPermissions(MainActivity.this)) {
                        jsRaw("KZBTJS && KZBTJS.onPerms(true)");
                    } else {
                        requestPermissions(BtLink.neededPermissions(), REQ_BT);
                    }
                }
            });
        }

        @JavascriptInterface
        public void devices() {
            if (bt != null) bt.listDevices();
        }

        @JavascriptInterface
        public void host() {
            if (bt != null) bt.startHost();
        }

        @JavascriptInterface
        public void join(String mac) {
            if (bt != null && mac != null) bt.connectTo(mac);
        }

        @JavascriptInterface
        public void send(String to, String text) {
            if (bt != null && to != null && text != null) bt.send(to, text);
        }

        @JavascriptInterface
        public void sendAll(String text) {
            if (bt != null && text != null) bt.sendAll(text);
        }

        @JavascriptInterface
        public void stop() {
            if (bt != null) bt.stop("");
        }

        @JavascriptInterface
        public int peers() {
            return bt == null ? 0 : bt.peerCount();
        }
    }

    public class Bridge {

        @JavascriptInterface
        public boolean isApp() {
            return true;
        }

        @JavascriptInterface
        public String version() {
            return "1.0.0";
        }

        @JavascriptInterface
        public void share(final String text) {
            runOnUiThread(new Runnable() {
                public void run() {
                    try {
                        Intent i = new Intent(Intent.ACTION_SEND);
                        i.setType("text/plain");
                        i.putExtra(Intent.EXTRA_TEXT, text == null ? ONLINE_URL : text);
                        startActivity(Intent.createChooser(i, "شارك اللعبة"));
                    } catch (Exception ignored) {
                    }
                }
            });
        }

        @JavascriptInterface
        public void shareImage(final String base64) {
            runOnUiThread(new Runnable() {
                public void run() {
                    try {
                        String data = base64 == null ? "" : base64;
                        int comma = data.indexOf(',');
                        if (comma >= 0) data = data.substring(comma + 1);
                        byte[] bytes = android.util.Base64.decode(data, android.util.Base64.DEFAULT);
                        java.io.File f = new java.io.File(getCacheDir(), "kazzab-card.png");
                        java.io.FileOutputStream out = new java.io.FileOutputStream(f);
                        out.write(bytes);
                        out.close();
                        Uri uri = Uri.parse("content://" + ShareProvider.AUTHORITY + "/kazzab-card.png");
                        Intent i = new Intent(Intent.ACTION_SEND);
                        i.setType("image/png");
                        i.putExtra(Intent.EXTRA_STREAM, uri);
                        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        startActivity(Intent.createChooser(i, "مشاركة البطاقة"));
                    } catch (Exception e) {
                        Toast.makeText(MainActivity.this, "مش قادر أشارك الصورة", Toast.LENGTH_SHORT).show();
                    }
                }
            });
        }

        @JavascriptInterface
        public void openOnline() {
            runOnUiThread(new Runnable() {
                public void run() {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(ONLINE_URL)));
                    } catch (Exception ignored) {
                    }
                }
            });
        }

        @JavascriptInterface
        public void vibrate(final int ms) {
            try {
                Vibrator v = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
                if (v == null || !v.hasVibrator()) return;
                int d = Math.max(10, Math.min(400, ms));
                if (Build.VERSION.SDK_INT >= 26) {
                    v.vibrate(VibrationEffect.createOneShot(d, VibrationEffect.DEFAULT_AMPLITUDE));
                } else {
                    v.vibrate(d);
                }
            } catch (Exception ignored) {
            }
        }

        @JavascriptInterface
        public void toast(final String msg) {
            runOnUiThread(new Runnable() {
                public void run() {
                    Toast.makeText(MainActivity.this, msg == null ? "" : msg, Toast.LENGTH_SHORT).show();
                }
            });
        }
    }
}
