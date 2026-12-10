import Toybox.Application.Properties;
import Toybox.Application.Storage;
import Toybox.Lang;
import Toybox.WatchUi;
import Toybox.Background;
import Toybox.Time;
import Toybox.Attention;

module ScheduleStore {
    var pairingCodeInFlight = null;
    var requestToken = null;
    var status = "";

    function hasToken() as Boolean {
        return Storage.getValue("watchToken") != null;
    }

    function exchangePairingCodeIfNeeded() as Void {
        var code = Properties.getValue("pairingCode");
        if (code instanceof String && !code.equals(Storage.getValue("lastExchangedCode"))) {
            if (code.length() == 8) { pair(code); }
        }
    }

    function pair(code as String) as Void {
        if (pairingCodeInFlight != null) { return; }
        if (code.length() != 8) {
            status = "Enter all 8 digits";
            WatchUi.requestUpdate();
            return;
        }
        for (var i = 0; i < code.length(); i += 1) {
            if ("0123456789".find(code.substring(i, i + 1)) == null) {
                status = "Use digits only";
                WatchUi.requestUpdate();
                return;
            }
        }
        pairingCodeInFlight = code;
        status = "Pairing...";
        WatchUi.requestUpdate();
        try {
            ApiClient.exchangeCode(code, method(:onExchangeResponse));
        } catch (e) {
            pairingCodeInFlight = null;
            status = "Connection failed";
            WatchUi.requestUpdate();
        }
    }

    function onExchangeResponse(responseCode as Number, data as Dictionary?) as Void {
        var code = pairingCodeInFlight;
        pairingCodeInFlight = null;
        if (responseCode == 200 && data != null && data.get("token") instanceof String) {
            Storage.deleteValue("scheduleCache");
            Storage.deleteValue("scheduleItems");
            Storage.deleteValue("scheduleItemsDate");
            Storage.setValue("watchToken", data.get("token"));
            Storage.setValue("lastExchangedCode", code);
            if (Background has :registerForTemporalEvent) {
                Background.registerForTemporalEvent(new Time.Duration(15 * 60));
            }
            status = "Paired";
            requestRefresh();
        } else {
            if (responseCode == 401) {
                Storage.setValue("lastExchangedCode", code);
                status = "Code expired or used";
            } else if (responseCode == 429) {
                status = "Try again later";
            } else {
                status = "Pairing failed (" + responseCode + ")";
            }
        }
        WatchUi.requestUpdate();
    }

    function requestRefresh() as Void {
        var token = Storage.getValue("watchToken");
        if (token == null || requestToken != null || pairingCodeInFlight != null) { return; }
        requestToken = token;
        status = "Syncing...";
        try {
            ApiClient.fetchSchedule(token as String, WatchCache.todayString(), method(:onScheduleResponse));
        } catch (e) {
            requestToken = null;
            status = "Offline - tap to retry";
            WatchUi.requestUpdate();
        }
    }

    function onScheduleResponse(responseCode as Number, data as Dictionary?) as Void {
        var token = requestToken;
        requestToken = null;
        if (token == null || !token.equals(Storage.getValue("watchToken"))) { return; }
        if (responseCode == 200 && data != null && data.get("items") instanceof Array && WatchCache.todayString().equals(data.get("date"))) {
            Storage.setValue("scheduleCache", data);
            status = "";
            maybeVibrate(data.get("items") as Array);
        } else if (responseCode == 401) {
            WatchCache.clearPairing();
            status = "Pair again";
        } else {
            status = "Offline - tap to retry";
        }
        WatchUi.requestUpdate();
    }

    function maybeVibrate(items as Array) as Void {
        var now = WatchCache.nowMinutes();
        for (var i = 0; i < items.size(); i += 1) {
            var item = items[i] as Dictionary;
            var start = item.get("start") as Number;
            if (start >= now && start - now <= 5 && start >= 0) {
                var key = WatchCache.todayString() + ":" + start;
                if (!key.equals(Storage.getValue("lastReminder"))) {
                    Storage.setValue("lastReminder", key);
                    if (Attention has :vibrate) { Attention.vibrate([new Attention.VibeProfile(50, 500)]); }
                }
                return;
            }
        }
    }

    function cachedItems() as Array? { return WatchCache.cachedItems(); }
    function nowMinutes() as Number { return WatchCache.nowMinutes(); }
}
