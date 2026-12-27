package app.vercel.sakaluosstudent;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;

import androidx.annotation.NonNull;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;

import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;

import java.util.Map;

/**
 * Receives Firebase Cloud Messaging (FCM) pushes even when Student OS is
 * completely swiped away / closed / screen off, and displays theme-matched
 * heads-up notifications on the Study Messages channel.
 */
public class StudentOsMessagingService extends FirebaseMessagingService {
    public static final String PREFS_NAME = "studentos_fcm";
    public static final String KEY_TOKEN = "fcm_token";

    @Override
    public void onNewToken(@NonNull String token) {
        super.onNewToken(token);
        getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_TOKEN, token)
            .apply();
    }

    @Override
    public void onMessageReceived(@NonNull RemoteMessage remoteMessage) {
        super.onMessageReceived(remoteMessage);

        Map<String, String> data = remoteMessage.getData();
        RemoteMessage.Notification notif = remoteMessage.getNotification();

        String title = (notif != null && notif.getTitle() != null)
            ? notif.getTitle()
            : data.getOrDefault("title", "New message · Student OS");
        String body = (notif != null && notif.getBody() != null)
            ? notif.getBody()
            : data.getOrDefault("body", "");
        String channelKey = data.getOrDefault("channel", "messages");
        String tag = data.getOrDefault("tag", "fcm-" + System.currentTimeMillis());

        NativeNotificationsPlugin.ensureChannels(this);
        String channelId = "reminders".equalsIgnoreCase(channelKey)
            ? NativeNotificationsPlugin.CHANNEL_REMINDERS
            : NativeNotificationsPlugin.CHANNEL_MESSAGES;

        Intent launchIntent = new Intent(this, MainActivity.class);
        launchIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pendingIntent = PendingIntent.getActivity(
            this,
            tag.hashCode(),
            launchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        int accentColor = NativeNotificationsPlugin.getAccentColor(this);
        String themeLabel = NativeNotificationsPlugin.getThemeLabel(this);

        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, channelId)
            .setSmallIcon(getApplicationInfo().icon)
            .setColor(accentColor)
            .setContentTitle(title)
            .setContentText(body)
            .setSubText(themeLabel != null && !themeLabel.isEmpty() ? themeLabel : "Student OS")
            .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .setContentIntent(pendingIntent);

        try {
            NotificationManagerCompat.from(this).notify(tag.hashCode(), builder.build());
        } catch (SecurityException ignored) {
            // Notification permission revoked by user.
        }
    }
}
