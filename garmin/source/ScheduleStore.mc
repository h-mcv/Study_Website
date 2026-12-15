import Toybox.Application.Properties;
import Toybox.Application.Storage;
import Toybox.Lang;
import Toybox.WatchUi;
import Toybox.Background;
import Toybox.Time;

module ScheduleStore {
    var pairingCodeInFlight = null;
    var requestToken = null;
    var status = "";

    function hasToken() as Boolean {
        return WatchCache.activeToken() != null;
    }

    function exchangePairingCodeIfNeeded() as Void {
        var code = Properties.getValue("pairingCode");
        if (code instanceof String && !code.equals(Storage.getValue("lastExchangedCode"))) {
            if (code.length() == 8) { pair(code); }
        }
    }

    function enterDemo() as Void {
        OfflineSync.cancel();
        Storage.setValue("demoMode",true);
        DemoData.reset();
        ClassPublisher.clear();
        publishDemo();
        status="Demo account";
        WatchUi.requestUpdate();
    }
    function publishDemo() as Void {
        var data=DemoData.classData();
        Storage.setValue("demoClassCache",{"date"=>data.get("date"),"items"=>data.get("classSchedule"),"truncated"=>false});
        ClassPublisher.publish(data);
    }
    function leaveDemo() as Void {
        Storage.deleteValue("demoMode");
        Storage.deleteValue("demoClassCache");
        ClassPublisher.clear();
        status="";
        requestRefresh();
        WatchUi.requestUpdate();
    }
    function pair(code as String) as Void {
        if(code.equals("11111111")){enterDemo();return;}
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
        OfflineSync.cancel();
        Storage.deleteValue("demoMode");
        ClassPublisher.clear();
        pairingCodeInFlight = code;
        status = "Pairing...";
        WatchUi.requestUpdate();
        try {
            ApiClient.exchangeCode(code, new Lang.Method(ScheduleStore, :onExchangeResponse));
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
            ClassPublisher.clear();
            OfflineCache.clear();
            Storage.deleteValue("classCache");
            Storage.deleteValue("pastDayCache");
            Storage.deleteValue("futureDayCache");
            Storage.deleteValue("scheduleCache");
            Storage.deleteValue("glanceCache");
            Storage.deleteValue("watchReminderSeen");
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

    function syncFace() as String {
        if(WatchCache.isDemo()){publishDemo();var result=Storage.getValue("facePublishStatus");return result instanceof String?result:"No current class data";}
        if(!hasToken()){return "Pair account first";}
        var result=ClassPublisher.republishCached();
        requestRefresh();
        return result;
    }

    function requestRefresh() as Void {
        if(WatchCache.isDemo()){publishDemo();status="Demo account";WatchUi.requestUpdate();return;}
        var token = Storage.getValue("watchToken");
        if (token == null || requestToken != null || pairingCodeInFlight != null || OfflineSync.running) { return; }
        if(!OfflineSync.connected()){ClassPublisher.republishCached();status="Offline - saved timetable";WatchUi.requestUpdate();return;}
        requestToken = token;
        status = "Syncing...";
        try {
            ApiClient.fetchSchedule(token as String, WatchCache.todayString(), new Lang.Method(ScheduleStore, :onScheduleResponse));
        } catch (e) {
            requestToken = null;
            status = "Offline - tap to retry";
            WatchUi.requestUpdate();
        }
    }

    function onScheduleResponse(responseCode as Number, data as Dictionary?) as Void {
        var token = requestToken;
        requestToken = null;
        if (WatchCache.isDemo() || token == null || !token.equals(Storage.getValue("watchToken"))) { return; }
        if (responseCode == 200 && data != null && data.get("items") instanceof Array && WatchCache.todayString().equals(data.get("date"))) {
            try {
                // Foreground schedule only; reminder payload is not persisted.
                var old=Storage.getValue("scheduleCache");
                if(old instanceof Dictionary && old.get("date") instanceof String && old.get("items") instanceof Array && !WatchCache.todayString().equals(old.get("date"))){
                    WatchCache.saveOtherDay(old.get("date") as String,old.get("items") as Array);
                }
                Storage.setValue("scheduleCache", {"date"=>data.get("date"),"items"=>data.get("items"),"truncated"=>data.get("truncated")});
                OfflineCache.saveDay(data);
                WatchCache.saveGlance(data);
                ClassPublisher.publish(data);
                status = data.get("truncated")==true ? "More events on website" : "";
            } catch(e) { status="Schedule too large"; }
            ReminderAlerts.deliver(data);
            if(OfflineSync.eligible()){OfflineSync.start(false);}
        } else if (responseCode == 401) {
            WatchCache.clearPairing();
            ClassPublisher.clear();
            status = "Pair again";
        } else {
            status = responseCode==200?"Schedule data error. Tap to retry":ApiClient.errorMessage(responseCode);
        }
        WatchUi.requestUpdate();
    }

    function cachedItems() as Array? { return WatchCache.cachedItems(); }
    function nowMinutes() as Number { return WatchCache.nowMinutes(); }
}
