import Toybox.Application;
import Toybox.Application.Storage;
import Toybox.Background;
import Toybox.Lang;
import Toybox.System;
import Toybox.Time;
import Toybox.WatchUi;

(:background, :glance)
class SimpleStudyApp extends Application.AppBase {

    function initialize() {
        AppBase.initialize();
    }

    function onStart(state as Dictionary?) as Void {
        // Foreground initialization belongs in getInitialView; onStart may run in constrained contexts.
    }

    function onStop(state as Dictionary?) as Void {
    }

    function getInitialView() as [WatchUi.Views] or [WatchUi.Views, WatchUi.InputDelegates] {
        ScheduleStore.exchangePairingCodeIfNeeded();
        registerBackgroundRefreshIfPossible();
        var view = new SimpleStudyWidgetView();
        return [ view, new SimpleStudyWidgetDelegate(view) ];
    }

    function getGlanceView() as [WatchUi.GlanceView] or [WatchUi.GlanceView, WatchUi.GlanceViewDelegate] or Null {
        return [ new SimpleStudyGlanceView() ];
    }

    // Fires when the student saves a new pairing code on the phone (Garmin
    // Connect Mobile -> this app -> App Settings), synced to the watch over
    // Bluetooth. This is the entire "login" step -- see ScheduleStore.mc.
    function onSettingsChanged() as Void {
        ScheduleStore.exchangePairingCodeIfNeeded();
        registerBackgroundRefreshIfPossible();
        WatchUi.requestUpdate();
    }

    function getServiceDelegate() as [System.ServiceDelegate] {
        return [ new ScheduleServiceDelegate() ];
    }

    // Background writes directly to shared storage; never deliver an older payload.
    function onStorageChanged() as Void {
        WatchUi.requestUpdate();
    }

    private function registerBackgroundRefreshIfPossible() as Void {
        if (WatchCache.isDemo() || !ScheduleStore.hasToken()) {
            return;
        }
        if (Background has :registerForTemporalEvent) {
            // Garmin enforces a 5-minute floor regardless of what's asked
            // for; 15 minutes keeps the glance/reminders reasonably fresh
            // without calling more often than the platform allows anyway.
            Background.registerForTemporalEvent(new Time.Duration(15 * 60));
        }
    }
}

function getApp() as SimpleStudyApp {
    return Application.getApp() as SimpleStudyApp;
}
