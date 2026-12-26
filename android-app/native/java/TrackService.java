package com.oceanrise3pl.courier;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;

import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;

import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONObject;

/* Shift tracking that does not depend on the app screen: a foreground service (fixed notification)
   reads the phone's location and sends the newest point every minute with the shift's tracking token.
   The server answers "ended" when the shift is over (or the token was replaced): the service then stops itself.
   It keeps going when the courier leaves the app, locks the screen, or Android closes the app screen. */
public class TrackService extends Service implements LocationListener {
    static final String START = "or.track.START", STOP = "or.track.STOP";
    static final String PREFS = "or_track";
    static final String CHANNEL = "or_track";
    static final String BASE_URL = "https://cvldaddhjgaaqkacdfpe.supabase.co";
    static final String DEBUG_TEST_BASE = "http://10.0.2.2:8080";
    static final int NOTE_ID = 7301;
    static final long SEND_EVERY_MS = 60_000, FIX_MAX_AGE_MS = 180_000;

    /* Production builds always pin the official Supabase origin; debug builds also allow the emulator test harness. */
    static String resolveBase(Context ctx, String raw) {
        boolean debuggable = ctx != null && (ctx.getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
        if (debuggable && DEBUG_TEST_BASE.equals(raw)) return DEBUG_TEST_BASE;
        return BASE_URL;
    }

    /* read by OrDevicePlugin.trackStatus */
    static volatile boolean running = false;
    static volatile Location last = null;
    static volatile long lastSentAt = 0, lastFixAt = 0;
    static volatile String lastResult = "";

    private final Handler main = new Handler(Looper.getMainLooper());
    private final ExecutorService net = Executors.newSingleThreadExecutor();
    private LocationManager lm;
    private PowerManager.WakeLock wake;
    private String token, base, anon;
    private boolean sending = false;

    private final Runnable tick = new Runnable() {
        @Override public void run() { send(); main.postDelayed(this, SEND_EVERY_MS); }
    };

    @Override public IBinder onBind(Intent i) { return null; }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        SharedPreferences p = getSharedPreferences(PREFS, MODE_PRIVATE);
        if (intent != null && STOP.equals(intent.getAction())) { p.edit().clear().apply(); shutdown(); return START_NOT_STICKY; }
        if (intent != null && START.equals(intent.getAction())) {
            String safeBase = resolveBase(this, intent.getStringExtra("base"));
            p.edit().putString("token", intent.getStringExtra("token")).putString("base", safeBase)
                .putString("anon", intent.getStringExtra("anon")).putString("title", intent.getStringExtra("title"))
                .putString("text", intent.getStringExtra("text")).apply();
        }
        token = p.getString("token", null); base = resolveBase(this, p.getString("base", null)); anon = p.getString("anon", null);
        /* the fixed notification must go up right away (Android rule for foreground services) */
        Notification n = note(p.getString("title", "Ocean Rise"), p.getString("text", ""));
        try {
            if (Build.VERSION.SDK_INT >= 29) startForeground(NOTE_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION);
            else startForeground(NOTE_ID, n);
        } catch (Exception e) { lastResult = "fgs:" + e.getClass().getSimpleName(); stopSelf(); return START_NOT_STICKY; }
        if (token == null || base == null || anon == null || !hasPermission()) { lastResult = token == null ? "no token" : "no permission"; shutdown(); return START_NOT_STICKY; }
        if (!running) {
            running = true;
            PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
            if (pm != null) { wake = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "oceanrise:track"); wake.setReferenceCounted(false); wake.acquire(12 * 3600_000L); }
            listen();
            main.postDelayed(tick, 5_000);
        }
        return START_STICKY;   // Android restarts it (with the saved token) if it has to close the app
    }

    private boolean hasPermission() {
        return ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
            || ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    @SuppressWarnings("MissingPermission")
    private void listen() {
        lm = (LocationManager) getSystemService(Context.LOCATION_SERVICE);
        if (lm == null) return;
        for (String prov : new String[] { LocationManager.GPS_PROVIDER, LocationManager.NETWORK_PROVIDER }) {
            try { if (lm.getAllProviders().contains(prov)) lm.requestLocationUpdates(prov, 10_000, 0, this, Looper.getMainLooper()); } catch (Exception ignored) {}
        }
        try {
            Location g = lm.getLastKnownLocation(LocationManager.GPS_PROVIDER);
            if (g != null && System.currentTimeMillis() - g.getTime() < 60_000) onLocationChanged(g);
        } catch (Exception ignored) {}
    }

    @Override
    public void onLocationChanged(Location l) {
        Location cur = last;
        long now = System.currentTimeMillis();
        /* keep the newer point; a network point does not replace a fresh, more precise GPS point */
        if (cur != null && now - lastFixAt < 20_000 && l.hasAccuracy() && cur.hasAccuracy() && l.getAccuracy() > cur.getAccuracy() * 2) return;
        last = l; lastFixAt = now;
    }
    @Override public void onProviderEnabled(String p) {}
    @Override public void onProviderDisabled(String p) {}
    @Override public void onStatusChanged(String p, int s, Bundle b) {}

    private void send() {
        final Location l = last;
        if (l == null || sending || System.currentTimeMillis() - lastFixAt > FIX_MAX_AGE_MS) return;   // no fresh point: say nothing (the dashboard shows "late")
        sending = true;
        final String body;
        try {
            JSONObject obj = new JSONObject();
            obj.put("p_token", token);
            obj.put("p_lat", Math.round(l.getLatitude() * 1_000_000d) / 1_000_000d);
            obj.put("p_lng", Math.round(l.getLongitude() * 1_000_000d) / 1_000_000d);
            obj.put("p_acc", l.hasAccuracy() ? Math.round(l.getAccuracy()) : 0);
            body = obj.toString();
        } catch (Exception e) {
            sending = false;
            lastResult = "json";
            return;
        }
        net.execute(() -> {
            String res;
            try {
                HttpURLConnection c = (HttpURLConnection) new URL(base + "/rest/v1/rpc/courier_location_ping_token").openConnection();
                c.setConnectTimeout(15_000); c.setReadTimeout(15_000); c.setRequestMethod("POST"); c.setDoOutput(true);
                c.setRequestProperty("Content-Type", "application/json"); c.setRequestProperty("apikey", anon); c.setRequestProperty("Authorization", "Bearer " + anon);
                try (OutputStream o = c.getOutputStream()) { o.write(body.getBytes(StandardCharsets.UTF_8)); }
                int code = c.getResponseCode();
                InputStream in = code < 400 ? c.getInputStream() : c.getErrorStream();
                byte[] buf = new byte[512]; int n = in == null ? 0 : in.read(buf);
                res = (n > 0 ? new String(buf, 0, n, StandardCharsets.UTF_8) : "").replace("\"", "").trim();
                if (code >= 400) res = "http " + code;
                c.disconnect();
            } catch (Exception e) { res = "net:" + e.getClass().getSimpleName(); }
            final String r = res;
            main.post(() -> {
                sending = false; lastResult = r;
                if ("ok".equals(r)) lastSentAt = System.currentTimeMillis();
                else if ("ended".equals(r)) { getSharedPreferences(PREFS, MODE_PRIVATE).edit().clear().apply(); shutdown(); }
            });
        });
    }

    private Notification note(String title, String text) {
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26 && nm != null && nm.getNotificationChannel(CHANNEL) == null) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "تتبع المناوبة · Shift tracking", NotificationManager.IMPORTANCE_LOW);
            ch.setShowBadge(false); nm.createNotificationChannel(ch);
        }
        Intent open = new Intent(this, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(this, NOTE_ID, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        return new NotificationCompat.Builder(this, CHANNEL).setSmallIcon(R.drawable.ic_tracking).setContentTitle(title).setContentText(text)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(text)).setOngoing(true).setOnlyAlertOnce(true)
            .setCategory(NotificationCompat.CATEGORY_SERVICE).setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
            .setContentIntent(pi).build();
    }

    private void shutdown() {
        running = false;
        main.removeCallbacks(tick);
        if (lm != null) { try { lm.removeUpdates(this); } catch (Exception ignored) {} lm = null; }
        if (wake != null && wake.isHeld()) wake.release();
        last = null; lastFixAt = 0;
        if (Build.VERSION.SDK_INT >= 24) stopForeground(STOP_FOREGROUND_REMOVE); else stopForeground(true);
        stopSelf();
    }

    @Override public void onDestroy() { running = false; main.removeCallbacks(tick); if (lm != null) try { lm.removeUpdates(this); } catch (Exception ignored) {} if (wake != null && wake.isHeld()) wake.release(); net.shutdown(); super.onDestroy(); }
}
