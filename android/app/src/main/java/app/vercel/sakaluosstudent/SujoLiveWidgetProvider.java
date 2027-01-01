package app.vercel.sakaluosstudent;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.widget.RemoteViews;

public class SujoLiveWidgetProvider extends AppWidgetProvider {
    @Override
    public void onUpdate(Context context, AppWidgetManager mgr, int[] ids) {
        for (int id : ids) {
            RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_sujo_live);
            WidgetThemeHelper.applyCard(context, views, R.id.sujo_w_bg, 360, 360, 56);
            views.setTextColor(R.id.sujo_w_title, WidgetThemeHelper.text(context));
            views.setTextColor(R.id.sujo_w_sub, WidgetThemeHelper.muted(context));
            views.setTextColor(R.id.sujo_w_btn_ask, WidgetThemeHelper.accent(context));
            views.setOnClickPendingIntent(R.id.sujo_widget_root, WidgetThemeHelper.openViewIntent(context, "AI Personal Tutor", 201));
            mgr.updateAppWidget(id, views);
        }
    }
}
