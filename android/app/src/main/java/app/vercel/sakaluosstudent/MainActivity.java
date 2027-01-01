package app.vercel.sakaluosstudent;

import android.Manifest;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.View;
import android.webkit.PermissionRequest;
import android.webkit.WebView;

import androidx.activity.OnBackPressedCallback;
import androidx.annotation.NonNull;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebChromeClient;

import org.json.JSONObject;

public class MainActivity extends BridgeActivity {
    private static final String AUTH_SCHEME = "app.vercel.sakaluosstudent";
    private static final String AUTH_HOST = "auth";
    private static final int REQ_RECORD_AUDIO = 4102;
    private static final int REQ_POST_NOTIFICATIONS = 4103;
    private PermissionRequest pendingWebPermission;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(NativeFocusPlugin.class);
        registerPlugin(NativeBackupPlugin.class);
        registerPlugin(NativeSpeechPlugin.class);
        registerPlugin(NativeNotificationsPlugin.class);
        registerPlugin(NativeAppIconPlugin.class);
        registerPlugin(NativeWidgetsPlugin.class);
        super.onCreate(savedInstanceState);

        // Create notification channels and ask for Android 13+ notification permission once.
        NativeNotificationsPlugin.ensureChannels(this);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
                && ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS)
                != PackageManager.PERMISSION_GRANTED) {
            ActivityCompat.requestPermissions(
                    this,
                    new String[]{Manifest.permission.POST_NOTIFICATIONS},
                    REQ_POST_NOTIFICATIONS
            );
        }

        // Enforce proper safe-area padding on Android 15+ edge-to-edge so status bar
        // and 3-button / gesture nav bar NEVER overlap sidebar, topbar, or footer.
        View rootContent = findViewById(android.R.id.content);
        if (rootContent != null) {
            rootContent.setBackgroundColor(Color.parseColor("#060414"));
            ViewCompat.setOnApplyWindowInsetsListener(rootContent, (view, windowInsets) -> {
                Insets bars = windowInsets.getInsets(
                        WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout()
                );
                Insets ime = windowInsets.getInsets(WindowInsetsCompat.Type.ime());
                int bottom = Math.max(bars.bottom, ime.bottom);
                view.setPadding(bars.left, bars.top, bars.right, bottom);
                return WindowInsetsCompat.CONSUMED;
            });
            ViewCompat.requestApplyInsets(rootContent);
        }
        WindowInsetsControllerCompat insetsController =
                WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        if (insetsController != null) {
            insetsController.setAppearanceLightStatusBars(false);
            insetsController.setAppearanceLightNavigationBars(false);
        }

        if (getBridge() != null && getBridge().getWebView() != null) {
            WebView webView = getBridge().getWebView();
            webView.setBackgroundColor(Color.parseColor("#060414"));
            webView.getSettings().setMediaPlaybackRequiresUserGesture(false);
            webView.setWebChromeClient(new BridgeWebChromeClient(getBridge()) {
                @Override
                public Bitmap getDefaultVideoPoster() {
                    // Prevent Android WebView from ever flashing its giant grey default play-button poster
                    Bitmap bmp = Bitmap.createBitmap(1, 1, Bitmap.Config.ARGB_8888);
                    bmp.eraseColor(Color.parseColor("#060414"));
                    return bmp;
                }

                @Override
                public void onPermissionRequest(final PermissionRequest request) {
                    runOnUiThread(() -> {
                        boolean wantsAudio = false;
                        for (String res : request.getResources()) {
                            if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(res)) {
                                wantsAudio = true;
                                break;
                            }
                        }
                        if (!wantsAudio) {
                            super.onPermissionRequest(request);
                            return;
                        }
                        if (ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.RECORD_AUDIO)
                                == PackageManager.PERMISSION_GRANTED) {
                            request.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
                        } else {
                            pendingWebPermission = request;
                            ActivityCompat.requestPermissions(
                                    MainActivity.this,
                                    new String[]{Manifest.permission.RECORD_AUDIO},
                                    REQ_RECORD_AUDIO
                            );
                        }
                    });
                }
            });
        }

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (getBridge() != null && getBridge().getWebView().canGoBack()) {
                    getBridge().getWebView().goBack();
                } else {
                    finish();
                }
            }
        });
        handleAuthIntent(getIntent(), 700);
        handleNotificationIntent(getIntent(), 850);
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, @NonNull String[] permissions, @NonNull int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQ_RECORD_AUDIO && pendingWebPermission != null) {
            final PermissionRequest req = pendingWebPermission;
            pendingWebPermission = null;
            boolean granted = grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED;
            runOnUiThread(() -> {
                if (granted) {
                    req.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
                } else {
                    req.deny();
                }
            });
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleAuthIntent(intent, 250);
        handleNotificationIntent(intent, 180);
    }

    private void handleNotificationIntent(Intent intent, long delayMs) {
        if (intent == null) return;
        String openView = intent.getStringExtra(NativeNotificationsPlugin.EXTRA_OPEN_VIEW);
        String openRoom = intent.getStringExtra(NativeNotificationsPlugin.EXTRA_OPEN_ROOM);
        if (openView == null || openView.trim().isEmpty()) return;

        // Clear extras so subsequent config changes/rotations don't re-navigate.
        intent.removeExtra(NativeNotificationsPlugin.EXTRA_OPEN_VIEW);
        intent.removeExtra(NativeNotificationsPlugin.EXTRA_OPEN_ROOM);

        final String quotedView = JSONObject.quote(openView.trim());
        final String quotedRoom = JSONObject.quote(openRoom == null ? "" : openRoom.trim());
        final String detail = "{view:" + quotedView + ",roomCode:" + quotedRoom + "}";
        final String js = "window.__studentOsPendingRoute=" + detail + ";"
                + "window.dispatchEvent(new CustomEvent('studentos-open-route',{detail:" + detail + "}));";

        new Handler(Looper.getMainLooper()).postDelayed(() -> {
            if (getBridge() != null && getBridge().getWebView() != null) {
                getBridge().getWebView().evaluateJavascript(js, null);
            }
        }, delayMs);
    }

    private void handleAuthIntent(Intent intent, long delayMs) {
        if (intent == null) return;
        Uri data = intent.getData();
        if (data == null) return;
        if (!AUTH_SCHEME.equalsIgnoreCase(data.getScheme())) return;
        if (!AUTH_HOST.equalsIgnoreCase(data.getHost())) return;

        final String url = data.toString();
        final String quotedUrl = JSONObject.quote(url);
        final String js = "window.__studentOsPendingAuthUrl=" + quotedUrl + ";"
                + "window.dispatchEvent(new CustomEvent('studentos-auth-callback',{detail:{url:" + quotedUrl + "}}));";

        new Handler(Looper.getMainLooper()).postDelayed(() -> {
            if (getBridge() != null && getBridge().getWebView() != null) {
                getBridge().getWebView().evaluateJavascript(js, null);
            }
        }, delayMs);
    }
}
