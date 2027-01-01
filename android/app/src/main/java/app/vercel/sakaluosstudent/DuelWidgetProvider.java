package app.vercel.sakaluosstudent;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.widget.RemoteViews;

public class DuelWidgetProvider extends AppWidgetProvider {
    @Override
    public void onUpdate(Context context, AppWidgetManager mgr, int[] ids) {
        for (int id : ids) {
            RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_duel_chat);
            WidgetThemeHelper.applyCard(context, views, R.id.duel_w_bg, 360, 360, 56);
            views.setTextColor(R.id.duel_w_title, WidgetThemeHelper.text(context));
            views.setTextColor(R.id.duel_w_sub, WidgetThemeHelper.muted(context));
            views.setTextColor(R.id.duel_w_cta, WidgetThemeHelper.accent(context));
            views.setOnClickPendingIntent(R.id.duel_widget_root, WidgetThemeHelper.openViewIntent(context, "Student Community", 301));
            mgr.updateAppWidget(id, views);
        }
    }
}
