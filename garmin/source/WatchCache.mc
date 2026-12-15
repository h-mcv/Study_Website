import Toybox.Application.Storage;
import Toybox.Lang;
import Toybox.Time;
import Toybox.Time.Gregorian;

(:background, :glance)
module WatchCache {
    function isDemo() as Boolean { return Storage.getValue("demoMode")==true; }
    function activeToken() as String? {
        if(isDemo()){return "local-demo-only";}
        return Storage.getValue("watchToken") as String?;
    }
    function todayString() as String {
        var now = Gregorian.info(Time.now(), Time.FORMAT_SHORT);
        return now.year.format("%04d") + "-" + now.month.format("%02d") + "-" + now.day.format("%02d");
    }
    function nowMinutes() as Number {
        var now = Gregorian.info(Time.now(), Time.FORMAT_SHORT);
        return now.hour * 60 + now.min;
    }
    function dateOffset(offset as Number) as String {
        var now=Gregorian.info(Time.now(),Time.FORMAT_SHORT);
        var noon=Gregorian.moment({:year=>now.year,:month=>now.month,:day=>now.day,:hour=>12});
        var d=Gregorian.info(noon.add(new Time.Duration(offset*86400)),Time.FORMAT_SHORT);
        return d.year.format("%04d")+"-"+d.month.format("%02d")+"-"+d.day.format("%02d");
    }
    function savedDay(date as String) as Array? {
        var current=Storage.getValue("scheduleCache");
        if(current instanceof Dictionary && date.equals(current.get("date")) && current.get("items") instanceof Array){return current.get("items") as Array;}
        var downloaded=OfflineCache.day(date);if(downloaded!=null){return downloaded;}
        var entry=Storage.getValue(date.compareTo(todayString())<0?"pastDayCache":"futureDayCache");
        if(entry instanceof Dictionary && date.equals(entry.get("date")) && entry.get("items") instanceof Array){return entry.get("items") as Array;}
        return null;
    }
    function saveOtherDay(date as String,items as Array) as Void {
        if(date.equals(todayString())){return;}
        try{Storage.setValue(date.compareTo(todayString())<0?"pastDayCache":"futureDayCache",{"date"=>date,"items"=>items});}catch(e){}
    }
    function cachedItems() as Array? {
        var cache = Storage.getValue("scheduleCache");
        if (!(cache instanceof Dictionary) || !todayString().equals(cache.get("date"))) { return OfflineCache.day(todayString()); }
        return cache.get("items") as Array?;
    }
    function glanceItems() as Array? {
        var cache=Storage.getValue("glanceCache");
        if(!(cache instanceof Dictionary)||!todayString().equals(cache.get("date"))){return null;}
        return cache.get("items") as Array?;
    }
    function saveGlance(data as Dictionary) as Void {
        if(!todayString().equals(data.get("date"))||!(data.get("items") instanceof Array)){return;}
        var source=data.get("items") as Array;
        var items=[];
        var now=nowMinutes();
        for(var i=0;i<source.size()&&items.size()<6;i+=1){
            var row=source[i] as Dictionary;
            if((row.get("end") as Number)>now){
                var name=row.get("name") as String;
                if(name.length()>48){name=name.substring(0,48);}
                items.add({"name"=>name,"end"=>row.get("end")});
            }
        }
        Storage.setValue("glanceCache",{"date"=>data.get("date"),"items"=>items});
        OfflineCache.saveClasses(data);
        if(data.get("classSchedule") instanceof Array){Storage.setValue("classCache",{"date"=>data.get("date"),"items"=>data.get("classSchedule"),"truncated"=>data.get("classTruncated")});}
    }
    function clearPairing() as Void {
        OfflineCache.clear();
        Storage.deleteValue("watchToken");
        Storage.deleteValue("pastDayCache");
        Storage.deleteValue("futureDayCache");
        Storage.deleteValue("classCache");
        Storage.deleteValue("watchReminderSeen");
        Storage.deleteValue("scheduleCache");
        Storage.deleteValue("glanceCache");
        Storage.deleteValue("scheduleItems");
        Storage.deleteValue("scheduleItemsDate");
    }
}
