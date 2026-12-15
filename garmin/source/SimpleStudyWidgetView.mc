import Toybox.WatchUi;
import Toybox.Graphics;
import Toybox.Lang;
import Toybox.Timer;
import Toybox.Time;
import Toybox.Time.Gregorian;
import Toybox.Application.Storage;

// Full-screen scrollable list: today's current event plus everything still
// to come, styled to echo the website's timetable tiles (a colored block
// per event, its own icon/name/time range, current event outlined). Swipe
// up/down to scroll (SimpleStudyWidgetDelegate); tap to force a refresh.
class SimpleStudyWidgetView extends WatchUi.View {

    private const TILE_HEIGHT = 60;
    private const TILE_GAP = 4;
    private const SWIPE_STEP = 64;

    private var _scrollOffset as Number = 0;
    private var _visibleItems as Array = [];
    private var _dayOffset = 0;
    private var _dayItems as Array?;
    private var _dayItemsDate as String?;
    private var _screenWidth = 390;
    private var _headerHeight = 114;
    private var _contentEnd = 340;
    private var _dateY = 45;
    private var _menuY = 82;
    private var _lastDemo = false;
    private var _dayPending = false;
    private var _dayRequested as String?;
    private var _dayToken = null;
    private var _dayStatus = "";
    private var _refreshTimer as Timer.Timer?;

    function initialize() {
        View.initialize();
    }

    // While the widget is actually on screen we poll at most every two minutes --
    // this is the "live" part; off-screen freshness is the background
    // service's job (ScheduleServiceDelegate, floored at 5 min by the OS).
    function onShow() as Void {
        if(_lastDemo!=WatchCache.isDemo()){_dayOffset=0;_dayItems=null;_dayItemsDate=null;_scrollOffset=0;_lastDemo=WatchCache.isDemo();}
        if(_dayOffset==0){ScheduleStore.requestRefresh();}else{fetchDay();}
        _refreshTimer = new Timer.Timer();
        _refreshTimer.start(method(:onRefreshTick), 120000, true);
    }

    function onHide() as Void {
        if (_refreshTimer != null) {
            _refreshTimer.stop();
            _refreshTimer = null;
        }
    }

    function headerDirection(x as Number, y as Number) as Number {
        if(y>=_dateY-18 && y<_dateY+18 && x<_screenWidth/2-75){return -1;}
        if(y>=_dateY-18 && y<_dateY+18 && x>_screenWidth/2+75){return 1;}
        return 0;
    }
    function headerHeight() as Number { return _headerHeight; }
    function selectedDate() as String {
        // Anchor at local midday to avoid date drift at DST changes.
        var now = Gregorian.info(Time.now(),Time.FORMAT_SHORT);
        var noon = Gregorian.moment({:year=>now.year,:month=>now.month,:day=>now.day,:hour=>12});
        var target = noon.add(new Time.Duration(_dayOffset * 86400));
        var d = Gregorian.info(target,Time.FORMAT_SHORT);
        return d.year.format("%04d")+"-"+d.month.format("%02d")+"-"+d.day.format("%02d");
    }
    function changeDay(step as Number) as Void {
        _dayOffset += step;
        _dayItems=WatchCache.isDemo()?null:WatchCache.savedDay(selectedDate()); _dayItemsDate=_dayItems==null?null:selectedDate(); _scrollOffset=0; _visibleItems=[];
        if(_dayOffset==0){ScheduleStore.requestRefresh();}else{fetchDay();}
        WatchUi.requestUpdate();
    }
    function resetDay() as Void { changeDay(-_dayOffset); }
    function refreshSelected() as Void { if(_dayOffset==0){ScheduleStore.requestRefresh();}else{fetchDay();} }
    function fetchDay() as Void {
        if(_dayPending||_dayOffset==0||WatchCache.isDemo()){return;}
        var cached=WatchCache.savedDay(selectedDate());
        if(cached!=null){_dayItems=cached;_dayItemsDate=selectedDate();}
        if(!OfflineSync.connected()||OfflineSync.running){_dayStatus=cached==null?"Not downloaded. Sync at home":"Saved timetable";WatchUi.requestUpdate();return;}
        _dayToken=WatchCache.activeToken();
        if(_dayToken==null){return;}
        _dayRequested=selectedDate(); _dayPending=true; _dayStatus="Loading...";
        try{ApiClient.fetchSchedule(_dayToken as String,_dayRequested as String,method(:onDayResponse));}
        catch(e){_dayPending=false;_dayStatus="Offline - tap to retry";}
    }
    function onDayResponse(code as Number,data as Dictionary?) as Void {
        _dayPending=false;
        if(_dayToken==null||!_dayToken.equals(WatchCache.activeToken())){return;}
        if(code==401){WatchCache.clearPairing();_dayItems=null;}
        else if(_dayOffset!=0 && !selectedDate().equals(_dayRequested)){fetchDay();}
        else if(_dayOffset!=0 && code==200 && data!=null && selectedDate().equals(data.get("date")) && data.get("items") instanceof Array){_dayItems=data.get("items") as Array;_dayItemsDate=selectedDate();WatchCache.saveOtherDay(_dayItemsDate as String,_dayItems as Array);if(OfflineCache.inWindow(_dayItemsDate as String)){OfflineCache.saveDay(data);}_dayStatus="";}
        else{_dayStatus=code==200?"Schedule data error. Tap to retry":ApiClient.errorMessage(code);}
        WatchUi.requestUpdate();
    }
    function onRefreshTick() as Void {
        ScheduleStore.requestRefresh();
        if(_dayOffset!=0){if(!selectedDate().equals(_dayItemsDate)||!_dayStatus.equals("")){fetchDay();}}
    }

    function scrollBy(direction as Number) as Void {
        _scrollOffset += direction * SWIPE_STEP;
        if (_scrollOffset < 0) {
            _scrollOffset = 0;
        }
        WatchUi.requestUpdate();
    }

    function onUpdate(dc as Graphics.Dc) as Void {
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_BLACK);
        dc.clear();

        _screenWidth=dc.getWidth();
        _dateY=dc.getHeight()*10/100;
        _menuY=dc.getHeight()*18/100;
        _headerHeight=dc.getHeight()*23/100;
        _contentEnd=dc.getHeight()*90/100;
        _visibleItems = [];
        if (!ScheduleStore.hasToken()) {
            drawMessage(dc, ScheduleStore.status.equals("") ? "Not paired\nTap to enter code" : ScheduleStore.status + "\nTap to retry");
            dc.setColor(0x9CC8FF, Graphics.COLOR_TRANSPARENT);
            dc.drawText(dc.getWidth()/2, dc.getHeight()*7/10, Graphics.FONT_TINY, "Tools (offline) >", Graphics.TEXT_JUSTIFY_CENTER);
            return;
        }

        var items = WatchCache.isDemo() ? DemoData.schedule(selectedDate()).get("items") as Array : (_dayOffset==0 ? ScheduleStore.cachedItems() : selectedDate().equals(_dayItemsDate) ? _dayItems : WatchCache.savedDay(selectedDate()));
        drawSubjectsHeader(dc);
        if (items == null) {
            drawMessage(dc, _dayOffset==0 ? (ScheduleStore.status.equals("")?"No schedule cached\nTap to sync":ScheduleStore.status) : _dayStatus);
            return;
        }
        if (items.size() == 0) {
            drawMessage(dc, "Nothing scheduled");
            return;
        }

        var nowMin = ScheduleStore.nowMinutes();
        var upcoming = [];
        for (var n = 0; n < items.size(); n += 1) {
            var candidate = items[n] as Dictionary;
            upcoming.add(candidate);
        }
        items = upcoming;
        _visibleItems = upcoming;
        if (items.size() == 0) { drawMessage(dc, "All done for today"); return; }
        var width = dc.getWidth();
        var height = dc.getHeight();
        // Clamp scroll so it can't run past the last tile.
        var visibleCount=(_contentEnd-_headerHeight+TILE_GAP)/(TILE_HEIGHT+TILE_GAP);
        if(visibleCount<1){visibleCount=1;}
        var maxOffset=(items.size()-visibleCount)*(TILE_HEIGHT+TILE_GAP);
        if (maxOffset < 0) {
            maxOffset = 0;
        }
        // Keep scroll positions aligned to a complete row under the header.
        maxOffset = ((maxOffset + TILE_HEIGHT + TILE_GAP - 1) / (TILE_HEIGHT + TILE_GAP)) * (TILE_HEIGHT + TILE_GAP);
        if (_scrollOffset > maxOffset) {
            _scrollOffset = maxOffset;
        }

        var y = _headerHeight - _scrollOffset;
        for (var i = 0; i < items.size(); i += 1) {
            if (y >= _headerHeight && y+TILE_HEIGHT <= _contentEnd) {
                drawTile(dc, items[i] as Dictionary, y, width, nowMin);
            }
            y += TILE_HEIGHT + TILE_GAP;
        }
        drawSubjectsHeader(dc);
    }

    function tappedSubject(y as Number) as String? {
        if (y < _headerHeight || y >= _contentEnd) { return null; }
        var local = y - _headerHeight;
        if(_headerHeight+(local/(TILE_HEIGHT+TILE_GAP))*(TILE_HEIGHT+TILE_GAP)+TILE_HEIGHT>_contentEnd){return null;}
        var row = local + _scrollOffset;
        var i = row / (TILE_HEIGHT + TILE_GAP);
        if (i < 0 || i >= _visibleItems.size() || row % (TILE_HEIGHT + TILE_GAP) >= TILE_HEIGHT) { return null; }
        var item = _visibleItems[i] as Dictionary;
        var id = item.get("subjectId");
        return id instanceof String && id.length() > 0 ? id : null;
    }

    private function drawSubjectsHeader(dc as Graphics.Dc) as Void {
        dc.setColor(Graphics.COLOR_BLACK, Graphics.COLOR_BLACK);
        dc.fillRectangle(0, 0, dc.getWidth(), _headerHeight);
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
        var w=dc.getWidth();
        var center=Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER;
        var label=_dayOffset==0?"Today":_dayOffset==1?"Tomorrow":_dayOffset==-1?"Yesterday":selectedDate();
        var cached=_dayOffset==0?(!ScheduleStore.status.equals("")&&ScheduleStore.cachedItems()!=null):(!_dayStatus.equals("")&&_dayItems!=null&&selectedDate().equals(_dayItemsDate));
        if(cached){label+="*";}
        RoundText.draw(dc,label,w/2,_dateY,w*36/100,dc.getFontHeight(Graphics.FONT_XTINY)+2,Graphics.FONT_XTINY);
        dc.drawText(w/2-82,_dateY,Graphics.FONT_XTINY,"<",center);
        dc.drawText(w/2+82,_dateY,Graphics.FONT_XTINY,">",center);
        dc.setColor(0x9CC8FF,Graphics.COLOR_TRANSPARENT);
        dc.drawText(w/2,_menuY,Graphics.FONT_XTINY,"Menu",center);
    }

    private function drawTile(dc as Graphics.Dc, item as Dictionary, y as Number, width as Number, nowMin as Number) as Void {
        var color = parseColor(item.get("color") as String?);
        var start = item.get("start") as Number;
        var end = item.get("end") as Number;
        var isCurrent = _dayOffset==0 && start >= 0 && start <= nowMin && nowMin < end;

        dc.setColor(color, Graphics.COLOR_TRANSPARENT);
        var tileWidth=RoundText.safeWidth(dc,y+TILE_HEIGHT/2,TILE_HEIGHT);
        if(tileWidth>width*78/100){tileWidth=width*78/100;}
        var inset=(width-tileWidth)/2;
        dc.fillRoundedRectangle(inset, y, width - 2*inset, TILE_HEIGHT, 10);

        if (isCurrent) {
            dc.setPenWidth(3);
            dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
            dc.drawRoundedRectangle(inset, y, width - 2*inset, TILE_HEIGHT, 10);
            dc.setPenWidth(1);
        }

        var textColor = contrastColor(color);
        dc.setColor(textColor, Graphics.COLOR_TRANSPARENT);
        var timeLabel = start < 0 ? "Time TBC" : (formatTime(start) + " - " + formatTime(end));
        var font=Graphics.FONT_XTINY;
        if(dc.getTextWidthInPixels(timeLabel,font)>tileWidth-12 && start>=0){timeLabel=formatTime(start);}
        RoundText.draw(dc,timeLabel,width/2,y+15,tileWidth-12,28,font);
        var name=item.get("name") as String;
        RoundText.draw(dc,name,width/2,y+43,tileWidth-12,30,font);
    }

    private function drawMessage(dc as Graphics.Dc, text as String) as Void {
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
        RoundText.draw(dc,text,dc.getWidth()/2,dc.getHeight()/2,dc.getWidth()*82/100,96,Graphics.FONT_TINY);
    }

    private function formatTime(mins as Number) as String {
        var h = (mins / 60) % 24;
        var m = mins % 60;
        if (mins == 1440) { return "24:00"; }
        return h.format("%02d") + ":" + m.format("%02d");
    }

    private function parseColor(hex as String?) as Number {
        if (hex == null || hex.length() < 7) {
            return Graphics.COLOR_DK_GRAY;
        }
        var r = hex.substring(1, 3).toNumberWithBase(16);
        var g = hex.substring(3, 5).toNumberWithBase(16);
        var b = hex.substring(5, 7).toNumberWithBase(16);
        return (r << 16) | (g << 8) | b;
    }

    private function contrastColor(color as Number) as Number {
        var r = (color >> 16) & 0xFF;
        var g = (color >> 8) & 0xFF;
        var b = color & 0xFF;
        var luminance = (0.299 * r) + (0.587 * g) + (0.114 * b);
        return luminance > 140 ? Graphics.COLOR_BLACK : Graphics.COLOR_WHITE;
    }
}
