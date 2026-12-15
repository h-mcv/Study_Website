import Toybox.WatchUi;
import Toybox.Graphics;
import Toybox.Lang;
import Toybox.Timer;

// Foreground screen; only an explicitly confirmed task completion writes. Grades and homework remain in RAM, not the
// persistent schedule cache. Leaving the view discards the loaded details.
class SubjectBrowserView extends WatchUi.View {
    private var _id as String?;
    private var _token = null;
    private var _active = false;
    private var _pending = false;
    private var _generation = 0;
    private var _loadTimer as Timer.Timer?;
    private var _rows as Array = [];
    private var _displayRows as Array = [];
    private var _layoutWidth = 0;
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
        stopLoadTimer();
        _generation += 1;
        _rows = [];
        _displayRows = [];
        _layoutWidth = 0;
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
        _generation += 1;
        _rows = [];
        _displayRows = [];
        _layoutWidth = 0;
        _offset = 0;
        _message = "Loading...";
        if (WatchCache.isDemo()) {
            try {
                var sample = _id == null ? DemoData.directory() : DemoData.subject(_id as String);
                _pending = false;
                applyResponse(sample == null ? 404 : 200, sample);
            } catch (e) {
                _pending = false;
                _rows = [];
        _layoutWidth = 0;
                _message = "Demo data error - tap to retry";
                WatchUi.requestUpdate();
            }
            return;
        }
        var cached=_id==null?OfflineSubjects.directory():OfflineSubjects.detail(_id as String);
        if(cached!=null && (!OfflineSync.connected()||OfflineSync.running)){
            _pending=false;applyResponse(200,_id==null?cached:cached.get("data") as Dictionary);_title+=" *";return;
        }
        if(!OfflineSync.connected()||OfflineSync.running){_pending=false;_message="Not downloaded. Sync at home";WatchUi.requestUpdate();return;}
        try {
            var request = new SubjectReadRequest(self, _generation);
            _loadTimer = new Timer.Timer();
            _loadTimer.start(method(:onLoadTimeout), 15000, false);
            SubjectApi.fetch(_token as String, _id, request.method(:onResult));
        } catch (e) {
            stopLoadTimer();
            _pending = false;
            if(showSaved()){return;}
            _message = "Offline - tap to retry";
        }
        WatchUi.requestUpdate();
    }
    private function stopLoadTimer() as Void {
        if (_loadTimer != null) { _loadTimer.stop(); _loadTimer = null; }
    }
    function onLoadTimeout() as Void {
        _loadTimer = null;
        if (!_active || !_pending) { return; }
        _pending = false;
        _generation += 1;
        if(showSaved()){return;}
        _message = "No response. Tap to retry";
        WatchUi.requestUpdate();
    }
    function onReadResult(generation as Number, code as Number, payload as Lang.Object?) as Void {
        if (!_active || !_pending || generation != _generation) { return; }
        stopLoadTimer();
        _pending = false;
        if (_token == null || !_token.equals(WatchCache.activeToken())) {
            _message = "Account changed. Tap to retry";
            WatchUi.requestUpdate();
            return;
        }
        try {
            if(code==200 && payload instanceof Dictionary){if(_id==null){OfflineSubjects.saveDirectory(payload);}else{OfflineSubjects.saveDetail(_id as String,payload);}}
            if(code!=200 && code!=401 && showSaved()){return;}
            applyResponse(code, payload instanceof Dictionary ? payload : null);
        } catch (e) {
            _rows = [];
            _displayRows = [];
            _layoutWidth = 0;
            _message = "Data error. Tap to retry";
            WatchUi.requestUpdate();
        }
    }
    private function showSaved() as Boolean {
        var cached=_id==null?OfflineSubjects.directory():OfflineSubjects.detail(_id as String);
        if(cached==null){return false;}
        _rows=[];_layoutWidth=0;
        applyResponse(200,_id==null?cached:cached.get("data") as Dictionary);_title+=" *";WatchUi.requestUpdate();return true;
    }
    private function applyResponse(code as Number, data as Dictionary?) as Void {
        _layoutWidth = 0;
        if (code == 401) {
            WatchCache.clearPairing();
            ClassPublisher.clear();
            _message = "Pair again";
        } else if (code != 200 || data == null) {
            _message = code==200?"Subject data error. Tap to retry":ApiClient.errorMessage(code);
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
        // Keep original text intact; visual rows are measured at render time.
        line(text,false);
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
        _offset += direction * 2;
        if (_offset < 0) { _offset = 0; }
        if (_offset > _maxOffset) { _offset = _maxOffset; }
        WatchUi.requestUpdate();
    }
    function tap(y as Number) as Void {
        if (_rows.size() == 0) { load(); return; }
        if (_saving || y < _rowTop || y >= _rowTop+_visibleCount*_rowHeight) { return; }
        var index = _offset + (y-_rowTop)/_rowHeight;
        if (index >= _displayRows.size() || index < 0) { return; }
        var row = _displayRows[index] as Dictionary;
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
        if(code==401){WatchCache.clearPairing();_rows=[];_layoutWidth=0;_message="Pair again";}
        else if(code==409){load();return;}
        else {_message="Not saved - retry";}
        WatchUi.requestUpdate();
    }
    private function layoutRows(dc as Graphics.Dc, width as Number) as Void {
        if(_layoutWidth==width){return;}
        _layoutWidth=width;
        _displayRows=[];
        for(var i=0;i<_rows.size();i+=1){
            var source=_rows[i] as Dictionary;
            var text=source.get("text") as String;
            var font=Graphics.FONT_TINY;
            if(dc.getTextWidthInPixels(text,font)>width){font=Graphics.FONT_XTINY;}
            var lines=RoundText.lines(dc,text,font,width);
            for(var j=0;j<lines.size();j+=1){
                _displayRows.add({"text"=>lines[j],"font"=>font,"heading"=>source.get("heading"),"id"=>source.get("id"),"taskId"=>source.get("taskId")});
            }
        }
    }
    function onUpdate(dc as Graphics.Dc) as Void {
        dc.setColor(Graphics.COLOR_WHITE,Graphics.COLOR_BLACK);
        dc.clear();
        var w=dc.getWidth();
        _height=dc.getHeight();
        var center=Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER;
        var titleY=_height*16/100;
        var titleHeight=dc.getFontHeight(Graphics.FONT_XTINY)*2+6;
        _rowHeight=dc.getFontHeight(Graphics.FONT_TINY)+10;
        _rowTop=titleY+titleHeight/2+8;
        var bottom=_height*84/100;
        RoundText.draw(dc,_title,w/2,titleY,w*74/100,titleHeight,Graphics.FONT_TINY);
        var count=(bottom-_rowTop)/_rowHeight;
        var rowWidth=w*72/100;
        var firstWidth=RoundText.safeWidth(dc,_rowTop+_rowHeight/2,_rowHeight);
        var lastWidth=RoundText.safeWidth(dc,_rowTop+count*_rowHeight-_rowHeight/2,_rowHeight);
        if(firstWidth-18<rowWidth){rowWidth=firstWidth-18;}
        if(lastWidth-18<rowWidth){rowWidth=lastWidth-18;}
        if(rowWidth<30){rowWidth=30;}
        layoutRows(dc,rowWidth);
        if (count < 1) { count=1; }
        _visibleCount=count;
        _maxOffset=_displayRows.size()-count;
        if (_maxOffset<0) { _maxOffset=0; }
        if (_offset>_maxOffset) { _offset=_maxOffset; }
        if (_rows.size()==0) {
            RoundText.draw(dc,_message,w/2,_height/2,w*86/100,90,Graphics.FONT_TINY);
            return;
        }
        for(var i=0;i<count && i+_offset<_displayRows.size();i+=1){
            var row=_displayRows[i+_offset] as Dictionary;
            var text=row.get("text") as String;
            if (_confirmId != null && _confirmId.equals(row.get("taskId"))) { text="Tap again to confirm"; }
            dc.setColor(row.get("heading")==true ? 0x9CC8FF : Graphics.COLOR_WHITE,Graphics.COLOR_TRANSPARENT);
            var y=_rowTop+i*_rowHeight;
            if(row.get("id")!=null || row.get("taskId")!=null){
                dc.setColor(0x273342,Graphics.COLOR_TRANSPARENT);dc.fillRoundedRectangle((w-rowWidth-12)/2,y+2,rowWidth+12,_rowHeight-4,9);
                dc.setColor(0xB4D4FF,Graphics.COLOR_TRANSPARENT);
            }
            var font=row.get("font") as Graphics.FontType;
            if(_confirmId != null && _confirmId.equals(row.get("taskId"))){font=Graphics.FONT_XTINY;}
            dc.drawText(w/2,y+_rowHeight/2,font,text,center);
        }
        dc.setColor(Graphics.COLOR_LT_GRAY,Graphics.COLOR_TRANSPARENT);
        RoundText.draw(dc,(_saving ? "Saving..." : _message.equals("Not saved - retry") || _message.equals("Save failed - retry") ? _message : (_offset+1)+" / "+_displayRows.size()),w/2,_height*90/100,w*55/100,dc.getFontHeight(Graphics.FONT_XTINY)+4,Graphics.FONT_XTINY);
    }
}
class SubjectReadRequest {
    private var _view as SubjectBrowserView;
    private var _generation as Number;
    function initialize(view as SubjectBrowserView, generation as Number) {
        _view = view; _generation = generation;
    }
    function onResult(code as Number, data as Lang.Object?) as Void {
        _view.onReadResult(_generation, code, data);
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
