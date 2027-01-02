package com.combfall.game;

import android.annotation.SuppressLint;
import android.content.Context;
import android.content.pm.PackageInfo;
import android.view.View;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import androidx.webkit.WebViewAssetLoader;
import androidx.webkit.WebViewCompat;

/** Builds the WebView that holds the game and keeps it on the game's own page. */
final class GamePage {

    /** A made-up https address that the asset loader answers from the APK, so storage has a stable origin. */
    private static final String URL = "https://appassets.androidplatform.net/assets/index.html";

    /** First WebView that hands the display cutout of a full-screen page to env(safe-area-inset-*). */
    private static final int FIRST_VERSION_WITH_CUTOUT_INSETS = 136;

    private GamePage() {
    }

    static boolean seesCutouts(Context context) {
        PackageInfo webView = WebViewCompat.getCurrentWebViewPackage(context);
        if (webView == null || webView.versionName == null) {
            return false;
        }
        String major = webView.versionName.split("\\.", 2)[0];
        return major.matches("[0-9]{1,6}")
                && Integer.parseInt(major) >= FIRST_VERSION_WITH_CUTOUT_INSETS;
    }

    @SuppressLint("SetJavaScriptEnabled")
    static WebView create(Context context, Runnable onRendererGone) {
        WebView view = new WebView(context);
        view.setBackgroundColor(context.getColor(R.color.sky_edge));
        view.setOverScrollMode(View.OVER_SCROLL_NEVER);
        view.setVerticalScrollBarEnabled(false);
        view.setHorizontalScrollBarEnabled(false);
        // Consuming the long press keeps the selection handles and menu away.
        view.setOnLongClickListener(pressed -> true);
        view.setHapticFeedbackEnabled(false);

        WebSettings settings = view.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setGeolocationEnabled(false);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setMediaPlaybackRequiresUserGesture(false);
        // The game lays out its own text; the system font size would break that layout.
        settings.setTextZoom(100);

        view.setWebViewClient(client(context, onRendererGone));
        view.loadUrl(URL);
        return view;
    }

    private static WebViewClient client(Context context, Runnable onRendererGone) {
        WebViewAssetLoader assets = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(context))
                .build();
        return new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return assets.shouldInterceptRequest(request.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !URL.equals(request.getUrl().toString());
            }

            @Override
            public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                onRendererGone.run();
                return true;
            }
        };
    }
}
