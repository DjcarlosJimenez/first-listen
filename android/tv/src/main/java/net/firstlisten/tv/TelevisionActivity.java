package net.firstlisten.tv;

import android.app.Activity;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.window.OnBackInvokedDispatcher;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

import org.json.JSONObject;

public final class TelevisionActivity extends Activity {
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable updateScreen = new Runnable() {
        @Override public void run() {
            if (!resumed || !pageReady) return;
            browser.evaluateJavascript(
                "document.documentElement.dataset.tvVideoPlaying === 'true'",
                value -> {
                    if (resumed && "true".equals(value)) {
                        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                    } else {
                        getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                    }
                }
            );
            handler.postDelayed(this, 1000);
        }
    };
    private FrameLayout root;
    private WebView browser;
    private View errorPanel;
    private View customVideo;
    private WebChromeClient.CustomViewCallback videoCallback;
    private String startUrl;
    private boolean pageReady;
    private boolean remotePage;
    private boolean pageFailed;
    private boolean resumed;

    @Override public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::handleBack
            );
        }
        startUrl = BuildConfig.TV_URL;
        if (BuildConfig.DEBUG && "usb".equals(getIntent().getStringExtra("preview"))) {
            startUrl = "http://127.0.0.1:3027/DJCarlosJimenez/tv?tvApp=1";
        }
        getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN |
            View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE |
            View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
        );
        root = new FrameLayout(this);
        root.setBackgroundColor(Color.BLACK);
        setContentView(root);

        browser = new WebView(this);
        browser.setBackgroundColor(Color.BLACK);
        WebSettings settings = browser.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setSupportMultipleWindows(false);
        // The in-app buttons start playback from the television remote.
        settings.setMediaPlaybackRequiresUserGesture(false);
        browser.setWebViewClient(new WebViewClient() {
            @Override public void onPageStarted(WebView view, String url, Bitmap favicon) {
                pageReady = false;
                remotePage = false;
                getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            }

            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return request.isForMainFrame() && !isAppPage(request.getUrl());
            }

            @Override public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request.isForMainFrame()) showUnavailable();
            }

            @Override public void onReceivedHttpError(WebView view, WebResourceRequest request, android.webkit.WebResourceResponse response) {
                if (request.isForMainFrame()) showUnavailable();
            }

            @Override public void onPageFinished(WebView view, String url) {
                if (pageFailed || !isAppPage(Uri.parse(url))) return;
                pageReady = true;
                remotePage = Uri.parse(startUrl).getPath().equalsIgnoreCase(Uri.parse(url).getPath());
                browser.requestFocus();
                startScreenCheck();
            }
        });
        browser.setWebChromeClient(new WebChromeClient() {
            @Override public void onShowCustomView(View view, CustomViewCallback callback) {
                if (customVideo != null) {
                    callback.onCustomViewHidden();
                    return;
                }
                customVideo = view;
                videoCallback = callback;
                root.addView(view, new FrameLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT
                ));
                view.requestFocus();
            }

            @Override public void onHideCustomView() {
                hideCustomVideo();
            }
        });
        root.addView(browser, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT
        ));
        browser.loadUrl(startUrl);
    }

    private boolean isAppPage(Uri url) {
        Uri entry = Uri.parse(startUrl);
        String path = url.getPath();
        return entry.getScheme().equals(url.getScheme()) &&
            entry.getHost().equalsIgnoreCase(url.getHost()) && entry.getPort() == url.getPort() &&
            (entry.getPath().equalsIgnoreCase(path) || "/privacy".equals(path) || "/terms".equals(path));
    }

    private void showUnavailable() {
        pageFailed = true;
        pageReady = false;
        if (errorPanel != null) return;
        browser.setVisibility(View.INVISIBLE);
        LinearLayout notice = new LinearLayout(this);
        notice.setOrientation(LinearLayout.VERTICAL);
        notice.setGravity(Gravity.CENTER);
        notice.setPadding(32, 32, 32, 32);
        TextView message = new TextView(this);
        message.setText("No se pudo abrir First Listen. Verifica tu conexión.");
        message.setTextSize(24);
        message.setTextColor(Color.WHITE);
        notice.addView(message);
        Button retry = new Button(this);
        retry.setText("Volver a intentar");
        retry.setOnClickListener(view -> {
            root.removeView(errorPanel);
            errorPanel = null;
            pageFailed = false;
            browser.setVisibility(View.VISIBLE);
            browser.loadUrl(startUrl);
        });
        notice.addView(retry);
        errorPanel = notice;
        root.addView(notice, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT
        ));
        retry.requestFocus();
    }

    private void hideCustomVideo() {
        if (customVideo == null) return;
        root.removeView(customVideo);
        customVideo = null;
        WebChromeClient.CustomViewCallback callback = videoCallback;
        videoCallback = null;
        if (callback != null) callback.onCustomViewHidden();
        browser.requestFocus();
    }

    private void sendRemoteKey(String key) {
        browser.evaluateJavascript(
            "window.firstListenTvRemote?.(" + JSONObject.quote(key) + ")", null
        );
    }

    @Override public boolean dispatchKeyEvent(KeyEvent event) {
        if (!pageReady || !remotePage) return super.dispatchKeyEvent(event);
        String key;
        switch (event.getKeyCode()) {
            case KeyEvent.KEYCODE_DPAD_UP: key = "ArrowUp"; break;
            case KeyEvent.KEYCODE_DPAD_DOWN: key = "ArrowDown"; break;
            case KeyEvent.KEYCODE_DPAD_LEFT: key = "ArrowLeft"; break;
            case KeyEvent.KEYCODE_DPAD_RIGHT: key = "ArrowRight"; break;
            case KeyEvent.KEYCODE_DPAD_CENTER:
            case KeyEvent.KEYCODE_ENTER: key = "Enter"; break;
            case KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE: key = "MediaPlayPause"; break;
            case KeyEvent.KEYCODE_MEDIA_PLAY: key = "MediaPlay"; break;
            case KeyEvent.KEYCODE_MEDIA_PAUSE: key = "MediaPause"; break;
            case KeyEvent.KEYCODE_MEDIA_FAST_FORWARD: key = "MediaFastForward"; break;
            case KeyEvent.KEYCODE_MEDIA_REWIND: key = "MediaRewind"; break;
            default: return super.dispatchKeyEvent(event);
        }
        if (event.getAction() == KeyEvent.ACTION_DOWN) sendRemoteKey(key);
        return true;
    }

    @Override public void onBackPressed() {
        handleBack();
    }

    private void handleBack() {
        if (customVideo != null) {
            hideCustomVideo();
        } else if (pageReady) {
            browser.evaluateJavascript("window.firstListenTvRemote?.('Back') === true", value -> {
                if ("true".equals(value)) return;
                if (browser.canGoBack()) browser.goBack();
                else finish();
            });
        } else {
            finish();
        }
    }

    private void startScreenCheck() {
        handler.removeCallbacks(updateScreen);
        if (resumed && pageReady) handler.post(updateScreen);
    }

    @Override protected void onResume() {
        super.onResume();
        resumed = true;
        browser.onResume();
        startScreenCheck();
    }

    @Override protected void onPause() {
        resumed = false;
        handler.removeCallbacks(updateScreen);
        getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (pageReady) sendRemoteKey("MediaPause");
        browser.onPause();
        super.onPause();
    }

    @Override protected void onDestroy() {
        handler.removeCallbacks(updateScreen);
        hideCustomVideo();
        root.removeView(browser);
        browser.destroy();
        super.onDestroy();
    }
}
