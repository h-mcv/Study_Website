import Toybox.Lang;
import Toybox.WatchUi;
import Toybox.Graphics;
import Toybox.Timer;
import Toybox.Time;

// Session-only countdown/stopwatch. No background service or alarm promise.
// Absolute time is used rather than counting UI refreshes.
module StudyTimerMenu {
    function open() as Void {
        var menu=new WatchUi.Menu2({:title=>"Study timer"});
        menu.addItem(new WatchUi.MenuItem("25 min","Focus",25,null));
        menu.addItem(new WatchUi.MenuItem("5 min","Break",5,null));
        menu.addItem(new WatchUi.MenuItem("15 min",null,15,null));
        menu.addItem(new WatchUi.MenuItem("45 min",null,45,null));
        menu.addItem(new WatchUi.MenuItem("60 min",null,60,null));
        menu.addItem(new WatchUi.MenuItem("Stopwatch",null,0,null));
        WatchUi.pushView(menu,new StudyTimerMenuDelegate(),WatchUi.SLIDE_UP);
    }
}
class StudyTimerMenuDelegate extends WatchUi.Menu2InputDelegate {
    function initialize(){Menu2InputDelegate.initialize();}
    function onSelect(item as WatchUi.MenuItem) as Void {
        var id=item.getId();
        if(id instanceof Number){var view=new StudyTimerView(id);WatchUi.pushView(view,new StudyTimerDelegate(view),WatchUi.SLIDE_UP);}
    }
}
class StudyTimerView extends WatchUi.View {
    private var _duration as Number;
    private var _elapsed as Number=0;
    private var _started as Number=0;
    private var _running=false;
    private var _tick as Timer.Timer?;
    private var _h=390;
    private var _w=390;
    function initialize(minutes as Number){View.initialize();_duration=minutes*60;}
    function onShow() as Void {
        _tick=new Timer.Timer();
        _tick.start(method(:updateTime),1000,true);
        updateTime();
    }
    function onHide() as Void {
        if(_tick!=null){_tick.stop();_tick=null;}
    }
    private function elapsed() as Number {
        var value=_elapsed;
        if(_running){var delta=Time.now().value()-_started;if(delta>0){value+=delta;}}
        return value;
    }
    function updateTime() as Void {
        if(_duration>0 && elapsed()>=_duration){_elapsed=_duration;_running=false;}
        WatchUi.requestUpdate();
    }
    function tap(x as Number,y as Number) as Void {
        if(x<_w*20/100 || x>_w*80/100){return;}
        if(y>=_h*62/100 && y<=_h*75/100){
            if(_running){_elapsed=elapsed();_running=false;}
            else{if(_duration>0 && _elapsed>=_duration){_elapsed=0;}_started=Time.now().value();_running=true;}
        }else if(y>=_h*77/100 && y<=_h*88/100){
            _running=false;_elapsed=0;
        }
        updateTime();
    }
    function onUpdate(dc as Graphics.Dc) as Void {
        _w=dc.getWidth();_h=dc.getHeight();
        var e=elapsed();var remaining=_duration>0?_duration-e:e;
        if(remaining<0){remaining=0;}
        var minutes=remaining/60;var seconds=remaining%60;
        var clock=minutes.format("%02d")+":"+seconds.format("%02d");
        dc.setColor(Graphics.COLOR_WHITE,Graphics.COLOR_BLACK);dc.clear();
        RoundText.draw(dc,_duration==0?"Stopwatch":"Study timer",_w/2,_h*15/100,_w*70/100,36,Graphics.FONT_TINY);
        RoundText.draw(dc,clock,_w/2,_h*40/100,_w*78/100,84,Graphics.FONT_LARGE);
        dc.setColor(0x9CC8FF,Graphics.COLOR_TRANSPARENT);
        RoundText.draw(dc,_duration>0 && remaining==0?"Time's up":_running?"Running":e>0?"Paused":"Ready",_w/2,_h*54/100,_w*72/100,36,Graphics.FONT_TINY);
        dc.setColor(0x275D8A,Graphics.COLOR_TRANSPARENT);
        dc.fillRoundedRectangle(_w*22/100,_h*62/100,_w*56/100,_h*13/100,12);
        dc.setColor(Graphics.COLOR_WHITE,Graphics.COLOR_TRANSPARENT);
        RoundText.draw(dc,_running?"Pause":_duration>0&&remaining==0?"Restart":e>0?"Resume":"Start",_w/2,_h*68/100,_w*51/100,42,Graphics.FONT_TINY);
        RoundText.draw(dc,"Reset",_w/2,_h*82/100,_w*50/100,32,Graphics.FONT_TINY);
    }
}
class StudyTimerDelegate extends WatchUi.BehaviorDelegate {
    private var _view as StudyTimerView;
    function initialize(view as StudyTimerView){BehaviorDelegate.initialize();_view=view;}
    function onTap(event as WatchUi.ClickEvent) as Boolean {var xy=event.getCoordinates();_view.tap(xy[0],xy[1]);return true;}
    function onBack() as Boolean {WatchUi.popView(WatchUi.SLIDE_DOWN);return true;}
}
