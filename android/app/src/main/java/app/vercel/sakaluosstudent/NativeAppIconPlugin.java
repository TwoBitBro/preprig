package app.vercel.sakaluosstudent;

import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "NativeAppIcon")
public class NativeAppIconPlugin extends Plugin {
    private static final String PREFS = "studentos_app_icon";
    private static final String KEY_ICON = "active_icon";

    // Must match <activity-alias android:name=".IconAlias_<id>"> entries in AndroidManifest.xml
    private static final String[] ICON_IDS = new String[] {
        "default_light",
        "default_dark",
        "neutral_slate",
        "sunset",
        "warm_studio",
        "minecraft",
        "minecraft_nether",
        "minecraft_end",
        "bts_army",
        "naruto",
        "one_piece",
        "cyberpunk",
        "bleach",
        "aot",
        "tanjiro",
        "spiderverse",
        "gotham_noir"
    };

    private static String aliasName(Context ctx, String iconId) {
        return ctx.getPackageName() + ".IconAlias_" + iconId;
    }

    private boolean isValidIcon(String iconId) {
        for (String id : ICON_IDS) {
            if (id.equals(iconId)) return true;
        }
        return false;
    }

    @PluginMethod
    public void getAppIcon(PluginCall call) {
        SharedPreferences prefs = getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        String active = prefs.getString(KEY_ICON, "default_dark");
        JSObject res = new JSObject();
        res.put("iconId", active);
        call.resolve(res);
    }

    @PluginMethod
    public void setAppIcon(PluginCall call) {
        String requested = call.getString("iconId", "default_dark");
        if (requested == null || !isValidIcon(requested)) {
            call.reject("Invalid icon id: " + requested);
            return;
        }

        Context ctx = getContext();
        PackageManager pm = ctx.getPackageManager();

        for (String id : ICON_IDS) {
            ComponentName cn = new ComponentName(ctx.getPackageName(), aliasName(ctx, id));
            int newState = id.equals(requested)
                ? PackageManager.COMPONENT_ENABLED_STATE_ENABLED
                : PackageManager.COMPONENT_ENABLED_STATE_DISABLED;
            pm.setComponentEnabledSetting(cn, newState, PackageManager.DONT_KILL_APP);
        }

        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_ICON, requested)
            .apply();

        JSObject res = new JSObject();
        res.put("iconId", requested);
        res.put("updated", true);
        call.resolve(res);
    }
}
