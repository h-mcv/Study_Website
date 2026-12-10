import Toybox.WatchUi;
import Toybox.Graphics;
import Toybox.Lang;

// Foreground screen; only an explicitly confirmed task completion writes. Grades and homework remain in RAM, not the
// persistent schedule cache. Leaving the view discards the loaded details.
class SubjectBrowserView extends WatchUi.View {
    private var _id as String?;
    private var _token = null;
    private var _active = false;
    private var _pending = false;
    private var _rows as Array = [];
    private var _offset = 0;
    private var _maxOffset = 0;
    private var _title = "Subjects";
    private var _message = "Loading...";
    private var _height = 0;
    private var _rowTop = 90;
    private var _rowHeight = 42;
    private var _visibleCount = 0;
    private var _confirmId as String?;
    private var _saving = false;
    function initialize(id as String?) {
        View.initialize();
        _id = id;
    }
    function onShow() as Void { _active = true; load(); }
    function onHide() as Void {
        _active = false;
        _rows = [];
        _pending = false;
        _token = null;
        _confirmId = null;
        _saving = false;
    }
    function load() as Void {
        if (_pending || !_active) { return; }
        _token = WatchCache.activeToken();
        if (_token == null) { _message = "Pair again"; WatchUi.requestUpdate(); return; }
        _pending = true;
        _rows = [];
        _offset = 0;
        _message = "Loading...";
        if (WatchCache.isDemo()) {
            try {
                var sample = _id == null ? DemoData.directory() : DemoData.subject(_id as String);
                onResponse(sample == null ? 404 : 200, sample);
            } catch (e) {
                _pending = false;
                _rows = [];
                _message = "Demo data error - tap to retry";
                WatchUi.requestUpdate();
            }
            return;
        }
        try {
            SubjectApi.fetch(_token as String, _id, method(:onResponse));
        } catch (e) {
            _pending = false;
            _message = "Offline - tap to retry";
        }
        WatchUi.requestUpdate();
    }
    function onResponse(code as Number, data as Dictionary?) as Void {
        if (!_active || !_pending || _token == null || !_token.equals(WatchCache.activeToken())) { return; }
        _pending = false;
        if (code == 401) {
            WatchCache.clearPairing();
            _message = "Pair again";
        } else if (code != 200 || data == null) {
            _message = "Unavailable - tap to retry";
        } else if (_id == null) {
            _title = "Subjects";
            var subjects = data.get("subjects") as Array?;
            if (subjects != null) {
                for (var i = 0; i < subjects.size(); i += 1) {
                    var s = subjects[i] as Dictionary;
                    _rows.add({"text"=>s.get("name"),"id"=>s.get("id"),"heading"=>true});
                }
            }
            _message = subjects == null ? "Server update needed" : "No subjects";
        } else if (!(data.get("name") instanceof String) || !(data.get("tasks") instanceof Array)) {
            _message = "Update server first";
        } else {
            _title = data.get("name") as String;
            buildDetails(data);
            _message = "No details";
        }
        WatchUi.requestUpdate();
    }
    private function line(text as String, heading as Boolean) as Void {
        _rows.add({"text"=>text,"heading"=>heading});
    }
    private function wrapped(text as String) as Void {
        // Preserve the words of longer tasks over multiple scrollable rows.
        var start = 0;
        while (start < text.length()) {
            var end = start + 24;
            if (end > text.length()) { end = text.length(); }
            if (end < text.length()) {
                var j = end;
                while (j > start + 10 && !text.substring(j-1,j).equals(" ")) { j -= 1; }
                if (j > start + 10) { end = j; }
            }
            line(text.substring(start,end), false);
            start = end;
        }
    }
    private function result(label as String, data as Dictionary?) as Void {
        line(label, true);
        if (data == null) { line("No result recorded", false); return; }
        line(data.get("grade") as String, false);
        wrapped(data.get("name") as String);
        line(data.get("date") as String, false);
    }
    private function buildDetails(data as Dictionary) as Void {
        line("Homework: " + data.get("homeworkCount"), true);
        line("Open tasks: " + data.get("pendingCount"), false);
        line("Overdue: " + data.get("overdueCount"), false);
        result("Last exam", data.get("latestExam") as Dictionary?);
        result("Last test", data.get("latestTest") as Dictionary?);
        line("Next assessment", true);
        var next = data.get("nextAssessment") as Dictionary?;
        if (next != null) {
            wrapped(next.get("name") as String);
            line(next.get("date") as String, false);
            var time = next.get("time") as String;
            if (time.length() > 0) { line(time, false); }
        } else { line("None scheduled", false); }
        line("Pending task details", true);
        var tasks = data.get("tasks") as Array;
        for (var i = 0; i < tasks.size(); i += 1) {
            var task = tasks[i] as Dictionary;
            line((task.get("important") == true ? "! " : "") + task.get("type"), true);
            wrapped(task.get("title") as String);
            var due = task.get("due") as String;
            line(due.length() > 0 ? "Due " + due : "No due date", false);
            if (task.get("minutes") != null) { line(task.get("minutes") + " min", false); }
            var notes = task.get("notes") as String;
            if (notes.length() > 0) { wrapped(notes); }
            if (task.get("canComplete") == true) { _rows.add({"text"=>"Mark done >","heading"=>true,"taskId"=>task.get("id")}); }
        }
        if ((data.get("pendingCount") as Number) > tasks.size()) { line("More tasks on website", false); }
        var performance = data.get("performance") as Dictionary?;
        if (performance != null) {
            line("Performance", true);
            line("Results: " + performance.get("count"), false);
            if (performance.get("average") != null) {
                line("Average " + performance.get("average") + "%", false);
                line("Best " + performance.get("best") + "%", false);
                line("Marked: " + performance.get("percentCount"), false);
            } else { line("No numeric marks", false); }
            if (performance.get("change") != null) { line("Change: " + performance.get("change") + " pp", false); }
            var history = performance.get("recent") as Array;
            for (var k = 0; k < history.size(); k += 1) {
                var h = history[k] as Dictionary;
                wrapped(h.get("date") + " " + h.get("grade"));
                wrapped(h.get("name") as String);
            }
        }
        line("Topics to revise: " + data.get("weakCount"), true);
        var weak = data.get("weakTopics") as Array;
        for (var i = 0; i < weak.size(); i += 1) { wrapped(weak[i] as String); }
    }
    function scroll(direction as Number) as Void {
        _confirmId = null;
        _offset += direction * 3;
        if (_offset < 0) { _offset = 0; }
        if (_offset > _maxOffset) { _offset = _maxOffset; }
        WatchUi.requestUpdate();
    }
    function tap(y as Number) as Void {
        if (_rows.size() == 0) { load(); return; }
        if (_saving || y < _rowTop || y >= _rowTop+_visibleCount*_rowHeight) { return; }
        var index = _offset + (y-_rowTop)/_rowHeight;
        if (index >= _rows.size() || index < 0) { return; }
        var row = _rows[index] as Dictionary;
        var taskId = row.get("taskId") as String?;
        if (_id != null && taskId != null) {
            if (_confirmId != null && _confirmId.equals(taskId)) { submitTask(taskId); }
            else { _confirmId = taskId; WatchUi.requestUpdate(); }
            return;
        }
        _confirmId = null;
        var id = row.get("id") as String?;
        if (id != null) {
            var view = new SubjectBrowserView(id);
            WatchUi.pushView(view,new SubjectBrowserDelegate(view),WatchUi.SLIDE_UP);
        }
    }
    private function submitTask(taskId as String) as Void {
        if (_saving || _id == null || _token == null || !_token.equals(WatchCache.activeToken())) { return; }
        _saving = true;
        _confirmId = null;
        _message = "Saving...";
        if (WatchCache.isDemo()) {
            try {
                var ok = DemoData.complete(_id as String, taskId);
                onTaskSaved(ok ? 200 : 404, {"completed"=>ok});
            } catch (e) {
                _saving = false;
                _message = "Save failed - retry";
                WatchUi.requestUpdate();
            }
            return;
        }
        try { SubjectApi.complete(_token as String,_id as String,taskId,method(:onTaskSaved)); }
        catch(e) { _saving=false; _message="Save failed - retry"; }
        WatchUi.requestUpdate();
    }
    function onTaskSaved(code as Number, data as Dictionary?) as Void {
        if (!_active || !_saving || _token == null || !_token.equals(WatchCache.activeToken())) { return; }
        _saving=false;
        if(code==200 && data!=null && data.get("completed")==true){ load(); return; }
        if(code==401){WatchCache.clearPairing();_rows=[];_message="Pair again";}
        else if(code==409){load();return;}
        else {_message="Not saved - retry";}
        WatchUi.requestUpdate();
    }
    private function fitted(dc as Graphics.Dc, text as String, font as Graphics.FontType, width as Number) as String {
        while (text.length() > 1 && dc.getTextWidthInPixels(text,font)>width) { text=text.substring(0,text.length()-1); }
        return text;
    }
    function onUpdate(dc as Graphics.Dc) as Void {
        dc.setColor(Graphics.COLOR_WHITE,Graphics.COLOR_BLACK);
        dc.clear();
        var w=dc.getWidth();
        _height=dc.getHeight();
        var center=Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER;
        var titleY=_height*13/100;
        _rowHeight=dc.getFontHeight(Graphics.FONT_TINY)+12;
        _rowTop=titleY+dc.getFontHeight(Graphics.FONT_TINY)/2+14;
        dc.drawText(w/2,titleY,Graphics.FONT_TINY,fitted(dc,_title,Graphics.FONT_TINY,w*65/100),center);
        var count=(_height-60-_rowTop)/_rowHeight;
        if (count < 1) { count=1; }
        _visibleCount=count;
        _maxOffset=_rows.size()-count;
        if (_maxOffset<0) { _maxOffset=0; }
        if (_offset>_maxOffset) { _offset=_maxOffset; }
        if (_rows.size()==0) {
            dc.drawText(w/2,_height/2,Graphics.FONT_TINY,fitted(dc,_message,Graphics.FONT_TINY,w-35),Graphics.TEXT_JUSTIFY_CENTER);
            return;
        }
        for(var i=0;i<count && i+_offset<_rows.size();i+=1){
            var row=_rows[i+_offset] as Dictionary;
            var text=row.get("text") as String;
            if (_confirmId != null && _confirmId.equals(row.get("taskId"))) { text="Tap again to confirm"; }
            dc.setColor(row.get("heading")==true ? 0x9CC8FF : Graphics.COLOR_WHITE,Graphics.COLOR_TRANSPARENT);
            var y=_rowTop+i*_rowHeight;
            if(row.get("id")!=null || row.get("taskId")!=null){
                dc.setColor(0x273342,Graphics.COLOR_TRANSPARENT);dc.fillRoundedRectangle(w*16/100,y+2,w*68/100,_rowHeight-4,9);
                dc.setColor(0xB4D4FF,Graphics.COLOR_TRANSPARENT);
            }
            dc.drawText(w/2,y+_rowHeight/2,Graphics.FONT_TINY,fitted(dc,text,Graphics.FONT_TINY,w*64/100),center);
        }
        dc.setColor(Graphics.COLOR_LT_GRAY,Graphics.COLOR_TRANSPARENT);
        dc.drawText(w/2,_height-39,Graphics.FONT_XTINY,(_saving ? "Saving..." : _message.equals("Not saved - retry") || _message.equals("Save failed - retry") ? _message : (_offset+1)+" / "+_rows.size()),Graphics.TEXT_JUSTIFY_CENTER);
    }
}
class SubjectBrowserDelegate extends WatchUi.BehaviorDelegate {
    private var _view as SubjectBrowserView;
    function initialize(view as SubjectBrowserView) { BehaviorDelegate.initialize(); _view=view; }
    function onTap(evt as WatchUi.ClickEvent) as Boolean { _view.tap(evt.getCoordinates()[1]); return true; }
    function onSwipe(evt as WatchUi.SwipeEvent) as Boolean {
        if(evt.getDirection()==WatchUi.SWIPE_UP){_view.scroll(1);return true;}
        if(evt.getDirection()==WatchUi.SWIPE_DOWN){_view.scroll(-1);return true;}
        return false;
    }
    function onBack() as Boolean { WatchUi.popView(WatchUi.SLIDE_DOWN); return true; }
}
