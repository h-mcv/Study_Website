import Toybox.WatchUi;
import Toybox.Graphics;
import Toybox.Lang;
import Toybox.Application.Storage;
import Toybox.Time;
import Toybox.Time.Gregorian;

(:glance)
class SimpleStudyGlanceView extends WatchUi.GlanceView {
    function initialize(){GlanceView.initialize();}
    private function fit(dc as Graphics.Dc,text as String,width as Number,font as Graphics.FontType) as String {
        if(dc.getTextWidthInPixels(text,font)<=width){return text;}
        while(text.length()>0&&dc.getTextWidthInPixels(text+"...",font)>width){text=text.substring(0,text.length()-1);}
        return text+"...";
    }
    function onUpdate(dc as Graphics.Dc) as Void {
        var label="Open to sync";var detail="StudyLC";
        var cache=Storage.getValue(WatchCache.isDemo()?"demoClassCache":"classCache");
        if(!WatchCache.isDemo() && (!(cache instanceof Dictionary)||!WatchCache.todayString().equals(cache.get("date")))){cache=OfflineCache.classes(WatchCache.todayString());}
        var now=Gregorian.info(Time.now(),Time.FORMAT_SHORT);
        if(now.day_of_week==1||now.day_of_week==7){label="No class";detail="Weekend";}
        else if(WatchCache.activeToken()==null){label="Not paired";detail="Tap to set up";}
        else if(cache instanceof Dictionary&&WatchCache.todayString().equals(cache.get("date"))&&cache.get("items") instanceof Array){
            var rows=cache.get("items") as Array;
            label=cache.get("truncated")==true?"Open to sync":"No class";detail="Today";
            for(var i=0;i<rows.size();i+=1){
                var row=rows[i] as Dictionary;
                if((row.get("start") as Number)>WatchCache.nowMinutes()){
                    label=row.get("name") as String;
                    detail=row.get("room") instanceof String&&(row.get("room") as String).length()>0?row.get("room") as String:"Next class";
                    break;
                }
            }
        }
        var w=dc.getWidth()-8;var h=dc.getHeight();
        var font=Graphics.FONT_GLANCE;
        var center=Graphics.TEXT_JUSTIFY_LEFT|Graphics.TEXT_JUSTIFY_VCENTER;
        dc.setColor(Graphics.COLOR_WHITE,Graphics.COLOR_TRANSPARENT);
        if(h>=dc.getFontHeight(font)+dc.getFontHeight(Graphics.FONT_XTINY)+4){
            dc.drawText(4,h*34/100,font,fit(dc,label,w,font),center);
            dc.setColor(0x9CC8FF,Graphics.COLOR_TRANSPARENT);
            dc.drawText(4,h*74/100,Graphics.FONT_XTINY,fit(dc,detail,w,Graphics.FONT_XTINY),center);
        }else{dc.drawText(4,h/2,font,fit(dc,label+" "+detail,w,font),center);}
    }
}
