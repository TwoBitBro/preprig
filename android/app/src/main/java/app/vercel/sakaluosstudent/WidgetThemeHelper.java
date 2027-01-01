package app.vercel.sakaluosstudent;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.RectF;
import android.widget.RemoteViews;

public class WidgetThemeHelper {
    public static int parseHex(String hex, int fallback) {
        try {
            if (hex == null || hex.trim().isEmpty()) return fallback;
            return Color.parseColor(hex.trim());
        } catch (Exception e) {
            return fallback;
        }
    }

    public static Bitmap makeGlassCard(int widthPx, int heightPx, int radiusPx, int fillColor, int borderColor, int accentGlow) {
        Bitmap bmp = Bitmap.createBitmap(widthPx, heightPx, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(bmp);
        RectF rect = new RectF(2f, 2f, widthPx - 2f, heightPx - 2f);

        Paint fill = new Paint(Paint.ANTI_ALIAS_FLAG);
        fill.setColor(fillColor);
        canvas.drawRoundRect(rect, radiusPx, radiusPx, fill);

        // Subtle futuristic top-corner accent sheen
        Paint glow = new Paint(Paint.ANTI_ALIAS_FLAG);
        int g = Color.argb(46, Color.red(accentGlow), Color.green(accentGlow), Color.blue(accentGlow));
        glow.setColor(g);
        canvas.drawRoundRect(new RectF(2f, 2f, widthPx - 2f, heightPx * 0.42f), radiusPx, radiusPx, glow);

        // Specular 1.5px hairline rim
        Paint border = new Paint(Paint.ANTI_ALIAS_FLAG);
        border.setStyle(Paint.Style.STROKE);
        border.setStrokeWidth(3f);
        border.setColor(borderColor);
        canvas.drawRoundRect(rect, radiusPx, radiusPx, border);
        return bmp;
    }

    public static void applyCard(Context ctx, RemoteViews views, int bgViewId, int w, int h, int radius) {
        SharedPreferences prefs = ctx.getSharedPreferences(NativeWidgetsPlugin.PREFS, Context.MODE_PRIVATE);
        int bg = parseHex(prefs.getString("bgHex", "#CC121426"), Color.parseColor("#CC121426"));
        int border = parseHex(prefs.getString("borderHex", "#66FFFFFF"), Color.parseColor("#66FFFFFF"));
        int accent = parseHex(prefs.getString("accentHex", "#7C5CFF"), Color.parseColor("#7C5CFF"));
        views.setImageViewBitmap(bgViewId, makeGlassCard(w, h, radius, bg, border, accent));
    }

    public static int accent(Context ctx) {
        return parseHex(ctx.getSharedPreferences(NativeWidgetsPlugin.PREFS, Context.MODE_PRIVATE).getString("accentHex", "#A78BFA"), Color.parseColor("#A78BFA"));
    }

    public static int text(Context ctx) {
        return parseHex(ctx.getSharedPreferences(NativeWidgetsPlugin.PREFS, Context.MODE_PRIVATE).getString("textHex", "#F8FAFC"), Color.parseColor("#F8FAFC"));
    }

    public static int muted(Context ctx) {
        return parseHex(ctx.getSharedPreferences(NativeWidgetsPlugin.PREFS, Context.MODE_PRIVATE).getString("mutedHex", "#B8B2D8"), Color.parseColor("#B8B2D8"));
    }

    public static PendingIntent openViewIntent(Context ctx, String viewName, int reqCode) {
        Intent i = new Intent(ctx, MainActivity.class);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        i.putExtra(NativeNotificationsPlugin.EXTRA_OPEN_VIEW, viewName);
        return PendingIntent.getActivity(ctx, reqCode, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}
