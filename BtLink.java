package com.islam.kazzab;

import android.Manifest;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothManager;
import android.bluetooth.BluetoothServerSocket;
import android.bluetooth.BluetoothSocket;
import android.content.Context;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.BufferedWriter;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.OutputStreamWriter;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * نقل اللعبة عبر البلوتوث الكلاسيكي (RFCOMM) — من غير إنترنت ومن غير خدمات جوجل.
 * الطبقة دي ناقل بس: المنطق كله في جافاسكريبت (الـHost هو اللي بيحكم).
 * كل رسالة سطر واحد نصي، والـJS هي اللي بتفكّه.
 */
public class BtLink {

    public interface Listener {
        void onStatus(String msg);
        void onDevices(String json);
        void onPeerConnected(String id);
        void onPeerLeft(String id);
        void onMessage(String fromId, String text);
        void onClientConnected();
        void onStopped(String reason);
    }

    private static final UUID APP_UUID = UUID.fromString("6b1f9a2c-7d34-4a8e-9c11-2f5b7d0e4a91");
    private static final String SERVICE_NAME = "KazzabTable";

    private final Context ctx;
    private final Listener cb;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private final AtomicInteger ids = new AtomicInteger(1);
    private final Map<String, Peer> peers = new HashMap<String, Peer>();

    private BluetoothAdapter adapter;
    private BluetoothServerSocket server;
    private BluetoothSocket client;
    private volatile boolean running = false;
    private Thread acceptThread;
    private Thread clientReadThread;

    private static class Peer {
        String id;
        BluetoothSocket socket;
        BufferedWriter out;
        Thread reader;
        Peer(String id, BluetoothSocket s) { this.id = id; this.socket = s; }
    }

    public BtLink(Context ctx, Listener cb) {
        this.ctx = ctx;
        this.cb = cb;
    }

    /* ---------------- صلاحيات ---------------- */
    public static String[] neededPermissions() {
        if (Build.VERSION.SDK_INT >= 31) {
            return new String[]{ Manifest.permission.BLUETOOTH_CONNECT, Manifest.permission.BLUETOOTH_SCAN };
        }
        return new String[]{ Manifest.permission.BLUETOOTH, Manifest.permission.BLUETOOTH_ADMIN,
                Manifest.permission.ACCESS_FINE_LOCATION };
    }

    public static boolean hasPermissions(Context c) {
        for (String p : neededPermissions()) {
            if (c.checkSelfPermission(p) != PackageManager.PERMISSION_GRANTED) return false;
        }
        return true;
    }

    public boolean adapterReady() {
        try {
            if (adapter == null) {
                if (Build.VERSION.SDK_INT >= 18) {
                    BluetoothManager m = (BluetoothManager) ctx.getSystemService(Context.BLUETOOTH_SERVICE);
                    if (m != null) adapter = m.getAdapter();
                }
                if (adapter == null) adapter = BluetoothAdapter.getDefaultAdapter();
            }
            return adapter != null;
        } catch (SecurityException e) {
            return false;
        }
    }

    public boolean isEnabled() {
        try { return adapterReady() && adapter.isEnabled(); } catch (SecurityException e) { return false; }
    }

    /** الأجهزة المقترنة (المتاحة للاتصال فورًا). */
    public void listDevices() {
        ui.post(new Runnable() {
            public void run() {
                JSONArray arr = new JSONArray();
                try {
                    if (!adapterReady()) { cb.onDevices("[]"); cb.onStatus("البلوتوث مش متاح على الجهاز ده"); return; }
                    if (!isEnabled()) { cb.onDevices("[]"); cb.onStatus("البلوتوث مقفول — افتحه من إعدادات التليفون"); return; }
                    Set<BluetoothDevice> bonded = adapter.getBondedDevices();
                    if (bonded != null) {
                        for (BluetoothDevice d : bonded) {
                            JSONObject o = new JSONObject();
                            try { o.put("name", d.getName() == null ? "جهاز" : d.getName()); } catch (SecurityException e) { o.put("name", "جهاز"); }
                            o.put("mac", d.getAddress());
                            arr.put(o);
                        }
                    }
                    cb.onDevices(arr.toString());
                } catch (SecurityException e) {
                    cb.onDevices("[]");
                    cb.onStatus("محتاج إذن البلوتوث");
                } catch (Exception e) {
                    cb.onDevices("[]");
                    cb.onStatus("مش قادر أقرا الأجهزة: " + e.getMessage());
                }
            }
        });
    }

    /* ---------------- Host ---------------- */
    public void startHost() {
        if (running) return;
        running = true;
        acceptThread = new Thread(new Runnable() {
            public void run() {
                try {
                    if (!adapterReady() || !isEnabled()) { stop("البلوتوث مقفول"); return; }
                    server = adapter.listenUsingRfcommWithServiceRecord(SERVICE_NAME, APP_UUID);
                    status("بنستنى اللاعبين يتصلوا…");
                    while (running) {
                        BluetoothSocket s;
                        try { s = server.accept(); }
                        catch (IOException e) { if (running) stop("الاتصال اتقفل"); return; }
                        if (s == null) continue;
                        final String id = "p" + ids.getAndIncrement();
                        Peer p = new Peer(id, s);
                        try { p.out = new BufferedWriter(new OutputStreamWriter(s.getOutputStream(), "UTF-8")); }
                        catch (IOException e) { try { s.close(); } catch (IOException ignored) {} continue; }
                        peers.put(id, p);
                        startReader(p, true);
                        final String pid = id;
                        ui.post(new Runnable() { public void run() { cb.onPeerConnected(pid); } });
                        status("لاعيب جديد اتصل");
                    }
                } catch (SecurityException e) {
                    stop("محتاج إذن البلوتوث");
                } catch (IOException e) {
                    stop("مش قادر أفتح الطاولة: " + e.getMessage());
                }
            }
        }, "kz-host");
        acceptThread.start();
    }

    /* ---------------- Client ---------------- */
    public void connectTo(final String mac) {
        if (running) return;
        running = true;
        new Thread(new Runnable() {
            public void run() {
                try {
                    if (!adapterReady() || !isEnabled()) { stop("البلوتوث مقفول"); return; }
                    BluetoothDevice d = adapter.getRemoteDevice(mac);
                    status("بنتصل بـ" + (d.getName() == null ? mac : d.getName()) + "…");
                    try { adapter.cancelDiscovery(); } catch (Exception ignored) {}
                    client = d.createRfcommSocketToServiceRecord(APP_UUID);
                    client.connect();
                    Peer p = new Peer("host", client);
                    p.out = new BufferedWriter(new OutputStreamWriter(client.getOutputStream(), "UTF-8"));
                    peers.put("host", p);
                    startReader(p, false);
                    ui.post(new Runnable() { public void run() { cb.onClientConnected(); } });
                    status("اتصلنا بالطاولة");
                } catch (SecurityException e) {
                    stop("محتاج إذن البلوتوث");
                } catch (IOException e) {
                    stop("مش قادر أتصل — اتأكد إن التاني عامل طاولة والجهازين مقترنين");
                }
            }
        }, "kz-client").start();
    }

    private void startReader(final Peer p, final boolean isServer) {
        p.reader = new Thread(new Runnable() {
            public void run() {
                try {
                    BufferedReader r = new BufferedReader(new InputStreamReader(p.socket.getInputStream(), "UTF-8"));
                    String line;
                    while (running && (line = r.readLine()) != null) {
                        final String msg = line;
                        ui.post(new Runnable() {
                            public void run() { cb.onMessage(p.id, msg); }
                        });
                    }
                } catch (IOException ignored) {
                } finally {
                    dropPeer(p, isServer);
                }
            }
        }, "kz-read-" + p.id);
        p.reader.start();
    }

    private void dropPeer(Peer p, boolean isServer) {
        peers.remove(p.id);
        try { p.socket.close(); } catch (Exception ignored) {}
        if (isServer) {
            final String id = p.id;
            ui.post(new Runnable() { public void run() { cb.onPeerLeft(id); } });
            if (running) status("لاعيب خرج من الطاولة");
        } else {
            stop("الاتصال بالطاولة اتقطع");
        }
    }

    /* ---------------- إرسال ---------------- */
    public void send(String toId, String text) {
        Peer p = peers.get(toId);
        if (p == null || p.out == null) return;
        try {
            synchronized (p.out) {
                p.out.write(text.replace("\n", " "));
                p.out.write("\n");
                p.out.flush();
            }
        } catch (IOException e) {
            dropPeer(p, !"host".equals(p.id));
        }
    }

    public void sendAll(String text) {
        for (String id : new ArrayList<String>(peers.keySet())) send(id, text);
    }

    public int peerCount() { return peers.size(); }

    /* ---------------- إيقاف ---------------- */
    public void stop(String reason) {
        if (!running) return;
        running = false;
        try { if (server != null) server.close(); } catch (Exception ignored) {}
        for (String id : new ArrayList<String>(peers.keySet())) {
            Peer p = peers.get(id);
            if (p != null) { try { p.socket.close(); } catch (Exception ignored) {} }
        }
        peers.clear();
        final String r = reason == null ? "" : reason;
        ui.post(new Runnable() { public void run() { cb.onStopped(r); } });
    }

    private void status(final String msg) {
        ui.post(new Runnable() { public void run() { cb.onStatus(msg); } });
    }
}
