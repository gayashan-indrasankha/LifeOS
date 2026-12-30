package com.lifeos.app;

import android.content.Context;

/** The Google Play app only opens the online service, so there is nothing to run here. */
final class LocalRuntime {
    LocalRuntime(Context context) {}

    boolean hasData() {
        return false;
    }

    String start() {
        throw new IllegalStateException("This version of LifeOS needs its online address.");
    }

    void stop() {}
}
