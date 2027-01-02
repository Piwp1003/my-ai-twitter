package com.guyu.guard;

import android.app.Activity;
import android.os.Build;
import android.window.BackEvent;
import android.window.OnBackAnimationCallback;
import android.window.OnBackInvokedCallback;
import android.window.OnBackInvokedDispatcher;
import java.lang.ref.WeakReference;

/** Native.js entry point. Only primitives cross the bridge on each frame. */
public final class BackGesture {
    private static WeakReference<android.view.Window> cutoutWindow;
    private static int priorCutout;

    // Fullscreen alone leaves a black strip on phones that exclude display cutouts.
    public static void phoneScreen(Activity activity, boolean enabled) {
        if (activity == null || Build.VERSION.SDK_INT < 28) return;
        activity.runOnUiThread(() -> {
            if (activity.isFinishing() || activity.isDestroyed()) return;
            android.view.Window window = activity.getWindow();
            android.view.WindowManager.LayoutParams lp = window.getAttributes();
            boolean tracked = cutoutWindow != null && cutoutWindow.get() == window;
            if (enabled) {
                if (!tracked) {
                    priorCutout = lp.layoutInDisplayCutoutMode;
                    cutoutWindow = new WeakReference<>(window);
                }
                if (lp.layoutInDisplayCutoutMode == android.view.WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES) return;
                lp.layoutInDisplayCutoutMode = android.view.WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            } else {
                if (!tracked) return;
                lp.layoutInDisplayCutoutMode = priorCutout;
                cutoutWindow = null;
            }
            window.setAttributes(lp);
        });
    }

    public interface Listener {
        void onGesture(String phase, int edge, float progress);
    }

    public static void attach(Activity activity, String id, Listener listener) {
        if (Build.VERSION.SDK_INT < 33 || activity == null || listener == null) return;
        activity.runOnUiThread(() -> Api33.attach(activity, id, listener));
    }

    public static void detach(Activity activity, String id) {
        if (Build.VERSION.SDK_INT < 33 || activity == null) return;
        activity.runOnUiThread(() -> Api33.detach(id));
    }

    // Isolate platform types to keep older devices able to load the entry point.
    private static final class Api33 {
        private static WeakReference<OnBackInvokedDispatcher> owner;
        private static WeakReference<OnBackInvokedCallback> handler;
        private static String current;

        static void detach(String id) {
            if (current == null || !current.equals(id)) return;
            current = null;
            OnBackInvokedDispatcher dispatcher = owner.get();
            OnBackInvokedCallback callback = handler.get();
            if (dispatcher != null && callback != null) {
                dispatcher.unregisterOnBackInvokedCallback(callback);
            }
        }

        static void attach(Activity a, String id, Listener listener) {
            if (a.isFinishing() || a.isDestroyed()) return;
            detach(current);
            OnBackInvokedDispatcher dispatcher = a.getOnBackInvokedDispatcher();
            OnBackInvokedCallback callback = Build.VERSION.SDK_INT >= 34
                    ? new Animated(listener) : () -> listener.onGesture("invoke", 0, 1f);
            // Default priority leaves the keyboard's own back handling first.
            dispatcher.registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, callback);
            owner = new WeakReference<>(dispatcher);
            handler = new WeakReference<>(callback);
            current = id;
        }
    }

    private static final class Animated implements OnBackAnimationCallback {
        private final Listener listener;
        Animated(Listener listener) { this.listener = listener; }
        @Override public void onBackStarted(BackEvent e) {
            listener.onGesture("start", e.getSwipeEdge(), e.getProgress());
        }
        @Override public void onBackProgressed(BackEvent e) {
            listener.onGesture("move", e.getSwipeEdge(), e.getProgress());
        }
        @Override public void onBackCancelled() {
            listener.onGesture("cancel", 0, 0f);
        }
        @Override public void onBackInvoked() {
            listener.onGesture("invoke", 0, 1f);
        }
    }
}
