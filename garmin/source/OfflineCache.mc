import Toybox.Application.Storage;
import Toybox.Lang;
import Toybox.Time;

// Rolling dated slots keep each value small; exact date checks avoid stale matches.
// Class projections are separate so background/glance never load full schedules.
(:background, :glance)
module OfflineCache {
    function daySlot(date as String) as Number {
        var y=date.substring(0,4).toNumber() as Number;
        var m=date.substring(5,7).toNumber() as Number;
        var d=date.substring(8,10).toNumber() as Number;
        var months=[0,31,59,90,120,151,181,212,243,273,304,334];
        var prior=y-1;
        var n=365*prior+prior/4-prior/100+prior/400+(months[m-1] as Number)+d;
        if(m>2 && y%4==0 && (y%100!=0 || y%400==0)){n+=1;}
        return n%9;
    }
    function entry(prefix as String,date as String) as Dictionary? {
        var v=Storage.getValue(prefix+daySlot(date));
        if(v instanceof Dictionary && date.equals(v.get("date")) && v.get("items") instanceof Array){return v;}
        return null;
    }
    function day(date as String) as Array? {
        var v=entry("offDay",date);
        return v==null?null:v.get("items") as Array;
    }
    function classes(date as String) as Dictionary? {return entry("offClass",date);}
    function inWindow(date as String) as Boolean {
        return date.compareTo(WatchCache.dateOffset(-1))>=0 && date.compareTo(WatchCache.dateOffset(6))<=0;
    }
    function saveDay(data as Dictionary) as Boolean {
        var date=data.get("date");
        if(!(date instanceof String)||date.length()!=10||!(data.get("items") instanceof Array)||!(data.get("classSchedule") instanceof Array)){return false;}
        if(!inWindow(date)){return false;}
        try{
            Storage.setValue("offDay"+daySlot(date),{"date"=>date,"items"=>data.get("items"),"truncated"=>data.get("truncated")});
            Storage.setValue("offClass"+daySlot(date),{"date"=>date,"items"=>data.get("classSchedule"),"truncated"=>data.get("classTruncated")});
            return true;
        }catch(e){return false;}
    }
    function saveClasses(data as Dictionary) as Void {
        var date=data.get("date");
        if(date instanceof String && date.length()==10 && data.get("classSchedule") instanceof Array){
            try{Storage.setValue("offClass"+daySlot(date),{"date"=>date,"items"=>data.get("classSchedule"),"truncated"=>data.get("classTruncated")});}catch(e){}
        }
    }
    function clear() as Void {
        for(var i=0;i<9;i+=1){Storage.deleteValue("offDay"+i);Storage.deleteValue("offClass"+i);}
        for(var i=0;i<40;i+=1){Storage.deleteValue("offSubject"+i);}
        Storage.deleteValue("offDirectory");Storage.deleteValue("offCompleteDate");Storage.deleteValue("offLastAttempt");Storage.deleteValue("offStatus");
    }
}
module OfflineSubjects {
    function directory() as Dictionary? {
        var v=Storage.getValue("offDirectory");
        return v instanceof Dictionary && v.get("subjects") instanceof Array?v:null;
    }
    function saveDirectory(data as Dictionary) as Boolean {
        if(!(data.get("subjects") instanceof Array)){return false;}
        try{Storage.setValue("offDirectory",{"subjects"=>data.get("subjects"),"saved"=>WatchCache.todayString()});return true;}catch(e){return false;}
    }
    function index(id as String) as Number {
        var dir=directory();if(dir==null){return -1;}
        var rows=dir.get("subjects") as Array;
        for(var i=0;i<rows.size()&&i<40;i+=1){var row=rows[i] as Dictionary;if(id.equals(row.get("id"))){return i;}}
        return -1;
    }
    function detail(id as String) as Dictionary? {
        var i=index(id);if(i<0){return null;}
        var v=Storage.getValue("offSubject"+i);
        if(v instanceof Dictionary && id.equals(v.get("id")) && v.get("data") instanceof Dictionary){return v;}
        return null;
    }
    function saveDetail(id as String,data as Dictionary) as Boolean {
        var i=index(id);
        if(i<0||!id.equals(data.get("id"))||!(data.get("tasks") instanceof Array)){return false;}
        // Downloaded snapshots must never expose an offline write action.
        var tasks=data.get("tasks") as Array;
        for(var j=0;j<tasks.size();j+=1){(tasks[j] as Dictionary).put("canComplete",false);}
        try{Storage.setValue("offSubject"+i,{"id"=>id,"data"=>data,"saved"=>WatchCache.todayString()});return true;}catch(e){return false;}
    }
}
