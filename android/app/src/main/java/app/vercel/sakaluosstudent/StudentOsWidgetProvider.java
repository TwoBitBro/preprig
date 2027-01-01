package app.vercel.sakaluosstudent;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.widget.RemoteViews;

public class StudentOsWidgetProvider extends AppWidgetProvider {
    @Override
    public void onUpdate(Context context, AppWidgetManager mgr, int[] ids) {
        for (int id : ids) {
            RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_studentos);
            WidgetThemeHelper.applyCard(context, views, R.id.sos_w_bg, 680, 170, 44);
            views.setTextColor(R.id.sos_w_title, WidgetThemeHelper.text(context));
            views.setTextColor(R.id.sos_w_sub, WidgetThemeHelper.muted(context));
            views.setTextColor(R.id.sos_w_btn_ai, WidgetThemeHelper.accent(context));
            views.setTextColor(R.id.sos_w_btn_sujo, WidgetThemeHelper.accent(context));
            views.setTextColor(R.id.sos_w_btn_focus, WidgetThemeHelper.accent(context));

            views.setOnClickPendingIntent(R.id.sos_widget_root, WidgetThemeHelper.openViewIntent(context, "Dashboard", 101));
            views.setOnClickPendingIntent(R.id.sos_w_btn_ai, WidgetThemeHelper.openViewIntent(context, "AI Personal Tutor", 102));
            views.setOnClickPendingIntent(R.id.sos_w_btn_sujo, WidgetThemeHelper.openViewIntent(context, "AI Doubt Solver", 103));
            views.setOnClickPendingIntent(R.id.sos_w_btn_focus, WidgetThemeHelper.openViewIntent(context, "Focus Mode", 104));
            mgr.updateAppWidget(id, views);
        }
    }
}
