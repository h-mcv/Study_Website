import Toybox.WatchUi;
import Toybox.Lang;

class SimpleStudyWidgetDelegate extends WatchUi.InputDelegate {

    private var _view as SimpleStudyWidgetView;

    function initialize(view as SimpleStudyWidgetView) {
        WatchUi.InputDelegate.initialize();
        _view = view;
    }

    function onSwipe(swipeEvent as WatchUi.SwipeEvent) as Boolean {
        var dir = swipeEvent.getDirection();
        if (dir == WatchUi.SWIPE_UP) {
            _view.scrollBy(1);
            return true;
        } else if (dir == WatchUi.SWIPE_DOWN) {
            _view.scrollBy(-1);
            return true;
        }
        if(dir==WatchUi.SWIPE_LEFT){_view.changeDay(1);return true;}
        if(dir==WatchUi.SWIPE_RIGHT){_view.changeDay(-1);return true;}
        return false;
    }

    private function openSubject(id as String?) as Void {
        var view = new SubjectBrowserView(id);
        WatchUi.pushView(view, new SubjectBrowserDelegate(view), WatchUi.SLIDE_UP);
    }

    function onTap(clickEvent as WatchUi.ClickEvent) as Boolean {
        if (!ScheduleStore.hasToken()) {
            if (clickEvent.getCoordinates()[1]>=260) {StudyTools.open();return true;}
            if (WatchUi has :TextPicker) {
                WatchUi.pushView(new WatchUi.TextPicker(""), new PairCodeDelegate(), WatchUi.SLIDE_UP);
            } else {
                ScheduleStore.exchangePairingCodeIfNeeded();
            }
        } else {
            var xy = clickEvent.getCoordinates();
            if (xy[1] < 70) {
                var direction=_view.headerDirection(xy[0],xy[1]);
                if(direction!=0){_view.changeDay(direction);return true;}
                var menu = new WatchMenuView(_view);
                WatchUi.pushView(menu,new WatchMenuDelegate(menu),WatchUi.SLIDE_UP);
            }
            else {
                var id = _view.tappedSubject(xy[1]);
                if (id != null) { openSubject(id); }
                else { _view.refreshSelected(); }
            }
        }
        return true;
    }
}

class PairCodeDelegate extends WatchUi.TextPickerDelegate {
    function initialize() { TextPickerDelegate.initialize(); }
    function onTextEntered(text as String, changed as Boolean) as Boolean {
        ScheduleStore.pair(text);
        return true;
    }
    function onCancel() as Boolean { return true; }
}
