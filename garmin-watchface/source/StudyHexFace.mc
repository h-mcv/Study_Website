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
    private function txt(dc as Graphics.Dc,x as Number,y as Number,text as String,font as Graphics.FontType,width as Number,color as Number) as Void {
        if(dc.getTextWidthInPixels(text,font)>width){font=Graphics.FONT_XTINY;}
        if(dc.getTextWidthInPixels(text,font)>width){
            while(text.length()>0&&dc.getTextWidthInPixels(text+"...",font)>width){text=text.substring(0,text.length()-1);}
            text+="...";
        }
        dc.setColor(color,Graphics.COLOR_TRANSPARENT);
        dc.drawText(x,y,font,text,Graphics.TEXT_JUSTIFY_CENTER|Graphics.TEXT_JUSTIFY_VCENTER);
    }
    private function metric(dc as Graphics.Dc,x as Number,y as Number,label as String,value as String,w as Number) as Void {
        txt(dc,x,y-13,label,Graphics.FONT_XTINY,w,BLUE);
        txt(dc,x,y+11,value,Graphics.FONT_TINY,w,Graphics.COLOR_WHITE);
    }
    private function point(x as Number,y as Number,w as Number,h as Number) as Array {return [w*x/100,h*y/100];}
    function onUpdate(dc as Graphics.Dc) as Void {
        var w=dc.getWidth();var h=dc.getHeight();var cx=w/2;var cy=h/2;
        var now=Gregorian.info(Time.now(),Time.FORMAT_SHORT);
        var named=Gregorian.info(Time.now(),Time.FORMAT_MEDIUM);
        var hour=now.hour;
        var time=hour.format("%02d")+":"+now.min.format("%02d");
        dc.setColor(Graphics.COLOR_WHITE,Graphics.COLOR_BLACK);dc.clear();
        // Sparse always-on mode: no solid panel backgrounds or seconds.
        if(_sleep){
            var shift=(now.min%3-1)*3;
            txt(dc,cx+shift,cy-16,time,Graphics.FONT_LARGE,w*75/100,0xB0B0B0);
            var low=nextClass(now);
            txt(dc,cx+shift,cy+35,low[0] as String,Graphics.FONT_XTINY,w*65/100,0x808080);
            return;
        }
        var r=(w<h?w:h)/2-12;
        dc.setColor(NAVY,Graphics.COLOR_TRANSPARENT);dc.fillCircle(cx,cy,r);
        dc.setColor(PANEL,Graphics.COLOR_TRANSPARENT);dc.fillCircle(cx,cy,r-8);
        var hex=[point(32,26,w,h),point(68,26,w,h),point(83,50,w,h),point(68,74,w,h),point(32,74,w,h),point(17,50,w,h)];
        dc.setColor(NAVY,Graphics.COLOR_TRANSPARENT);dc.fillPolygon(hex);
        dc.setColor(AMBER,Graphics.COLOR_TRANSPARENT);dc.setPenWidth(2);
        for(var i=0;i<6;i+=1){var a=hex[i] as Array;var b=hex[(i+1)%6] as Array;dc.drawLine(a[0],a[1],b[0],b[1]);}
        dc.drawLine(w*17/100,h*50/100,w*4/100,h*50/100);
        dc.drawLine(w*83/100,h*50/100,w*96/100,h*50/100);
        dc.drawLine(w*32/100,h*26/100,w*18/100,h*15/100);
        dc.drawLine(w*68/100,h*26/100,w*82/100,h*15/100);
        dc.drawLine(w*32/100,h*74/100,w*18/100,h*85/100);
        dc.drawLine(w*68/100,h*74/100,w*82/100,h*85/100);
        dc.setPenWidth(5);dc.setColor(0x28455B,Graphics.COLOR_TRANSPARENT);dc.drawCircle(cx,cy,r-3);
        var battery=System.getSystemStats().battery;
        if(battery>0){dc.setColor(AMBER,Graphics.COLOR_TRANSPARENT);dc.drawArc(cx,cy,r-3,Graphics.ARC_CLOCKWISE,90,90-battery*3.6);}
        dc.setPenWidth(1);
        txt(dc,cx,h*9/100,"BATT "+battery.format("%.0f")+"%",Graphics.FONT_XTINY,w*47/100,Graphics.COLOR_WHITE);
        var info=ActivityMonitor.getInfo();
        txt(dc,cx,h*19/100,"MOVE "+val(info.moveBarLevel),Graphics.FONT_XTINY,w*45/100,AMBER);
        txt(dc,cx,h*32/100,named.month.toString()+" "+now.day,Graphics.FONT_TINY,w*42/100,Graphics.COLOR_WHITE);
        txt(dc,cx,h*50/100,time,Graphics.FONT_LARGE,w*60/100,Graphics.COLOR_WHITE);
        txt(dc,cx,h*59/100,now.sec.format("%02d"),Graphics.FONT_XTINY,w*20/100,BLUE);
        txt(dc,cx,h*65/100,named.day_of_week.toString(),Graphics.FONT_TINY,w*38/100,Graphics.COLOR_WHITE);
        metric(dc,w*19/100,h*33/100,"STEPS",val(info.steps),w*26/100);
        metric(dc,w*81/100,h*33/100,"CAL",val(info.calories),w*26/100);
        var temp="--";var hum="--";
        try{var weather=Weather.getCurrentConditions();if(weather!=null){if(weather.temperature!=null){temp=weather.temperature.toString()+" C";}if(weather.relativeHumidity!=null){hum=weather.relativeHumidity.toString()+"%";}}}catch(e){}
        metric(dc,w*11/100,h*51/100,"TEMP",temp,w*20/100);
        metric(dc,w*89/100,h*51/100,"HUM",hum,w*20/100);
        metric(dc,w*19/100,h*67/100,"FLOORS",val(info.floorsClimbed),w*26/100);
        var hr="--";
        try{var heart=Complications.getComplication(new Complications.Id(Complications.COMPLICATION_TYPE_HEART_RATE));hr=val(heart.value);}catch(e){}
        metric(dc,w*81/100,h*67/100,"HR",hr,w*26/100);
        var next=nextClass(now);
        txt(dc,cx,h*81/100,next[0] as String,Graphics.FONT_TINY,w*60/100,Graphics.COLOR_WHITE);
        txt(dc,cx,h*89/100,next[1] as String,Graphics.FONT_XTINY,w*48/100,BLUE);
    }
}
