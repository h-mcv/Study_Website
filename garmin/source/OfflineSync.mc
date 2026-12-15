import Toybox.Application.Storage;
import Toybox.Lang;
import Toybox.System;
import Toybox.Time;
import Toybox.Timer;
import Toybox.WatchUi;
import Toybox.Graphics;

// Foreground-only, sequential download. Keep successful records even if a
// later request fails. An account switch invalidates every pending callback.
module OfflineSync {
    var running=false;
    var status="Not downloaded";
    var token=null;
    var generation=0;
    var timer as Timer.Timer?;
    var dates as Array=[];
    var subjects as Array=[];
    var step=0;
    var savedDays=0;
    var savedSubjects=0;
    function connected() as Boolean {return System.getDeviceSettings().phoneConnected;}
    function eligible() as Boolean {
        if(running||WatchCache.isDemo()||!connected()||!ScheduleStore.hasToken()){return false;}
        var last=Storage.getValue("offLastAttempt");
        var done=Storage.getValue("offCompleteDate");
        return !WatchCache.todayString().equals(done) && (!(last instanceof Number)||Time.now().value()-last>=900);
    }
    function start(force as Boolean) as Void {
        if(running){return;}
        if(WatchCache.isDemo()){status="Demo works offline";WatchUi.requestUpdate();return;}
        if(!ScheduleStore.hasToken()){status="Pair account first";WatchUi.requestUpdate();return;}
        if(!connected()){status="Phone disconnected. Saved data kept";WatchUi.requestUpdate();return;}
        if(!force&&!eligible()){return;}
        // Do not overlap with an in-flight live timetable request.
        if(ScheduleStore.requestToken!=null||ScheduleStore.pairingCodeInFlight!=null){status="Timetable syncing. Tap again";WatchUi.requestUpdate();return;}
        token=WatchCache.activeToken();generation+=1;running=true;
        dates=[];subjects=[];step=0;savedDays=0;savedSubjects=0;
        for(var i=0;i<=6;i+=1){dates.add(WatchCache.dateOffset(i));}
        dates.add(WatchCache.dateOffset(-1));
        try{Storage.setValue("offLastAttempt",Time.now().value());}catch(e){finish("Not enough watch storage");return;}
        next();
    }
    function cancel() as Void {
        generation+=1;running=false;token=null;
        if(timer!=null){timer.stop();timer=null;}
    }
    function finish(message as String) as Void {
        cancel();status=message;
        try{Storage.setValue("offStatus",message);}catch(e){}
        WatchUi.requestUpdate();
    }
    function timeout() as Void {finish("Download paused. Saved data kept");}
    function next() as Void {
        if(!running||WatchCache.isDemo()||token==null||!token.equals(WatchCache.activeToken())){cancel();return;}
        if(!connected()){finish("Phone disconnected. Saved data kept");return;}
        if(step>8+subjects.size()){
            try{Storage.setValue("offCompleteDate",dates[0]);}catch(e){finish("Data saved; status unavailable");return;}
            finish(savedDays+" days / "+savedSubjects+" subjects saved");return;
        }
        status=step<8?"Downloading day "+(step+1)+"/8":step==8?"Downloading subjects":"Subject "+(step-8)+"/"+subjects.size();
        WatchUi.requestUpdate();
        var request=new OfflineRead(generation,step);
        try{
            timer=new Timer.Timer();timer.start(new Lang.Method(OfflineSync,:timeout),45000,false);
            if(step<8){ApiClient.fetchSchedule(token as String,dates[step] as String,request.method(:onResult));}
            else if(step==8){SubjectApi.fetch(token as String,null,request.method(:onResult));}
            else{var row=subjects[step-9] as Dictionary;SubjectApi.fetch(token as String,row.get("id") as String,request.method(:onResult));}
        }catch(e){finish("Download paused. Tap to retry");}
    }
    function receive(gen as Number,index as Number,code as Number,payload as Lang.Object?) as Void {
        if(!running||gen!=generation||index!=step||token==null||!token.equals(WatchCache.activeToken())||WatchCache.isDemo()){return;}
        if(timer!=null){timer.stop();timer=null;}
        if(code==401){WatchCache.clearPairing();ClassPublisher.clear();finish("Pair again");return;}
        if(code!=200||!(payload instanceof Dictionary)){finish(ApiClient.errorMessage(code));return;}
        var data=payload as Dictionary;var ok=false;
        if(step<8){
            if((dates[step] as String).equals(data.get("date"))){ok=OfflineCache.saveDay(data);}
            if(ok){savedDays+=1;if(WatchCache.todayString().equals(data.get("date"))){try{Storage.setValue("scheduleCache",{"date"=>data.get("date"),"items"=>data.get("items"),"truncated"=>data.get("truncated")});WatchCache.saveGlance(data);ClassPublisher.publish(data);}catch(e){}}}
        }else if(step==8){
            ok=OfflineSubjects.saveDirectory(data);
            if(ok){subjects=data.get("subjects") as Array;}
        }else{
            var row=subjects[step-9] as Dictionary;
            ok=OfflineSubjects.saveDetail(row.get("id") as String,data);
            if(ok){savedSubjects+=1;}
        }
        if(!ok){finish("Could not save item. Tap to retry");return;}
        step+=1;next();
    }
}
class OfflineRead {
    private var _gen as Number;
    private var _step as Number;
    function initialize(gen as Number,step as Number){_gen=gen;_step=step;}
    function onResult(code as Number,data as Lang.Object?) as Void {OfflineSync.receive(_gen,_step,code,data);}
}
class OfflineDownloadView extends WatchUi.View {
    function initialize(){View.initialize();}
    function onShow() as Void {OfflineSync.start(true);}
    function onUpdate(dc as Graphics.Dc) as Void {
        dc.setColor(Graphics.COLOR_WHITE,Graphics.COLOR_BLACK);dc.clear();
        var w=dc.getWidth();var h=dc.getHeight();
        RoundText.draw(dc,"Offline download",w/2,h*20/100,w*80/100,55,Graphics.FONT_TINY);
        RoundText.draw(dc,OfflineSync.status,w/2,h*47/100,w*84/100,100,Graphics.FONT_TINY);
        var count=0;
        for(var i=-1;i<=6;i+=1){if(OfflineCache.classes(WatchCache.dateOffset(i))!=null){count+=1;}}
        var done=Storage.getValue("offCompleteDate");
        var detail=count+" of 8 days saved";
        if(done instanceof String){detail+=" / "+done.substring(5,10);}
        RoundText.draw(dc,detail,w/2,h*68/100,w*76/100,45,Graphics.FONT_XTINY);
        RoundText.draw(dc,OfflineSync.running?"Keep app open":"Tap to download",w/2,h*82/100,w*68/100,45,Graphics.FONT_XTINY);
    }
}
class OfflineDownloadDelegate extends WatchUi.BehaviorDelegate {
    function initialize(){BehaviorDelegate.initialize();}
    function onTap(e as WatchUi.ClickEvent) as Boolean {OfflineSync.start(true);return true;}
    function onBack() as Boolean {WatchUi.popView(WatchUi.SLIDE_DOWN);return true;}
}
