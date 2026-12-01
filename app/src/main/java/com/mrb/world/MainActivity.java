package com.mrb.world;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.HapticFeedbackConstants;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/**
 * Hosts the MRB World game, which is an HTML5 canvas game bundled in assets/www.
 * The activity provides persistent saves (SharedPreferences), haptics, immersive
 * full-screen mode and hardware back-button handling to the game through a JS bridge.
 */
public class MainActivity extends Activity {

    private static final String PREFS = "mrb_world";
    private static final String KEY_SAVE = "save";

    private WebView webView;
    private SharedPreferences prefs;

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        prefs = getSharedPreferences(PREFS, Context.MODE_PRIVATE);

        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            WindowManager.LayoutParams lp = getWindow().getAttributes();
            lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(lp);
        }

        webView = new WebView(this);
        webView.setBackgroundColor(Color.rgb(126, 200, 240));
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        webView.setVerticalScrollBarEnabled(false);
        webView.setHorizontalScrollBarEnabled(false);
        webView.setHapticFeedbackEnabled(true);

        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setTextZoom(100);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);

        webView.addJavascriptInterface(new GameBridge(), "AndroidBridge");
        webView.setWebChromeClient(new WebChromeClient());
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView view, String url) {
                pushSafeArea();
            }
        });
        webView.setOnApplyWindowInsetsListener((v, insets) -> {
            pushSafeArea();
            return v.onApplyWindowInsets(insets);
        });

        setContentView(webView);
        hideSystemUi();
        webView.loadUrl("file:///android_asset/www/index.html");
    }

    /** Sends display-cutout insets to the page as CSS variables so the HUD avoids notches. */
    private void pushSafeArea() {
        if (webView == null) return;
        int top = 0, left = 0, right = 0, bottom = 0;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            WindowInsets wi = webView.getRootWindowInsets();
            if (wi != null && wi.getDisplayCutout() != null) {
                top = wi.getDisplayCutout().getSafeInsetTop();
                left = wi.getDisplayCutout().getSafeInsetLeft();
                right = wi.getDisplayCutout().getSafeInsetRight();
                bottom = wi.getDisplayCutout().getSafeInsetBottom();
            }
        }
        float d = getResources().getDisplayMetrics().density;
        String js = String.format(java.util.Locale.US,
                "(function(){var r=document.documentElement.style;" +
                "r.setProperty('--sat','%.1fpx');r.setProperty('--sal','%.1fpx');" +
                "r.setProperty('--sar','%.1fpx');r.setProperty('--sab','%.1fpx');})()",
                top / d, left / d, right / d, bottom / d);
        webView.evaluateJavascript(js, null);
    }

    @SuppressWarnings("deprecation")
    private void hideSystemUi() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) {
                c.hide(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(
                    View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_FULLSCREEN);
        }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemUi();
    }

    @Override
    protected void onPause() {
        if (webView != null) {
            webView.evaluateJavascript("window.MRB && MRB.onPause && MRB.onPause()", null);
            webView.onPause();
        }
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null) {
            webView.onResume();
            webView.evaluateJavascript("window.MRB && MRB.onResume && MRB.onResume()", null);
        }
        hideSystemUi();
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }

    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        if (webView == null) {
            super.onBackPressed();
            return;
        }
        // The game closes its open panel / mode and returns true; otherwise ask to quit.
        webView.evaluateJavascript("(window.MRB && MRB.onBack) ? MRB.onBack() : false", value -> {
            if (!"true".equals(value)) confirmExit();
        });
    }

    private void confirmExit() {
        new AlertDialog.Builder(this)
                .setTitle("Leave MRB World?")
                .setMessage("Your town is saved automatically.")
                .setPositiveButton("Exit", (d, w) -> {
                    webView.evaluateJavascript("window.MRB && MRB.onPause && MRB.onPause()", null);
                    finish();
                })
                .setNegativeButton("Keep playing", null)
                .show();
    }

    /** Methods exposed to the game's JavaScript as window.AndroidBridge. */
    public class GameBridge {
        @JavascriptInterface
        public void save(String data) {
            prefs.edit().putString(KEY_SAVE, data).apply();
        }

        @JavascriptInterface
        public String load() {
            return prefs.getString(KEY_SAVE, "");
        }

        @JavascriptInterface
        public void clear() {
            prefs.edit().remove(KEY_SAVE).apply();
        }

        @JavascriptInterface
        public void haptic() {
            runOnUiThread(() -> {
                if (webView != null) webView.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP);
            });
        }
    }
}
