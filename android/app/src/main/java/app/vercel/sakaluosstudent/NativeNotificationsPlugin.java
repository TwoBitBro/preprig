package app.vercel.sakaluosstudent;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.os.Build;
import android.widget.RemoteViews;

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
import com.google.firebase.messaging.FirebaseMessaging;

@CapacitorPlugin(
    name = "NativeNotifications",
    permissions = {
        @Permission(alias = "notifications", strings = { Manifest.permission.POST_NOTIFICATIONS })
    }
)
public class NativeNotificationsPlugin extends Plugin {
    public static final String CHANNEL_MESSAGES = "studentos_messages";
    public static final String CHANNEL_MESSAGES_SILENT = "studentos_messages_silent";
    public static final String CHANNEL_REMINDERS = "studentos_reminders";
    public static final String THEME_PREFS = "studentos_notif_theme";
    public static final String EXTRA_OPEN_VIEW = "open_view";
    public static final String EXTRA_OPEN_ROOM = "open_room";

    private static int parseHexOrDefault(String hex, String fallback) {
        try {
            if (hex != null && hex.trim().startsWith("#")) {
                return Color.parseColor(hex.trim());
            }
        } catch (Exception ignored) {
            // Fall through to default.
        }
        return Color.parseColor(fallback);
    }

    public static int getAccentColor(Context ctx) {
        if (ctx == null) return Color.parseColor("#6366f1");
        SharedPreferences prefs = ctx.getSharedPreferences(THEME_PREFS, Context.MODE_PRIVATE);
        return parseHexOrDefault(prefs.getString("accent", "#6366f1"), "#6366f1");
    }

    public static int getSurfaceColor(Context ctx) {
        if (ctx == null) return Color.parseColor("#141820");
        SharedPreferences prefs = ctx.getSharedPreferences(THEME_PREFS, Context.MODE_PRIVATE);
        return parseHexOrDefault(prefs.getString("surface", "#141820"), "#141820");
    }

    public static int getTextColor(Context ctx) {
        if (ctx == null) return Color.parseColor("#f4f4f6");
        SharedPreferences prefs = ctx.getSharedPreferences(THEME_PREFS, Context.MODE_PRIVATE);
        return parseHexOrDefault(prefs.getString("text", "#f4f4f6"), "#f4f4f6");
    }

    public static int getMutedColor(Context ctx) {
        int text = getTextColor(ctx);
        return Color.argb(200, Color.red(text), Color.green(text), Color.blue(text));
    }

    public static String getThemeLabel(Context ctx) {
        if (ctx == null) return "";
        return ctx.getSharedPreferences(THEME_PREFS, Context.MODE_PRIVATE).getString("label", "");
    }

    public static NotificationCompat.Builder buildThemedNotification(
        Context ctx,
        String channelId,
        String title,
        String body,
        PendingIntent pendingIntent
    ) {
        int accent = getAccentColor(ctx);
        int surface = getSurfaceColor(ctx);
        int text = getTextColor(ctx);
        int muted = getMutedColor(ctx);
        String label = getThemeLabel(ctx);
        String badge = (label != null && !label.isEmpty() ? label : "Student OS").toUpperCase();

        RemoteViews rv = new RemoteViews(ctx.getPackageName(), R.layout.notif_themed);
        rv.setInt(R.id.notif_root, "setBackgroundColor", surface);
        rv.setInt(R.id.notif_accent_bar, "setBackgroundColor", accent);
        rv.setTextViewText(R.id.notif_title, title);
        rv.setTextColor(R.id.notif_title, text);
        rv.setTextViewText(R.id.notif_badge, badge);
        rv.setTextColor(R.id.notif_badge, accent);
        rv.setTextViewText(R.id.notif_body, body);
        rv.setTextColor(R.id.notif_body, muted);

        return new NotificationCompat.Builder(ctx, channelId)
            .setSmallIcon(ctx.getApplicationInfo().icon)
            .setColor(accent)
            .setContentTitle(title)
            .setContentText(body)
            .setSubText(label != null && !label.isEmpty() ? label : "Student OS")
            .setStyle(new NotificationCompat.DecoratedCustomViewStyle())
            .setCustomContentView(rv)
            .setCustomBigContentView(rv)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .setContentIntent(pendingIntent);
    }

    @Override
    public void load() {
        super.load();
        ensureChannels(getContext());
    }

    public static void ensureChannels(Context ctx) {
        if (ctx == null || Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;

        NotificationChannel messages = new NotificationChannel(
            CHANNEL_MESSAGES,
            "Study Messages",
            NotificationManager.IMPORTANCE_HIGH
        );
        messages.setDescription("Live Study Duel & room chat messages.");
        messages.enableVibration(true);
        nm.createNotificationChannel(messages);

        NotificationChannel messagesSilent = new NotificationChannel(
            CHANNEL_MESSAGES_SILENT,
            "Study Messages (Muted)",
            NotificationManager.IMPORTANCE_LOW
        );
        messagesSilent.setDescription("Silent Study Duel & room chat messages.");
        messagesSilent.setSound(null, null);
        messagesSilent.enableVibration(false);
        nm.createNotificationChannel(messagesSilent);

        NotificationChannel reminders = new NotificationChannel(
            CHANNEL_REMINDERS,
            "Study Reminders",
            NotificationManager.IMPORTANCE_HIGH
        );
        reminders.setDescription("Tasks, timetable, exam, and Sujo study reminders.");
        reminders.enableVibration(true);
        nm.createNotificationChannel(reminders);
    }

    private boolean isPostGranted() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return true;
        return ContextCompat.checkSelfPermission(
            getContext(),
            Manifest.permission.POST_NOTIFICATIONS
        ) == PackageManager.PERMISSION_GRANTED;
    }

    @PluginMethod
    public void hasPermission(PluginCall call) {
        JSObject res = new JSObject();
        res.put("granted", isPostGranted());
        call.resolve(res);
    }

    @PluginMethod
    public void requestPermission(PluginCall call) {
        if (isPostGranted()) {
            JSObject res = new JSObject();
            res.put("granted", true);
            call.resolve(res);
            return;
        }
        requestPermissionForAlias("notifications", call, "permissionResult");
    }

    @PermissionCallback
    private void permissionResult(PluginCall call) {
        if (call == null) return;
        JSObject res = new JSObject();
        boolean granted = isPostGranted() || getPermissionState("notifications") == PermissionState.GRANTED;
        res.put("granted", granted);
        call.resolve(res);
    }

    @PluginMethod
    public void show(PluginCall call) {
        if (!isPostGranted()) {
            JSObject res = new JSObject();
            res.put("delivered", false);
            res.put("reason", "permission-denied");
            call.resolve(res);
            return;
        }

        String title = call.getString("title", "Student OS");
        String body = call.getString("body", "");
        String channelKey = call.getString("channel", "reminders");
        boolean silent = Boolean.TRUE.equals(call.getBoolean("silent", false));
        String tag = call.getString("tag", "studentos-" + System.currentTimeMillis());
        String defaultView = "messages".equalsIgnoreCase(channelKey) ? "Student Community" : "To-do List";
        String openView = call.getString("openView", defaultView);
        String openRoom = call.getString("openRoom", "");

        Context ctx = getContext();
        ensureChannels(ctx);
        String channelId = "messages".equalsIgnoreCase(channelKey)
            ? (silent ? CHANNEL_MESSAGES_SILENT : CHANNEL_MESSAGES)
            : CHANNEL_REMINDERS;

        Intent launchIntent = new Intent(ctx, MainActivity.class);
        launchIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        if (openView != null && !openView.isEmpty()) {
            launchIntent.putExtra(EXTRA_OPEN_VIEW, openView);
        }
        if (openRoom != null && !openRoom.isEmpty()) {
            launchIntent.putExtra(EXTRA_OPEN_ROOM, openRoom);
        }
        PendingIntent pendingIntent = PendingIntent.getActivity(
            ctx,
            tag.hashCode(),
            launchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        NotificationCompat.Builder builder = buildThemedNotification(
            ctx,
            channelId,
            title,
            body,
            pendingIntent
        );

        try {
            NotificationManagerCompat.from(ctx).notify(tag.hashCode(), builder.build());
            JSObject res = new JSObject();
            res.put("delivered", true);
            call.resolve(res);
        } catch (SecurityException ex) {
            JSObject res = new JSObject();
            res.put("delivered", false);
            res.put("reason", "permission-denied");
            call.resolve(res);
        }
    }

    @PluginMethod
    public void scheduleReminder(PluginCall call) {
        String id = call.getString("id", "");
        String title = call.getString("title", "Study reminder · Student OS");
        String body = call.getString("body", "");
        Double triggerDouble = call.getDouble("triggerAtMs", 0.0);
        long triggerAtMs = triggerDouble == null ? 0L : triggerDouble.longValue();

        if (id == null || id.isEmpty() || triggerAtMs <= System.currentTimeMillis() + 5_000L) {
            JSObject res = new JSObject();
            res.put("scheduled", false);
            call.resolve(res);
            return;
        }

        ReminderAlarmReceiver.schedule(getContext(), id, title, body, triggerAtMs);
        JSObject res = new JSObject();
        res.put("scheduled", true);
        call.resolve(res);
    }

    @PluginMethod
    public void cancelReminder(PluginCall call) {
        String id = call.getString("id", "");
        if (id != null && !id.isEmpty()) {
            ReminderAlarmReceiver.cancel(getContext(), id);
        }
        JSObject res = new JSObject();
        res.put("cancelled", true);
        call.resolve(res);
    }

    @PluginMethod
    public void setTheme(PluginCall call) {
        String accent = call.getString("accent", "#6366f1");
        String surface = call.getString("surface", "#141820");
        String text = call.getString("text", "#f4f4f6");
        String label = call.getString("label", "");
        getContext()
            .getSharedPreferences(THEME_PREFS, Context.MODE_PRIVATE)
            .edit()
            .putString("accent", accent)
            .putString("surface", surface)
            .putString("text", text)
            .putString("label", label)
            .apply();
        JSObject res = new JSObject();
        res.put("saved", true);
        call.resolve(res);
    }

    @PluginMethod
    public void getFcmToken(PluginCall call) {
        try {
            FirebaseMessaging.getInstance().getToken()
                .addOnCompleteListener(task -> {
                    JSObject res = new JSObject();
                    if (task.isSuccessful() && task.getResult() != null) {
                        String token = task.getResult();
                        getContext()
                            .getSharedPreferences(StudentOsMessagingService.PREFS_NAME, Context.MODE_PRIVATE)
                            .edit()
                            .putString(StudentOsMessagingService.KEY_TOKEN, token)
                            .apply();
                        res.put("token", token);
                    } else {
                        String cached = getContext()
                            .getSharedPreferences(StudentOsMessagingService.PREFS_NAME, Context.MODE_PRIVATE)
                            .getString(StudentOsMessagingService.KEY_TOKEN, "");
                        res.put("token", cached == null ? "" : cached);
                    }
                    call.resolve(res);
                });
        } catch (Exception ex) {
            JSObject res = new JSObject();
            res.put("token", "");
            call.resolve(res);
        }
    }
}
