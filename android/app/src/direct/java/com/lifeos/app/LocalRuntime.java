package com.lifeos.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.ServerSocket;
import java.net.URL;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

/** The LifeOS server and database that run on this phone. The Google Play app has none. */
final class LocalRuntime {
    private static final long MAX_LOG_BYTES = 1024 * 1024;

    private final Context context;
    private volatile Process server;

    LocalRuntime(Context context) {
        this.context = context;
    }

    boolean hasData() {
        return new File(dataDirectory(), "database").exists();
    }

    void stop() {
        if (server != null) server.destroy();
    }

    /** Starts the server and returns its address once it answers. */
    String start() throws IOException, InterruptedException {
        File runtime = extractRuntime();
        File node = new File(context.getApplicationInfo().nativeLibraryDir, "libnode.so");
        if (!node.exists()) throw new IOException("Android Node runtime is missing.");
        File dataDir = dataDirectory();
        if (!dataDir.exists() && !dataDir.mkdirs()) throw new IOException("Cannot create data folder.");
        int port;
        try (ServerSocket socket = new ServerSocket(0)) {
            port = socket.getLocalPort();
        }
        String origin = "http://127.0.0.1:" + port;
        ProcessBuilder builder = new ProcessBuilder(
            node.getAbsolutePath(), new File(runtime, "android/launcher.cjs").getAbsolutePath());
        builder.directory(runtime);
        builder.redirectErrorStream(true);
        builder.environment().put("PORT", Integer.toString(port));
        builder.environment().put("LIFEOS_ANDROID_DATA_DIR", dataDir.getAbsolutePath());
        builder.environment().put("HOME", context.getFilesDir().getAbsolutePath());
        builder.environment().put("TMPDIR", context.getCacheDir().getAbsolutePath());
        server = builder.start();
        captureServerLog(server, new File(dataDir, "server.log"));
        for (int attempt = 0; attempt < 240; attempt++) {
            if (!server.isAlive()) throw new IOException("LifeOS stopped during startup. Check server.log.");
            HttpURLConnection connection = null;
            try {
                connection = (HttpURLConnection) new URL(origin + "/api/health").openConnection();
                connection.setConnectTimeout(1000);
                connection.setReadTimeout(1000);
                if (connection.getResponseCode() == 200) return origin;
            } catch (IOException ignored) {
                // The local server is still starting.
            } finally {
                if (connection != null) connection.disconnect();
            }
            Thread.sleep(500);
        }
        throw new IOException("LifeOS did not become ready. Check server.log.");
    }

    private File dataDirectory() {
        return new File(context.getFilesDir(), "data");
    }

    private SharedPreferences preferences() {
        // The name MainActivity's own preferences had, so an update keeps the value.
        return context.getSharedPreferences("MainActivity", Context.MODE_PRIVATE);
    }

    private File extractRuntime() throws IOException {
        File target = new File(context.getFilesDir(), "runtime-" + BuildConfig.VERSION_NAME);
        File marker = new File(target, "android/launcher.cjs");
        long packageUpdateTime;
        try {
            packageUpdateTime = context.getPackageManager()
                .getPackageInfo(context.getPackageName(), 0).lastUpdateTime;
        } catch (PackageManager.NameNotFoundException error) {
            throw new IOException("Cannot identify the installed LifeOS package.", error);
        }
        if (marker.exists() && preferences()
            .getLong("runtime-package-update-time", 0) == packageUpdateTime) return target;
        File temporary = new File(context.getFilesDir(), "runtime-extract");
        deleteTree(temporary);
        if (!temporary.mkdirs()) throw new IOException("Cannot create runtime folder.");
        String allowed = temporary.getCanonicalPath() + File.separator;
        try (ZipInputStream zip = new ZipInputStream(context.getAssets().open("lifeos-runtime.zip"))) {
            ZipEntry entry;
            byte[] buffer = new byte[64 * 1024];
            while ((entry = zip.getNextEntry()) != null) {
                File output = new File(temporary, entry.getName());
                if (!output.getCanonicalPath().startsWith(allowed)) {
                    throw new IOException("Invalid runtime archive path.");
                }
                if (entry.isDirectory()) {
                    if (!output.isDirectory() && !output.mkdirs()) throw new IOException("Cannot create folder.");
                } else {
                    File parent = output.getParentFile();
                    if (!parent.isDirectory() && !parent.mkdirs()) throw new IOException("Cannot create folder.");
                    try (FileOutputStream file = new FileOutputStream(output)) {
                        int count;
                        while ((count = zip.read(buffer)) != -1) file.write(buffer, 0, count);
                    }
                }
                zip.closeEntry();
            }
        }
        if (!new File(temporary, "android/launcher.cjs").exists()) {
            throw new IOException("The bundled LifeOS app is incomplete.");
        }
        deleteTree(target);
        if (!temporary.renameTo(target)) throw new IOException("Cannot install runtime files.");
        if (!preferences().edit()
            .putLong("runtime-package-update-time", packageUpdateTime).commit()) {
            throw new IOException("Cannot record the installed LifeOS version.");
        }
        return target;
    }

    private void captureServerLog(Process process, File log) {
        new Thread(() -> {
            try (InputStream input = process.getInputStream();
                 FileOutputStream output = new FileOutputStream(log, true)) {
                byte[] buffer = new byte[8192];
                int count;
                while ((count = input.read(buffer)) != -1) {
                    // Start over when full, so the log cannot fill the phone.
                    if (output.getChannel().size() + count > MAX_LOG_BYTES)
                        output.getChannel().truncate(0);
                    output.write(buffer, 0, count);
                }
            } catch (IOException ignored) {
                // The startup screen reports failure if the server exits.
            }
        }, "lifeos-server-log").start();
    }

    private void deleteTree(File file) throws IOException {
        if (!file.exists()) return;
        if (file.isDirectory()) {
            File[] children = file.listFiles();
            if (children != null) for (File child : children) deleteTree(child);
        }
        if (!file.delete()) throw new IOException("Cannot clean old runtime files.");
    }
}
