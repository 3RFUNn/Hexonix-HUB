package com.combfall.game;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.os.Build;
import android.os.Bundle;
import android.view.DisplayCutout;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.WebView;
import android.widget.FrameLayout;
import android.window.OnBackInvokedDispatcher;

import androidx.annotation.RequiresApi;

/** The whole app: one full-screen WebView showing the game. */
public final class MainActivity extends Activity {

    private static final String ASK_PAGE_TO_GO_BACK =
            "(function(){return !!(window.combfallBack && window.combfallBack());})()";

    private FrameLayout root;
    private WebView page;
    private boolean resumed;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Window window = getWindow();
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        drawBehindSystemBars(window);

        root = new FrameLayout(this);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P && !GamePage.seesCutouts(this)) {
            root.setOnApplyWindowInsetsListener(MainActivity::keepClearOfCutout);
        }
        setContentView(root);
        showPage();
        hideSystemBars();

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::goBack);
        }
    }

    /** Only reached below Android 13; newer versions use the callback above. */
    @Override
    @SuppressWarnings("deprecation")
    @SuppressLint("GestureBackNavigation")
    public void onBackPressed() {
        goBack();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        // Dialogs, the shade and app switching bring the bars back.
        if (hasFocus) {
            hideSystemBars();
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        resumed = true;
        page.onResume();
    }

    @Override
    protected void onPause() {
        resumed = false;
        page.onPause();
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        destroyPage();
        super.onDestroy();
    }

    private void showPage() {
        page = GamePage.create(this, this::replaceDeadPage);
        root.addView(page, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        if (!resumed) {
            page.onPause();
        }
        page.requestFocus(View.FOCUS_DOWN);
    }

    private void destroyPage() {
        root.removeView(page);
        page.destroy();
    }

    /** A WebView whose renderer has died cannot be reused, so the game starts over in a new one. */
    private void replaceDeadPage() {
        destroyPage();
        showPage();
    }

    private void goBack() {
        page.evaluateJavascript(ASK_PAGE_TO_GO_BACK, handled -> {
            if (!"true".equals(handled)) {
                moveTaskToBack(true);
            }
        });
    }

    /** Stands in for env(safe-area-inset-*): the page stays out of the cutout, on the same colour. */
    @RequiresApi(Build.VERSION_CODES.P)
    private static WindowInsets keepClearOfCutout(View view, WindowInsets insets) {
        DisplayCutout cutout = insets.getDisplayCutout();
        if (cutout == null) {
            view.setPadding(0, 0, 0, 0);
        } else {
            view.setPadding(cutout.getSafeInsetLeft(), cutout.getSafeInsetTop(),
                    cutout.getSafeInsetRight(), cutout.getSafeInsetBottom());
        }
        return insets;
    }

    @SuppressWarnings("deprecation")
    private static void drawBehindSystemBars(Window window) {
        WindowManager.LayoutParams attributes = window.getAttributes();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            attributes.layoutInDisplayCutoutMode =
                    WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS;
            window.setDecorFitsSystemWindows(false);
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            attributes.layoutInDisplayCutoutMode =
                    WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        }
        window.setAttributes(attributes);
    }

    @SuppressWarnings("deprecation")
    private void hideSystemBars() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            WindowInsetsController bars = getWindow().getInsetsController();
            if (bars != null) {
                bars.setSystemBarsBehavior(
                        WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                bars.hide(WindowInsets.Type.systemBars());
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
}
