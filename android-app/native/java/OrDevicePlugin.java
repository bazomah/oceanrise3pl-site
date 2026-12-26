package com.oceanrise3pl.courier;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.location.LocationManager;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

/* What the courier app needs from the phone: is it ready to track a shift in the background,
   and the settings screens to fix it. Also shows a phone notification for a new message. */
@CapacitorPlugin(
    name = "OrDevice",
    permissions = { @Permission(alias = "notifications", strings = { "android.permission.POST_NOTIFICATIONS" }) }
)
public class OrDevicePlugin extends Plugin {
    private static final String CHANNEL = "or_messages";

    private boolean granted(String p) {
        return ContextCompat.checkSelfPermission(getContext(), p) == PackageManager.PERMISSION_GRANTED;
    }

    private boolean notificationsOk() {
        if (Build.VERSION.SDK_INT >= 33 && !granted("android.permission.POST_NOTIFICATIONS")) return false;
        return NotificationManagerCompat.from(getContext()).areNotificationsEnabled();
    }

    private boolean batteryOk() {
        PowerManager pm = (PowerManager) getContext().getSystemService(Context.POWER_SERVICE);
        return pm == null || pm.isIgnoringBatteryOptimizations(getContext().getPackageName());
    }

    private boolean gpsOn() {
        LocationManager lm = (LocationManager) getContext().getSystemService(Context.LOCATION_SERVICE);
        if (lm == null) return false;
        if (Build.VERSION.SDK_INT >= 28) return lm.isLocationEnabled();
        return lm.isProviderEnabled(LocationManager.GPS_PROVIDER) || lm.isProviderEnabled(LocationManager.NETWORK_PROVIDER);
    }

    @PluginMethod
    public void status(PluginCall call) {
        JSObject r = new JSObject();
        r.put("location", granted(Manifest.permission.ACCESS_FINE_LOCATION) || granted(Manifest.permission.ACCESS_COARSE_LOCATION));
        r.put("precise", granted(Manifest.permission.ACCESS_FINE_LOCATION));
        r.put("gps", gpsOn());
        r.put("notifications", notificationsOk());
        r.put("battery", batteryOk());
        r.put("maker", Build.MANUFACTURER == null ? "" : Build.MANUFACTURER.toLowerCase());
        r.put("android", Build.VERSION.SDK_INT);
        try {
            r.put("version", getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0).versionName);
        } catch (Exception e) { r.put("version", ""); }
        call.resolve(r);
    }

    /* the system dialog "let this app run in the background" */
    @PluginMethod
    public void battery(PluginCall call) {
        try {
            Intent i = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS);
            i.setData(Uri.parse("package:" + getContext().getPackageName()));
            getActivity().startActivity(i);
        } catch (Exception e) {
            try { getActivity().startActivity(new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)); }
            catch (Exception e2) { openAppSettings(); }
        }
        call.resolve();
    }

    @PluginMethod
    public void notifications(PluginCall call) {
        if (Build.VERSION.SDK_INT < 33 || getPermissionState("notifications") == PermissionState.GRANTED) {
            if (!notificationsOk()) openAppSettings();
            JSObject r = new JSObject(); r.put("granted", notificationsOk()); call.resolve(r);
            return;
        }
        requestPermissionForAlias("notifications", call, "notificationsDone");
    }

    @PermissionCallback
    private void notificationsDone(PluginCall call) {
        if (getPermissionState("notifications") != PermissionState.GRANTED) openAppSettings();
        JSObject r = new JSObject(); r.put("granted", notificationsOk()); call.resolve(r);
    }

    private void openAppSettings() {
        Intent i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
        i.setData(Uri.parse("package:" + getContext().getPackageName()));
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(i);
    }

    @PluginMethod
    public void settings(PluginCall call) { openAppSettings(); call.resolve(); }

    @PluginMethod
    public void gpsSettings(PluginCall call) {
        try { getActivity().startActivity(new Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS)); }
        catch (Exception e) { openAppSettings(); }
        call.resolve();
    }

    /* Xiaomi, Oppo, Vivo, Huawei: their own "auto start" screen; other phones get the app settings */
    @PluginMethod
    public void autostart(PluginCall call) {
        String[][] screens = {
            { "com.miui.securitycenter", "com.miui.permcenter.autostart.AutoStartManagementActivity" },
            { "com.coloros.safecenter", "com.coloros.safecenter.permission.startup.StartupAppListActivity" },
            { "com.oppo.safe", "com.oppo.safe.permission.startup.StartupAppListActivity" },
            { "com.vivo.permissionmanager", "com.vivo.permissionmanager.activity.BgStartUpManagerActivity" },
            { "com.huawei.systemmanager", "com.huawei.systemmanager.startupmgr.ui.StartupNormalAppListActivity" }
        };
        for (String[] s : screens) {
            try {
                Intent i = new Intent(); i.setComponent(new ComponentName(s[0], s[1]));
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(i);
                call.resolve(); return;
            } catch (Exception ignored) {}
        }
        openAppSettings();
        call.resolve();
    }

    /* a phone notification for a new message (the app is running during a shift) */
    @PluginMethod
    public void notify(PluginCall call) {
        String title = call.getString("title", "Ocean Rise");
        String body = call.getString("body", "");
        int id = call.getInt("id", (int) (System.currentTimeMillis() % 100000));
        if (!notificationsOk()) { call.resolve(); return; }
        NotificationManager nm = (NotificationManager) getContext().getSystemService(Context.NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26 && nm != null && nm.getNotificationChannel(CHANNEL) == null) {
            nm.createNotificationChannel(new NotificationChannel(CHANNEL, "الرسائل · Messages", NotificationManager.IMPORTANCE_HIGH));
        }
        Intent open = new Intent(getContext(), MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(getContext(), id, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        NotificationCompat.Builder b = new NotificationCompat.Builder(getContext(), CHANNEL)
            .setSmallIcon(R.drawable.ic_tracking)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .setContentIntent(pi);
        try { NotificationManagerCompat.from(getContext()).notify(id, b.build()); } catch (SecurityException ignored) {}
        call.resolve();
    }

    /* ---------- shift tracking (TrackService) ---------- */
    @PluginMethod
    public void trackStart(PluginCall call) {
        String token = call.getString("token"), anon = call.getString("anon");
        String base = TrackService.resolveBase(getContext(), call.getString("base"));
        if (token == null || anon == null) { call.reject("missing"); return; }
        Intent i = new Intent(getContext(), TrackService.class).setAction(TrackService.START)
            .putExtra("token", token).putExtra("base", base).putExtra("anon", anon)
            .putExtra("title", call.getString("title", "Ocean Rise")).putExtra("text", call.getString("text", ""));
        try { ContextCompat.startForegroundService(getContext(), i); call.resolve(); }
        catch (Exception e) { call.reject("start failed: " + e.getClass().getSimpleName()); }
    }

    @PluginMethod
    public void trackStop(PluginCall call) {
        if (TrackService.running) {
            try { getContext().startService(new Intent(getContext(), TrackService.class).setAction(TrackService.STOP)); } catch (Exception ignored) {}
        }
        getContext().getSharedPreferences(TrackService.PREFS, Context.MODE_PRIVATE).edit().clear().apply();
        call.resolve();
    }

    @PluginMethod
    public void trackStatus(PluginCall call) {
        JSObject r = new JSObject();
        r.put("running", TrackService.running);
        android.location.Location l = TrackService.last;
        if (l != null) { r.put("lat", l.getLatitude()); r.put("lng", l.getLongitude()); r.put("acc", l.hasAccuracy() ? Math.round(l.getAccuracy()) : 0); }
        r.put("fixAt", TrackService.lastFixAt);
        r.put("sentAt", TrackService.lastSentAt);
        r.put("result", TrackService.lastResult);
        r.put("location", granted(Manifest.permission.ACCESS_FINE_LOCATION) || granted(Manifest.permission.ACCESS_COARSE_LOCATION));
        r.put("gps", gpsOn());
        call.resolve(r);
    }
}
