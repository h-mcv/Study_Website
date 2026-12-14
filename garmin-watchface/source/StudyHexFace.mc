import Toybox.WatchUi;
import Toybox.Graphics;
import Toybox.Lang;
import Toybox.System;
import Toybox.Time;
import Toybox.Time.Gregorian;
import Toybox.Complications;
import Toybox.ActivityMonitor;
import Toybox.Weather;

class StudyHexFace extends WatchUi.WatchFace {
    private var _sleep=false;
    private var _slots as Array=[null,null,null,null];
    private var _scanMinute=-1;
    private var _scanDate="";
    private var _foundSlots=0;
    private var _scanError=false;
    function initialize(){WatchFace.initialize();}
    function onEnterSleep() as Void {_sleep=true;}
    function onExitSleep() as Void {_sleep=false;_scanMinute=-1;}
    function onShow() as Void {_scanMinute=-1;}
    private function val(v as Lang.Object?) as String {return v==null?"--":v.toString();}
    private function dateKey(d as Gregorian.Info) as String {return d.year.format("%04d")+"-"+(d.month as Number).format("%02d")+"-"+d.day.format("%02d");}
    private function scan(minute as Number,date as String) as Void {
        if(minute==_scanMinute&&date.equals(_scanDate)){return;}
        _scanMinute=minute;_scanDate=date;
        _slots=[null,null,null,null];
        _foundSlots=0;_scanError=false;
        try{
            var iter=Complications.getComplications();
            var c=iter.next();
            while(c!=null){
                var label=c.longLabel;
                var index=-1;
                // Garmin exposes user complications by longLabel; do not
                // discard an otherwise valid match because of an optional type.
                if(label!=null){
                    if(label.equals("StudyLC class 1")){index=0;}
                    else if(label.equals("StudyLC class 2")){index=1;}
                    else if(label.equals("StudyLC class 3")){index=2;}
                    else if(label.equals("StudyLC class status")){index=3;}
                }
                if(index>=0){
                    _foundSlots+=1;
                    _slots[index]=c.value;
                    // Request the current value by ID if available, rather
                    // than depending on the iterator's value snapshot.
                    if(c.complicationId!=null){
                        try{_slots[index]=Complications.getComplication(c.complicationId).value;}catch(e){}
                    }
                }
                c=iter.next();
            }
        }catch(e){_scanError=true;}
    }
    private function split(text as String) as Array {
        var result=[];var rest=text;
        var pos=rest.find("|");
        while(pos!=null){result.add(rest.substring(0,pos));rest=rest.substring(pos+1,rest.length());pos=rest.find("|");}
        result.add(rest);return result;
    }
    private function nextClass(d as Gregorian.Info) as Array {
        if(d.day_of_week==1||d.day_of_week==7){return ["No class",""];}
        var minute=d.hour*60+d.min;
        var date=dateKey(d);
        scan(minute,date);
        var best=1440;var name="";var room="";
        for(var i=0;i<3;i+=1){
            if(!(_slots[i] instanceof String)){continue;}
            var parts=split(_slots[i] as String);
            if(parts.size()!=4||!date.equals(parts[0])){continue;}
            var start=(parts[1] as String).toNumber();
            if(start!=null&&start>minute&&start<best){best=start;name=parts[2] as String;room=parts[3] as String;}
        }
        if(name.length()>0){return [name,room.length()>0?room:"Room not set"];}
        if(_slots[3] instanceof String && (date+"|complete").equals(_slots[3])){return ["No class",""];}
        if(_scanError){return ["Class link error","Check sync in app"];}
        if(_foundSlots==0){return ["Class link missing","Check app install"];}
        if((date+"|error").equals(_slots[3])){return ["Class send error","Sync in StudyLC"];}
        if((date+"|more").equals(_slots[3])){return ["More classes","Open StudyLC"];}
        return ["Class data stale","Sync in StudyLC"];
    }
    private function number(v as Lang.Object?) as String {
        if(v==null){return "--";}
        return v.toString();
    }
    private function recoveryText(info as ActivityMonitor.Info) as String {
        // The complication is in minutes; ActivityMonitor's fallback is in hours.
        try{
            var recovery=Complications.getComplication(new Complications.Id(Complications.COMPLICATION_TYPE_RECOVERY_TIME));
            var value=recovery.value;
            if(value instanceof Number && value>=0){
                if(value==0){return "0H";}
                if(value<60){return value+"M";}
                var hours=(value+59)/60;
                return hours+"H";
            }
        }catch(e){}
        var hours=info.timeToRecovery;
        if(hours!=null&&hours>=0){return hours+"H";}
        return "--";
    }
    private function bodyBatteryLevel() as Number? {
        // Use the device's current Body Battery, not a local estimate.
        try{
            var reading=Complications.getComplication(new Complications.Id(Complications.COMPLICATION_TYPE_BODY_BATTERY));
            var value=reading.value;
            if(value instanceof Number && value>=0 && value<=100){return value;}
        }catch(e){}
        return null;
    }
    function onUpdate(dc as Graphics.Dc) as Void {
        var now=Gregorian.info(Time.now(),Time.FORMAT_SHORT);
        var named=Gregorian.info(Time.now(),Time.FORMAT_MEDIUM);
        var hour=now.hour;
        var is24=System.getDeviceSettings().is24Hour;
        var suffix=hour<12?"AM":"PM";
        if(!is24){hour=hour%12;if(hour==0){hour=12;}}
        var time=hour.format("%02d")+":"+now.min.format("%02d");
        dc.setColor(Graphics.COLOR_WHITE,Graphics.COLOR_BLACK);
        dc.clear();
        var art=new HexArt(dc);
        var next=nextClass(now);
        if(_sleep){
            var shift=(now.min%3-1)*3;
            art.digits(time,195+shift,190+shift,148,58,0x909090,Graphics.COLOR_BLACK);
            art.text(next[0] as String,195+shift,250+shift,176,15,0x707070);
            art.text(next[1] as String,195+shift,270+shift,140,12,0x707070);
            return;
        }
        var stats=System.getSystemStats();
        var info=ActivityMonitor.getInfo();
        art.background(stats.battery);
        art.battery(stats.battery.format("%.0f"));
        art.bodyBattery(bodyBatteryLevel());
        var date=named.month.toString()+" "+now.day;
        art.text(date,195,120,110,25,0xFFFFFF);
        art.text(named.day_of_week.toString(),195,267,95,24,0xFFFFFF);
        art.clock(time,177,194,139,63,0xFFFFFF);
        art.clock(now.sec.format("%02d"),270,is24?194:181,35,34,0xFFFFFF);
        if(!is24){art.text(suffix,270,215,36,27,0x00A9EA);}
        art.bluetooth(System.getDeviceSettings().phoneConnected);
        art.flame();
        art.text(number(info.calories),64,132,76,23,0xFFFFFF);
        art.steps();
        art.text(number(info.steps),326,132,76,23,0xFFFFFF);
        var temp="--";
        try{
            var weather=Weather.getCurrentConditions();
            if(weather!=null){
                if(weather.temperature!=null){temp=weather.temperature.format("%.0f")+"°C";}
            }
        }catch(e){}
        art.cloud();
        art.text(temp,44,206,52,23,0xFFFFFF);
        art.stress();
        var stress=info.stressScore;
        var stressText="--";
        if(stress!=null&&stress>=0&&stress<=100){stressText=stress.toString();}
        art.text(stressText,346,206,52,23,0xFFFFFF);
        art.recovery();
        art.text(recoveryText(info),65,257,62,24,0xFFFFFF);
        art.heart();
        var hr="--";
        try{var heart=Complications.getComplication(new Complications.Id(Complications.COMPLICATION_TYPE_HEART_RATE));hr=number(heart.value);}catch(e){}
        art.text(hr,325,257,62,24,0xFFFFFF);
        // Same bottom sector as the original distance chart, with only class and room.
        art.classLabel(next[0] as String,next[1] as String);
    }
}
