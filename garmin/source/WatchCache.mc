import Toybox.Application.Storage;
import Toybox.Lang;
import Toybox.Time;
import Toybox.Time.Gregorian;

(:background, :glance)
module WatchCache {
    function todayString() as String {
        var now = Gregorian.info(Time.now(), Time.FORMAT_SHORT);
        return now.year.format("%04d") + "-" + now.month.format("%02d") + "-" + now.day.format("%02d");
    }
    function nowMinutes() as Number {
        var now = Gregorian.info(Time.now(), Time.FORMAT_SHORT);
        return now.hour * 60 + now.min;
    }
    function cachedItems() as Array? {
        var cache = Storage.getValue("scheduleCache");
        if (!(cache instanceof Dictionary) || !todayString().equals(cache.get("date"))) { return null; }
        return cache.get("items") as Array?;
    }
    function clearPairing() as Void {
        Storage.deleteValue("watchToken");
        Storage.deleteValue("watchReminderSeen");
        Storage.deleteValue("scheduleCache");
        Storage.deleteValue("scheduleItems");
        Storage.deleteValue("scheduleItemsDate");
    }
}
