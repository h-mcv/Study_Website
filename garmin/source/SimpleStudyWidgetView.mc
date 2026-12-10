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

    private const TILE_HEIGHT = 64;
    private const TILE_GAP = 6;
    private const SWIPE_STEP = 70;

    private var _scrollOffset as Number = 0;
    private var _visibleItems as Array = [];
    private var _dayOffset = 0;
    private var _dayItems as Array?;
    private var _dayItemsDate as String?;
    private var _screenWidth = 390;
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
        ScheduleStore.requestRefresh();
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
        if(y>=30 && y<58 && x<_screenWidth/2-62){return -1;}
        if(y>=30 && y<58 && x>_screenWidth/2+62){return 1;}
        return 0;
    }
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
        _dayItems=null; _dayItemsDate=null; _scrollOffset=0; _visibleItems=[];
        if(_dayOffset==0){ScheduleStore.requestRefresh();}else{fetchDay();}
        WatchUi.requestUpdate();
    }
    function resetDay() as Void { changeDay(-_dayOffset); }
    function refreshSelected() as Void { if(_dayOffset==0){ScheduleStore.requestRefresh();}else{fetchDay();} }
    function fetchDay() as Void {
        if(_dayPending||_dayOffset==0){return;}
        _dayToken=Storage.getValue("watchToken");
        if(_dayToken==null){return;}
        _dayRequested=selectedDate(); _dayPending=true; _dayStatus="Loading...";
        try{ApiClient.fetchSchedule(_dayToken as String,_dayRequested as String,method(:onDayResponse));}
        catch(e){_dayPending=false;_dayStatus="Offline - tap to retry";}
    }
    function onDayResponse(code as Number,data as Dictionary?) as Void {
        _dayPending=false;
        if(_dayToken==null||!_dayToken.equals(Storage.getValue("watchToken"))){return;}
        if(code==401){WatchCache.clearPairing();_dayItems=null;}
        else if(_dayOffset!=0 && !selectedDate().equals(_dayRequested)){fetchDay();}
        else if(_dayOffset!=0 && code==200 && data!=null && selectedDate().equals(data.get("date")) && data.get("items") instanceof Array){_dayItems=data.get("items") as Array;_dayItemsDate=selectedDate();_dayStatus="";}
        else{_dayStatus="Offline - tap to retry";}
        WatchUi.requestUpdate();
    }
    function onRefreshTick() as Void {
        ScheduleStore.requestRefresh();
        if(_dayOffset!=0 && !selectedDate().equals(_dayItemsDate)){fetchDay();}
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
        _visibleItems = [];
        if (!ScheduleStore.hasToken()) {
            drawMessage(dc, ScheduleStore.status.equals("") ? "Not paired\nTap to enter code" : ScheduleStore.status + "\nTap to retry");
            dc.setColor(0x9CC8FF, Graphics.COLOR_TRANSPARENT);
            dc.drawText(dc.getWidth()/2, dc.getHeight()*7/10, Graphics.FONT_TINY, "Tools (offline) >", Graphics.TEXT_JUSTIFY_CENTER);
            return;
        }

        var items = _dayOffset==0 ? ScheduleStore.cachedItems() : selectedDate().equals(_dayItemsDate) ? _dayItems : null;
        drawSubjectsHeader(dc);
        if (items == null) {
            drawMessage(dc, _dayOffset==0 ? "No schedule cached\nTap to sync" : _dayStatus);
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
            if (_dayOffset!=0 || (candidate.get("end") as Number) > nowMin || (candidate.get("start") as Number) < 0) { upcoming.add(candidate); }
        }
        items = upcoming;
        _visibleItems = upcoming;
        if (items.size() == 0) { drawMessage(dc, "All done for today"); return; }
        var width = dc.getWidth();
        var height = dc.getHeight();
        // Clamp scroll so it can't run past the last tile.
        var maxOffset = ((items.size()) * (TILE_HEIGHT + TILE_GAP)) - height + TILE_GAP + 70;
        if (maxOffset < 0) {
            maxOffset = 0;
        }
        // Keep scroll positions aligned to a complete row under the header.
        maxOffset = ((maxOffset + TILE_HEIGHT + TILE_GAP - 1) / (TILE_HEIGHT + TILE_GAP)) * (TILE_HEIGHT + TILE_GAP);
        if (_scrollOffset > maxOffset) {
            _scrollOffset = maxOffset;
        }

        var y = 70 - _scrollOffset;
        for (var i = 0; i < items.size(); i += 1) {
            if (y >= 70 && y <= height) {
                drawTile(dc, items[i] as Dictionary, y, width, nowMin);
            }
            y += TILE_HEIGHT + TILE_GAP;
        }
        drawSubjectsHeader(dc);
    }

    function tappedSubject(y as Number) as String? {
        if (y < 70) { return null; }
        var row = y - 70 + _scrollOffset;
        var i = row / (TILE_HEIGHT + TILE_GAP);
        if (i < 0 || i >= _visibleItems.size() || row % (TILE_HEIGHT + TILE_GAP) >= TILE_HEIGHT) { return null; }
        var item = _visibleItems[i] as Dictionary;
        var id = item.get("subjectId");
        return id instanceof String && id.length() > 0 ? id : null;
    }

    private function drawSubjectsHeader(dc as Graphics.Dc) as Void {
        dc.setColor(Graphics.COLOR_BLACK, Graphics.COLOR_BLACK);
        dc.fillRectangle(0, 0, dc.getWidth(), 70);
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
        var w=dc.getWidth();
        dc.drawText(w/2,36,Graphics.FONT_TINY,_dayOffset==0?"Today":_dayOffset==1?"Tomorrow":_dayOffset==-1?"Yesterday":selectedDate(),Graphics.TEXT_JUSTIFY_CENTER);
        dc.drawText(w/2-82,43,Graphics.FONT_TINY,"<",Graphics.TEXT_JUSTIFY_CENTER);
        dc.drawText(w/2+82,43,Graphics.FONT_TINY,">",Graphics.TEXT_JUSTIFY_CENTER);
        dc.drawText(w/2,58,Graphics.FONT_XTINY,"Menu / Tools",Graphics.TEXT_JUSTIFY_CENTER);
    }

    private function drawTile(dc as Graphics.Dc, item as Dictionary, y as Number, width as Number, nowMin as Number) as Void {
        var color = parseColor(item.get("color") as String?);
        var start = item.get("start") as Number;
        var end = item.get("end") as Number;
        var isCurrent = _dayOffset==0 && start >= 0 && start <= nowMin && nowMin < end;

        dc.setColor(color, Graphics.COLOR_TRANSPARENT);
        dc.fillRoundedRectangle(4, y, width - 8, TILE_HEIGHT, 10);

        if (isCurrent) {
            dc.setPenWidth(3);
            dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
            dc.drawRoundedRectangle(4, y, width - 8, TILE_HEIGHT, 10);
            dc.setPenWidth(1);
        }

        var textColor = contrastColor(color);
        dc.setColor(textColor, Graphics.COLOR_TRANSPARENT);
        var timeLabel = start < 0 ? "Time TBC" : (formatTime(start) + " - " + formatTime(end));
        dc.drawText(16, y + 8, Graphics.FONT_XTINY, timeLabel, Graphics.TEXT_JUSTIFY_LEFT);
        var name = item.get("name") as String;
        while (name.length() > 1 && dc.getTextWidthInPixels(name, Graphics.FONT_TINY) > width - 48) {
            name = name.substring(0, name.length() - 1);
        }
        dc.drawText(width / 2, y + 27, Graphics.FONT_TINY, name, Graphics.TEXT_JUSTIFY_CENTER);
    }

    private function drawMessage(dc as Graphics.Dc, text as String) as Void {
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
        dc.drawText(
            dc.getWidth() / 2, dc.getHeight() / 2, Graphics.FONT_SMALL, text,
            Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER
        );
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
