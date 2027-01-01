package app.vercel.sakaluosstudent;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.SharedPreferences;
import android.widget.RemoteViews;

public class FocusRingWidgetProvider extends AppWidgetProvider {
    @Override
    public void onUpdate(Context context, AppWidgetManager mgr, int[] ids) {
        SharedPreferences prefs = context.getSharedPreferences(NativeWidgetsPlugin.PREFS, Context.MODE_PRIVATE);
        int mins = prefs.getInt("focusMinutes", 0);
        int tasks = prefs.getInt("tasksOpen", 0);
        int streak = prefs.getInt("streakDays", 0);
        String stat = mins >= 60 ? (mins / 60) + "h " + (mins % 60) + "m" : mins + "m";

        for (int id : ids) {
            RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_focus_ring);
            WidgetThemeHelper.applyCard(context, views, R.id.focus_w_bg, 360, 360, 56);
            views.setTextViewText(R.id.focus_w_stat, stat);
            views.setTextViewText(R.id.focus_w_meta, streak + "d streak · " + tasks + " tasks");
            views.setTextColor(R.id.focus_w_stat, WidgetThemeHelper.text(context));
            views.setTextColor(R.id.focus_w_label, WidgetThemeHelper.accent(context));
            views.setTextColor(R.id.focus_w_meta, WidgetThemeHelper.muted(context));
            views.setOnClickPendingIntent(R.id.focus_widget_root, WidgetThemeHelper.openViewIntent(context, "Screen Time", 401));
            mgr.updateAppWidget(id, views);
        }
    }
}
