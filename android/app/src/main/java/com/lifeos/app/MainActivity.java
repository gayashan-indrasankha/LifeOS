package com.lifeos.app;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceError;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.TextView;
import android.widget.Toast;
import android.window.OnBackInvokedDispatcher;

import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

public class MainActivity extends Activity {
    private static final int OPEN_BACKUP = 1;
    private static final int SAVE_BACKUP = 2;

    private WebView webView;
    private FrameLayout frame;
    private TextView status;
    private LocalRuntime localRuntime;
    private String origin;
    private String downloadUrl;
    private ValueCallback<Uri[]> uploadCallback;
    private boolean mainFrameFailed;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        localRuntime = new LocalRuntime(this);
        frame = new FrameLayout(this);
        boolean dark = (getResources().getConfiguration().uiMode
            & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.VANILLA_ICE_CREAM) {
            // Android 15+ places target-SDK-35 content behind the system bars.
            // Keep the WebView and startup screen inside the visible safe area, above the keyboard.
            frame.setBackgroundColor(dark ? 0xFF13181F : 0xFFFFFFFF);
            frame.setOnApplyWindowInsetsListener((view, insets) -> {
                Insets safeArea = insets.getInsets(WindowInsets.Type.systemBars()
                    | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                view.setPadding(safeArea.left, safeArea.top, safeArea.right, safeArea.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        webView = new WebView(this);
        webView.getSettings().setJavaScriptEnabled(true);
        webView.getSettings().setDomStorageEnabled(true);
        webView.getSettings().setUserAgentString(
            webView.getSettings().getUserAgentString() + " LifeOSAndroid/1");
        webView.getSettings().setAllowFileAccess(false);
        webView.getSettings().setAllowContentAccess(true);
        webView.addJavascriptInterface(new Object() {
            @JavascriptInterface
            public void setDarkMode(boolean dark) {
                runOnUiThread(() -> updateSystemBars(dark));
            }

        }, "LifeOSAndroidSystemBars");
        CookieManager.getInstance().setAcceptCookie(true);
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageStarted(WebView view, String url, android.graphics.Bitmap favicon) {
                mainFrameFailed = false;
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                String url = request.getUrl().toString();
                if (origin != null && (url.equals(origin) || url.startsWith(origin + "/"))) {
                    return false;
                }
                openOutside(request.getUrl());
                return true;
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                if (mainFrameFailed || origin == null ||
                    !(url.equals(origin) || url.startsWith(origin + "/"))) return;
                status.setVisibility(View.GONE);
                view.evaluateJavascript("(() => {"
                    + "const sync = () => LifeOSAndroidSystemBars.setDarkMode("
                    + "document.documentElement.classList.contains('dark'));"
                    + "sync();"
                    + "new MutationObserver(sync).observe(document.documentElement,"
                    + "{attributes:true,attributeFilter:['class']});"
                    + "})()", null);
                if (url.startsWith("https://")) prefetchCloudPages(view);
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request,
                                        WebResourceError error) {
                if (!request.isForMainFrame()) return;
                mainFrameFailed = true;
                status.setText("LifeOS could not connect. Check your internet connection.\n\nTap to retry.");
                status.setVisibility(View.VISIBLE);
            }
        });
        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                                             FileChooserParams params) {
                if (uploadCallback != null) uploadCallback.onReceiveValue(null);
                uploadCallback = callback;
                Intent pick = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                pick.addCategory(Intent.CATEGORY_OPENABLE);
                pick.setType("application/json");
                startActivityForResult(pick, OPEN_BACKUP);
                return true;
            }
        });
        webView.setDownloadListener((url, agent, disposition, mimeType, length) -> {
            if (origin == null || !url.startsWith(origin + "/")) return;
            downloadUrl = url;
            String fileName = "lifeos-backup.json";
            String candidate = android.webkit.URLUtil.guessFileName(url, disposition, mimeType);
            if (candidate.endsWith(".json")) fileName = candidate;
            Intent save = new Intent(Intent.ACTION_CREATE_DOCUMENT);
            save.addCategory(Intent.CATEGORY_OPENABLE);
            save.setType("application/json");
            save.putExtra(Intent.EXTRA_TITLE, fileName);
            startActivityForResult(save, SAVE_BACKUP);
        });
        frame.addView(webView, new FrameLayout.LayoutParams(-1, -1));
        status = new TextView(this);
        status.setText("Starting LifeOS…");
        status.setTextSize(18);
        status.setGravity(Gravity.CENTER);
        status.setBackgroundColor(0xFFF5F7FF);
        status.setTextColor(0xFF102047);
        frame.addView(status, new FrameLayout.LayoutParams(-1, -1));
        setContentView(frame);
        frame.post(() -> updateSystemBars(dark));
        status.setOnClickListener(view -> {
            if (!BuildConfig.LIFEOS_CLOUD_URL.isEmpty()
                && BuildConfig.LIFEOS_CLOUD_URL.equals(origin)) {
                status.setText("Connecting to LifeOS…");
                webView.loadUrl(origin);
            }
        });
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            // Apps for Android 16 no longer get onBackPressed.
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::goBack);
        }
        chooseAppMode();
    }

    private void goBack() {
        if (webView.canGoBack()) webView.goBack();
        else finish();
    }

    /** Opens a web page or an email address outside LifeOS. */
    private void openOutside(Uri link) {
        String action;
        if ("https".equals(link.getScheme())) action = Intent.ACTION_VIEW;
        else if ("mailto".equals(link.getScheme())) action = Intent.ACTION_SENDTO;
        else return;
        try {
            startActivity(new Intent(action, link));
        } catch (ActivityNotFoundException error) {
            Toast.makeText(this, "No app on this phone can open that link.", Toast.LENGTH_LONG).show();
        }
    }

    private void chooseAppMode() {
        if (BuildConfig.LIFEOS_CLOUD_URL.isEmpty()) {
            startLocalApp();
            return;
        }
        if (!localRuntime.hasData()) {
            openCloudApp();
            return;
        }
        new AlertDialog.Builder(this)
            .setTitle("Move LifeOS data online")
            .setMessage("This phone has LifeOS data stored locally. Open the local app to export a JSON backup, then sign in online and restore it there. Your local data will stay on this phone.")
            .setPositiveButton("Open local data", (dialog, which) -> startLocalApp())
            .setNeutralButton("Open online LifeOS", (dialog, which) -> openCloudApp())
            .setNegativeButton("Cancel", (dialog, which) -> finish())
            .show();
    }

    private void startLocalApp() {
        new Thread(() -> {
            try {
                String started = localRuntime.start();
                runOnUiThread(() -> {
                    origin = started;
                    status.setVisibility(View.GONE);
                    webView.loadUrl(origin);
                });
            } catch (Exception error) {
                runOnUiThread(() -> status.setText("LifeOS could not start.\n\n" + error.getMessage()));
            }
        }, "lifeos-startup").start();
    }

    private void openCloudApp() {
        origin = BuildConfig.LIFEOS_CLOUD_URL;
        status.setText("Connecting to LifeOS…");
        webView.loadUrl(origin);
    }

    private void updateSystemBars(boolean dark) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.VANILLA_ICE_CREAM) return;
        frame.setBackgroundColor(dark ? 0xFF13181F : 0xFFFFFFFF);
        WindowInsetsController controller = frame.getWindowInsetsController();
        if (controller != null) {
            int mask = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
            controller.setSystemBarsAppearance(dark ? 0 : mask, mask);
        }
    }

    private void prefetchCloudPages(WebView view) {
        view.evaluateJavascript("(() => {"
            + "if (window.__lifeosAndroidPrefetch) return;"
            + "window.__lifeosAndroidPrefetch = true;"
            + "const style = document.createElement('style');"
            + "style.textContent = '.lifeos-android header.sticky{background:var(--card);"
            + "-webkit-backdrop-filter:none;backdrop-filter:none}';"
            + "document.head.appendChild(style);"
            + "const warm = () => {"
            + "if (document.hidden || !navigator.onLine) return;"
            + "const nav = document.querySelector('nav[aria-label=\"Mobile navigation\"]');"
            + "if (!nav) return;"
            + "for (const path of ['/today','/goals']) {"
            + "const link = nav.querySelector('a[href=\"' + path + '\"]');"
            + "if (link && location.pathname !== path)"
            + "link.dispatchEvent(new MouseEvent('mouseover',{bubbles:true}));"
            + "}"
            + "};"
            + "setTimeout(() => {"
            + "if ('requestIdleCallback' in window)"
            + "requestIdleCallback(warm,{timeout:2000});"
            + "else warm();"
            + "},1000);"
            + "})()", null);
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == OPEN_BACKUP) {
            if (uploadCallback != null) {
                uploadCallback.onReceiveValue(resultCode == RESULT_OK && data != null
                    ? new Uri[]{data.getData()} : null);
                uploadCallback = null;
            }
        } else if (requestCode == SAVE_BACKUP && resultCode == RESULT_OK && data != null) {
            Uri destination = data.getData();
            String url = downloadUrl;
            new Thread(() -> saveBackup(url, destination), "lifeos-backup-download").start();
        }
    }

    private void saveBackup(String url, Uri destination) {
        HttpURLConnection connection = null;
        try {
            connection = (HttpURLConnection) new URL(url).openConnection();
            String cookies = CookieManager.getInstance().getCookie(origin);
            if (cookies != null) connection.setRequestProperty("Cookie", cookies);
            if (connection.getResponseCode() != 200) throw new IOException("Backup download failed.");
            try (InputStream input = connection.getInputStream();
                 java.io.OutputStream output = getContentResolver().openOutputStream(destination)) {
                if (output == null) throw new IOException("Cannot write the chosen file.");
                byte[] buffer = new byte[8192];
                int count;
                while ((count = input.read(buffer)) != -1) output.write(buffer, 0, count);
            }
            runOnUiThread(() -> Toast.makeText(this, "LifeOS backup saved", Toast.LENGTH_LONG).show());
        } catch (IOException error) {
            runOnUiThread(() -> Toast.makeText(this,
                "Backup export failed: " + error.getMessage(), Toast.LENGTH_LONG).show());
        } finally {
            if (connection != null) connection.disconnect();
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null && origin != null) {
            webView.post(() -> webView.evaluateJavascript(
                "window.dispatchEvent(new Event('lifeos:android-resume'))", null));
        }
    }

    @Override
    public void onBackPressed() {
        // Android 15 and older. Newer versions use the callback set in onCreate.
        goBack();
    }

    @Override
    protected void onDestroy() {
        localRuntime.stop();
        webView.destroy();
        super.onDestroy();
    }
}
