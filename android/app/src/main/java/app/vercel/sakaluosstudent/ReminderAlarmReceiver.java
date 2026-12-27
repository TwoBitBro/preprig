package app.vercel.sakaluosstudent;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;

import org.json.JSONObject;

import java.util.Map;

/**
 * Fires native Android reminder notifications via AlarmManager even when Student OS
 * is completely swiped away / closed, and reschedules pending reminders after reboot.
 */
public class ReminderAlarmReceiver extends BroadcastReceiver {
    public static final String ACTION_REMINDER = "app.vercel.sakaluosstudent.REMINDER_ALARM";
    public static final String PREFS_NAME = "studentos_reminder_alarms";

    @Override
    public void onReceive(Context context, Intent intent) {
        if (context == null || intent == null) return;
        String action = intent.getAction();

        if (Intent.ACTION_BOOT_COMPLETED.equals(action)) {
            rescheduleAll(context);
            return;
        }

        if (!ACTION_REMINDER.equals(action)) return;

        String id = intent.getStringExtra("id");
        String title = intent.getStringExtra("title");
        String body = intent.getStringExtra("body");
        if (id == null || id.isEmpty()) id = String.valueOf(System.currentTimeMillis());
        if (title == null || title.isEmpty()) title = "Study reminder · Student OS";
        if (body == null) body = "Time to check your study task!";

        NativeNotificationsPlugin.ensureChannels(context);

        Intent launchIntent = new Intent(context, MainActivity.class);
        launchIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent contentIntent = PendingIntent.getActivity(
            context,
            id.hashCode(),
            launchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        int accentColor = NativeNotificationsPlugin.getAccentColor(context);
        String themeLabel = NativeNotificationsPlugin.getThemeLabel(context);

        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, NativeNotificationsPlugin.CHANNEL_REMINDERS)
            .setSmallIcon(context.getApplicationInfo().icon)
            .setColor(accentColor)
            .setContentTitle(title)
            .setContentText(body)
            .setSubText(themeLabel != null && !themeLabel.isEmpty() ? themeLabel : "Student OS")
            .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .setContentIntent(contentIntent);

        try {
            NotificationManagerCompat.from(context).notify(id.hashCode(), builder.build());
        } catch (SecurityException ignored) {
            // Permission revoked after scheduling.
        }

        // Remove fired one-shot alarm from persisted prefs.
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE).edit().remove(id).apply();
    }

    public static void schedule(Context context, String id, String title, String body, long triggerAtMs) {
        if (context == null || id == null || id.isEmpty()) return;
        long now = System.currentTimeMillis();
        if (triggerAtMs <= now + 5_000L) return;

        try {
            JSONObject obj = new JSONObject();
            obj.put("id", id);
            obj.put("title", title == null ? "Study reminder · Student OS" : title);
            obj.put("body", body == null ? "" : body);
            obj.put("triggerAtMs", triggerAtMs);
            context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .edit()
                .putString(id, obj.toString())
                .apply();
        } catch (Exception ignored) {
            // Continue scheduling even if persistence fails.
        }

        AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;

        Intent intent = new Intent(context, ReminderAlarmReceiver.class);
        intent.setAction(ACTION_REMINDER);
        intent.putExtra("id", id);
        intent.putExtra("title", title);
        intent.putExtra("body", body);

        PendingIntent pi = PendingIntent.getBroadcast(
            context,
            id.hashCode(),
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !am.canScheduleExactAlarms()) {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, pi);
            } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, pi);
            } else {
                am.setExact(AlarmManager.RTC_WAKEUP, triggerAtMs, pi);
            }
        } catch (SecurityException ex) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, pi);
            } else {
                am.set(AlarmManager.RTC_WAKEUP, triggerAtMs, pi);
            }
        }
    }

    public static void cancel(Context context, String id) {
        if (context == null || id == null || id.isEmpty()) return;
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE).edit().remove(id).apply();

        AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;

        Intent intent = new Intent(context, ReminderAlarmReceiver.class);
        intent.setAction(ACTION_REMINDER);
        PendingIntent pi = PendingIntent.getBroadcast(
            context,
            id.hashCode(),
            intent,
            PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE
        );
        if (pi != null) {
            am.cancel(pi);
            pi.cancel();
        }
    }

    public static void rescheduleAll(Context context) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        Map<String, ?> all = prefs.getAll();
        long now = System.currentTimeMillis();
        for (Map.Entry<String, ?> entry : all.entrySet()) {
            try {
                JSONObject obj = new JSONObject(String.valueOf(entry.getValue()));
                long triggerAtMs = obj.optLong("triggerAtMs", 0);
                if (triggerAtMs > now + 5_000L) {
                    schedule(
                        context,
                        obj.optString("id", entry.getKey()),
                        obj.optString("title", "Study reminder · Student OS"),
                        obj.optString("body", ""),
                        triggerAtMs
                    );
                } else {
                    prefs.edit().remove(entry.getKey()).apply();
                }
            } catch (Exception ignored) {
                prefs.edit().remove(entry.getKey()).apply();
            }
        }
    }
}
