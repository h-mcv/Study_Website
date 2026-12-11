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
    private const NAVY=0x081C26;
    private const PANEL=0x102C40;
    private const AMBER=0xFFA21A;
    private const BLUE=0x00A9EA;
    function initialize(){WatchFace.initialize();}
    function onEnterSleep() as Void {_sleep=true;}
    function onExitSleep() as Void {_sleep=false;}
    private function val(v as Lang.Object?) as String {return v==null?"--":v.toString();}
    private function dateKey(d as Gregorian.Info) as String {return d.year.format("%04d")+"-"+(d.month as Number).format("%02d")+"-"+d.day.format("%02d");}
    private function scan(minute as Number,date as String) as Void {
        if(minute==_scanMinute&&date.equals(_scanDate)){return;}
        _scanMinute=minute;_scanDate=date;
        _slots=[null,null,null,null];
        try{
            var iter=Complications.getComplications();
            var c=iter.next();
            while(c!=null){
                var label=c.longLabel;
                if(label!=null && c.getType()==Complications.COMPLICATION_TYPE_INVALID){
                    if(label.equals("StudyLC class 1")){_slots[0]=c.value;}
                    else if(label.equals("StudyLC class 2")){_slots[1]=c.value;}
                    else if(label.equals("StudyLC class 3")){_slots[2]=c.value;}
                    else if(label.equals("StudyLC class status")){_slots[3]=c.value;}
                }
                c=iter.next();
            }
        }catch(e){}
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
        return ["Open StudyLC","To sync classes"];
    }
    private function number(v as Lang.Object?) as String {
        if(v==null){return "--";}
        return v.toString();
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
            art.clock(time,195+shift,190+shift,148,58,0x909090);
            art.text(next[0] as String,195+shift,250+shift,176,15,0x707070);
            art.text(next[1] as String,195+shift,270+shift,140,12,0x707070);
            return;
        }
        var stats=System.getSystemStats();
        var info=ActivityMonitor.getInfo();
        art.background(stats.battery);
        art.battery(stats.battery.format("%.0f"));
        var move=info.moveBarLevel;
        art.move(move==null?0:move);
        var date=named.month.toString()+" "+now.day;
        art.text(date,195,122,110,18,0xFFFFFF);
        art.text(named.day_of_week.toString(),195,267,95,18,0xFFFFFF);
        art.clock(time,177,195,140,62,0xFFFFFF);
        art.text(now.sec.format("%02d"),270,is24?195:183,36,32,0xFFFFFF);
        if(!is24){art.text(suffix,270,218,36,20,0x00A9EA);}
        art.bluetooth(System.getDeviceSettings().phoneConnected);
        art.steps();
        art.text(number(info.steps),64,133,77,18,0xFFFFFF);
        art.flame();
        art.text(number(info.calories),326,133,75,18,0xFFFFFF);
        var temp="--";var hum="--";
        try{
            var weather=Weather.getCurrentConditions();
            if(weather!=null){
                if(weather.temperature!=null){temp=weather.temperature.format("%.0f")+"°C";}
                if(weather.relativeHumidity!=null){hum=weather.relativeHumidity.format("%.0f")+"%";}
            }
        }catch(e){}
        art.cloud();
        art.text(temp,44,208,52,17,0xFFFFFF);
        art.drop();
        art.text(hum,346,208,52,17,0xFFFFFF);
        art.stairs();
        art.text(number(info.floorsClimbed),65,255,65,19,0xFFFFFF);
        art.heart();
        var hr="--";
        try{var heart=Complications.getComplication(new Complications.Id(Complications.COMPLICATION_TYPE_HEART_RATE));hr=number(heart.value);}catch(e){}
        art.text(hr,325,255,65,19,0xFFFFFF);
        // Same bottom sector as the original distance chart, with only class and room.
        art.classLabel(next[0] as String,next[1] as String);
    }
}
