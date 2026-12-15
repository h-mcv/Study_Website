import Toybox.Lang;
import Toybox.Complications;
import Toybox.Application.Storage;
import Toybox.System;

// Private same-key complications. No credentials or raw account data.
(:background)
module ClassPublisher {
    function clean(value as String,limit as Number) as String {
        var out="";
        for(var i=0;i<value.length()&&out.length()<limit;i+=1){
            var c=value.substring(i,i+1);
            out+=c.equals("|")||c.equals("\n")?" ":c;
        }
        return out;
    }
    function send(index as Number,value as String) as Boolean {
        try {
            // Omit optional units: the value is already formatted text.
            Complications.updateComplication(index,{:value=>value});
            return true;
        }catch(e){
            System.println("StudyLC class publication failed at slot "+index);
            return false;
        }
    }
    function record(status as String) as Void {
        try{Storage.setValue("facePublishStatus",status);}catch(e){}
    }
    function clear() as Void {
        send(3,"cleared");
        for(var i=0;i<3;i+=1){send(i,"cleared");}
        record("Not published");
    }
    function publish(data as Dictionary) as String {
        if(!WatchCache.todayString().equals(data.get("date"))||!(data.get("classSchedule") instanceof Array)){
            record("No current class data");return "No current class data";
        }
        var rows=data.get("classSchedule") as Array;
        var date=WatchCache.todayString();var now=WatchCache.nowMinutes();
        var count=0;var more=data.get("classTruncated")==true;var ok=true;
        for(var i=0;i<rows.size();i+=1){
            var row=rows[i] as Dictionary;
            var start=row.get("start") as Number;
            if(start<=now){continue;}
            if(count>=3){more=true;break;}
            var name=clean(row.get("name") as String,32);
            var room=row.get("room") instanceof String?clean(row.get("room") as String,18):"";
            if(!send(count,date+"|"+start+"|"+name+"|"+room)){ok=false;}
            count+=1;
        }
        // Explicit nonempty sentinel prevents empty-string rejection from
        // aborting the status update on days with no remaining classes.
        for(var j=count;j<3;j+=1){if(!send(j,date+"|none")){ok=false;}}
        if(!send(3,date+"|"+(!ok?"error":more?"more":"complete"))){ok=false;}
        var message=ok?(count==0?(more?"More data needed":"No class sent"):count+" classes sent"):"Garmin send failed";
        record(message);
        return message;
    }
    function republishCached() as String {
        var cache=Storage.getValue(WatchCache.isDemo()?"demoClassCache":"classCache");
        if(!WatchCache.isDemo() && (!(cache instanceof Dictionary)||!WatchCache.todayString().equals(cache.get("date")))){cache=OfflineCache.classes(WatchCache.todayString());}
        if(!(cache instanceof Dictionary)||!WatchCache.todayString().equals(cache.get("date"))||!(cache.get("items") instanceof Array)){
            // Older cached full schedules may lack the dedicated class projection.
            // Use only explicitly typed classes from today's real cache, and never
            // claim an empty/complete day from this less authoritative source.
            if(!WatchCache.isDemo()){
                var rows=WatchCache.cachedItems();
                var classes=[];
                if(rows!=null){
                    for(var i=0;i<rows.size();i+=1){
                        var row=rows[i] as Dictionary;
                        if("class".equals(row.get("type")) && row.get("start") instanceof Number && row.get("name") instanceof String && (row.get("start") as Number)>WatchCache.nowMinutes()){
                            classes.add({"start"=>row.get("start"),"name"=>row.get("name"),"room"=>""});
                        }
                    }
                }
                if(classes.size()>0){return publish({"date"=>WatchCache.todayString(),"classSchedule"=>classes,"classTruncated"=>true});}
            }
            record("No current class data");
            return "No current class data";
        }
        return publish({"date"=>cache.get("date"),"classSchedule"=>cache.get("items"),"classTruncated"=>cache.get("truncated")});
    }
}
