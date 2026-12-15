import Toybox.WatchUi;
import Toybox.Graphics;
import Toybox.Lang;
import Toybox.Application.Storage;
import Toybox.Communications;

module WatchMenu {
    function open(parent as SimpleStudyWidgetView) as Void {
        var menu=new WatchUi.Menu2({:title=>"Menu"});
        menu.addItem(new WatchUi.MenuItem("Subjects","Tasks / grades",:subjects,null));
        menu.addItem(new WatchUi.MenuItem("Previous day",null,:previous,null));
        menu.addItem(new WatchUi.MenuItem("Next day",null,:next,null));
        menu.addItem(new WatchUi.MenuItem("Today",null,:today,null));
        menu.addItem(new WatchUi.MenuItem("Reminders",null,:reminders,null));
        menu.addItem(new WatchUi.MenuItem("Tools","Offline tools",:tools,null));
        menu.addItem(new WatchUi.MenuItem("Offline download","Week + subjects",:offline,null));
        menu.addItem(new WatchUi.MenuItem("Sync watch face","Send class data",:faceSync,null));
        menu.addItem(new WatchUi.MenuItem("Pair account",null,:pair,null));
        menu.addItem(new WatchUi.MenuItem(WatchCache.isDemo()?"Exit demo":"Demo account","Sample data",:demo,null));
        WatchUi.pushView(menu,new WatchMenuDelegate(parent),WatchUi.SLIDE_UP);
    }
}
class WatchMenuDelegate extends WatchUi.Menu2InputDelegate {
    private var _parent as SimpleStudyWidgetView;
    function initialize(parent as SimpleStudyWidgetView){Menu2InputDelegate.initialize();_parent=parent;}
    function onSelect(item as WatchUi.MenuItem) as Void {
        var id=item.getId();
        if(id==:subjects){var v=new SubjectBrowserView(null);WatchUi.pushView(v,new SubjectBrowserDelegate(v),WatchUi.SLIDE_UP);}
        else if(id==:reminders){var r=new ReminderView();WatchUi.pushView(r,new ReminderDelegate(r),WatchUi.SLIDE_UP);}
        else if(id==:tools){StudyTools.open();}
        else if(id==:offline){WatchUi.pushView(new OfflineDownloadView(),new OfflineDownloadDelegate(),WatchUi.SLIDE_UP);}
        else if(id==:faceSync){var status=ScheduleStore.syncFace();var v=new FaceSyncView(status);WatchUi.pushView(v,new FaceSyncDelegate(v),WatchUi.SLIDE_UP);}
        else if(id==:pair){var p=new PairCodeView();WatchUi.pushView(p,new PairCodeDelegate(p),WatchUi.SLIDE_UP);}
        else if(id==:demo){if(WatchCache.isDemo()){ScheduleStore.leaveDemo();}else{ScheduleStore.enterDemo();}WatchUi.popView(WatchUi.SLIDE_DOWN);}
        else{if(id==:previous){_parent.changeDay(-1);}else if(id==:next){_parent.changeDay(1);}else{_parent.resetDay();}WatchUi.popView(WatchUi.SLIDE_DOWN);}
    }
}
class ReminderView extends WatchUi.View {
    private var _rows as Array=[];
    private var _status="Loading...";
    private var _offset=0;
    private var _active=false;
    private var _token=null;
    function initialize(){View.initialize();}
    function onShow() as Void {
        _active=true;_token=WatchCache.activeToken();
        if(WatchCache.isDemo()){_rows=DemoData.reminders(WatchCache.todayString());_status="No reminders today";WatchUi.requestUpdate();return;}
        if(_token==null){_status="Pair again";return;}
        try{Communications.makeWebRequest(ApiClient.API_BASE+"/watch-schedule",{"date"=>WatchCache.todayString(),"view"=>"reminders"},{:method=>Communications.HTTP_REQUEST_METHOD_GET,:headers=>{"Authorization"=>"Bearer "+_token},:responseType=>Communications.HTTP_RESPONSE_CONTENT_TYPE_JSON},method(:onResponse));}
        catch(e){_status="Offline";}
    }
    function onHide() as Void {_active=false;_rows=[];}
    function onResponse(code as Number,data as Dictionary?) as Void {
        if(!_active||_token==null||!_token.equals(WatchCache.activeToken())){return;}
        if(code==200&&data!=null&&data.get("reminders") instanceof Array){_rows=data.get("reminders") as Array;_status="No reminders today";}
        else{_status="Unavailable";}
        WatchUi.requestUpdate();
    }
    function scroll(step as Number) as Void {_offset+=step;if(_offset<0){_offset=0;}var max=_rows.size()-1;if(max<0){max=0;}if(_offset>max){_offset=max;}WatchUi.requestUpdate();}
    function onUpdate(dc as Graphics.Dc) as Void {
        dc.setColor(Graphics.COLOR_WHITE,Graphics.COLOR_BLACK);dc.clear();var w=dc.getWidth();
        var h=dc.getHeight();
        RoundText.draw(dc,"Reminders",w/2,h*15/100,w*65/100,42,Graphics.FONT_TINY);
        if(_rows.size()==0){RoundText.draw(dc,_status,w/2,h/2,w*82/100,90,Graphics.FONT_TINY);return;}
        // One large reminder per screen leaves room for several wrapped lines.
        var r=_rows[_offset] as Dictionary;
        RoundText.draw(dc,r.get("time") as String,w/2,h*30/100,w*65/100,34,Graphics.FONT_XTINY);
        RoundText.draw(dc,r.get("text") as String,w/2,h*53/100,w*82/100,h*32/100,Graphics.FONT_TINY);
        RoundText.draw(dc,(_offset+1)+" / "+_rows.size(),w/2,h*83/100,w*55/100,30,Graphics.FONT_XTINY);
    }
}
class ReminderDelegate extends WatchUi.BehaviorDelegate {
    private var _v as ReminderView;
    function initialize(v as ReminderView){BehaviorDelegate.initialize();_v=v;}
    function onSwipe(e as WatchUi.SwipeEvent) as Boolean {if(e.getDirection()==WatchUi.SWIPE_UP){_v.scroll(1);return true;}if(e.getDirection()==WatchUi.SWIPE_DOWN){_v.scroll(-1);return true;}return false;}
    function onBack() as Boolean {WatchUi.popView(WatchUi.SLIDE_DOWN);return true;}
}

class FaceSyncView extends WatchUi.View {
    private var _status as String;
    function initialize(status as String){View.initialize();_status=status;}
    function onUpdate(dc as Graphics.Dc) as Void {
        dc.setColor(Graphics.COLOR_WHITE,Graphics.COLOR_BLACK);dc.clear();
        var w=dc.getWidth();var h=dc.getHeight();
        var latest=Storage.getValue("facePublishStatus");
        var status=latest instanceof String&&ScheduleStore.hasToken()?latest:_status;
        RoundText.draw(dc,"Watch face sync",w/2,h*23/100,w*80/100,55,Graphics.FONT_TINY);
        if(!WatchCache.isDemo() && !ScheduleStore.status.equals("") && !ScheduleStore.status.equals("More events on website")){status=status+"\n"+ScheduleStore.status;}
        RoundText.draw(dc,status,w/2,h*47/100,w*85/100,105,Graphics.FONT_TINY);
        RoundText.draw(dc,"Tap to refresh. Sent is not proof of receipt.",w/2,h*74/100,w*78/100,70,Graphics.FONT_XTINY);
    }
}
class FaceSyncDelegate extends WatchUi.BehaviorDelegate {
    private var _v as FaceSyncView;
    function initialize(v as FaceSyncView){BehaviorDelegate.initialize();_v=v;}
    function onBack() as Boolean{WatchUi.popView(WatchUi.SLIDE_DOWN);return true;}
    function onTap(e as WatchUi.ClickEvent) as Boolean{ScheduleStore.syncFace();WatchUi.requestUpdate();return true;}
}
