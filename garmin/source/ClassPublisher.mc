import Toybox.Lang;
import Toybox.Complications;
import Toybox.Application.Storage;

// Only a small, same-day class projection is published. Never publish account
// credentials, grades, homework or raw timetable state to other applications.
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
    function clear() as Void {
        try {
            for(var i=0;i<4;i+=1){Complications.updateComplication(i,{:value=>"",:unit=>Complications.UNIT_INVALID});}
        }catch(e){}
    }
    function publish(data as Dictionary) as Void {
        if(!WatchCache.todayString().equals(data.get("date"))||!(data.get("classSchedule") instanceof Array)){return;}
        var rows=data.get("classSchedule") as Array;
        var date=WatchCache.todayString();var now=WatchCache.nowMinutes();
        var count=0;var more=data.get("classTruncated")==true;
        try {
            for(var i=0;i<rows.size();i+=1){
                var row=rows[i] as Dictionary;
                var start=row.get("start") as Number;
                if(start<=now){continue;}
                if(count>=3){more=true;break;}
                var name=clean(row.get("name") as String,32);
                var room=row.get("room") instanceof String?clean(row.get("room") as String,18):"";
                var packed=date+"|"+start+"|"+name+"|"+room;
                Complications.updateComplication(count,{:value=>packed,:unit=>Complications.UNIT_INVALID});
                count+=1;
            }
            for(var j=count;j<3;j+=1){Complications.updateComplication(j,{:value=>"",:unit=>Complications.UNIT_INVALID});}
            Complications.updateComplication(3,{:value=>date+"|"+(more?"more":"complete"),:unit=>Complications.UNIT_INVALID});
        }catch(e){}
    }
}
