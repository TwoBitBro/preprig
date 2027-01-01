package app.vercel.sakaluosstudent;

import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "NativeWidgets")
public class NativeWidgetsPlugin extends Plugin {
    public static final String PREFS = "studentos_widget_state";

    @PluginMethod
    public void updateWidgetState(PluginCall call) {
        Context ctx = getContext();
        SharedPreferences prefs = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        prefs.edit()
            .putString("bgHex", call.getString("bgHex", "#CC121426"))
            .putString("borderHex", call.getString("borderHex", "#66FFFFFF"))
            .putString("accentHex", call.getString("accentHex", "#7C5CFF"))
            .putString("textHex", call.getString("textHex", "#F8FAFC"))
            .putString("mutedHex", call.getString("mutedHex", "#B8B2D8"))
            .putInt("focusMinutes", call.getInt("focusMinutes", 0))
            .putInt("tasksOpen", call.getInt("tasksOpen", 0))
            .putInt("streakDays", call.getInt("streakDays", 0))
            .apply();

        Class<?>[] providers = new Class<?>[] {
            StudentOsWidgetProvider.class,
            SujoLiveWidgetProvider.class,
            DuelWidgetProvider.class,
            FocusRingWidgetProvider.class
        };
        AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
        for (Class<?> cls : providers) {
            int[] ids = mgr.getAppWidgetIds(new ComponentName(ctx, cls));
            if (ids != null && ids.length > 0) {
                Intent i = new Intent(ctx, cls);
                i.setAction(AppWidgetManager.ACTION_APPWIDGET_UPDATE);
                i.putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids);
                ctx.sendBroadcast(i);
            }
        }

        JSObject res = new JSObject();
        res.put("ok", true);
        call.resolve(res);
    }
}
