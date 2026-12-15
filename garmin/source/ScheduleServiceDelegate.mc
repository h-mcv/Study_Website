import Toybox.Background;
import Toybox.Application.Storage;
import Toybox.Lang;
import Toybox.System;

(:background)
class ScheduleServiceDelegate extends System.ServiceDelegate {
    private var _token = null;
    function initialize() { ServiceDelegate.initialize(); }
    function onTemporalEvent() as Void {
        _token = Storage.getValue("watchToken");
        if (WatchCache.isDemo() || _token == null) { Background.exit(null); return; }
        // Always publish from the saved day even with the phone powered off.
        try{ClassPublisher.republishCached();}catch(e){}
        if(!System.getDeviceSettings().phoneConnected){Background.exit(null);return;}
        try {
            ApiClient.fetchBackground(_token as String, WatchCache.todayString(), WatchCache.nowMinutes(), method(:onBackgroundResponse));
        } catch (e) { Background.exit(null); }
    }
    function onBackgroundResponse(responseCode as Number, data as Dictionary?) as Void {
        if (!WatchCache.isDemo() && _token != null && _token.equals(Storage.getValue("watchToken"))) {
            if (responseCode == 200 && data != null && data.get("items") instanceof Array && WatchCache.todayString().equals(data.get("date"))) {
                try {
                    if(data.get("compact") == true){WatchCache.saveGlance(data); ClassPublisher.publish(data); ReminderAlerts.deliver(data);}
                } catch(e) { /* keep previous cache and always exit */ }
            } else if (responseCode == 401) {
                WatchCache.clearPairing(); ClassPublisher.clear();
            }
        }
        Background.exit(null);
    }
}
