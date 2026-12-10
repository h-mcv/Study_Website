import Toybox.Application.Storage;
import Toybox.Lang;
import Toybox.Notifications;

// Independent reminders only; never inferred from homework or timetable.
(:background)
module ReminderAlerts {
    function deliver(data as Dictionary) as Void {
        if (!(data.get("reminders") instanceof Array) || !WatchCache.todayString().equals(data.get("date"))) { return; }
        var now = WatchCache.nowMinutes();
        var date = WatchCache.todayString();
        var saved=Storage.getValue("watchReminderSeen");
        var seen=[];
        if(saved instanceof Dictionary && date.equals(saved.get("date")) && saved.get("ids") instanceof Array){seen=saved.get("ids") as Array;}
        var reminders=data.get("reminders") as Array;
        for(var i=0;i<reminders.size();i+=1){
            var r=reminders[i] as Dictionary;
            var minute=r.get("minute") as Number;
            var id=r.get("id") as String;
            if(minute>now||now-minute>20){continue;}
            var duplicate=false;
            for(var j=0;j<seen.size();j+=1){if(id.equals(seen[j])){duplicate=true;}}
            if(duplicate){continue;}
            try{
                if(Toybox has :Notifications && Notifications has :showNotification){
                    Notifications.showNotification("Study reminder",r.get("text") as String,{:dismissPrevious=>false});
                    seen.add(id);Storage.setValue("watchReminderSeen",{"date"=>date,"ids"=>seen});
                }
            }catch(e){ /* retry at the next refresh within the delivery window */ }
        }
    }
}
