import Toybox.WatchUi;
import Toybox.Graphics;
import Toybox.Lang;

// Numeric keypad fitted inside the round display. No native text picker,
// keyboard overlays, or storage of partially entered pairing codes.
class PairCodeView extends WatchUi.View {
    private var _code as String = "";
    private var _width as Number = 390;
    private var _height as Number = 390;
    private var _step as Number = 56;
    private var _top as Number = 110;
    private var _radius as Number = 23;

    function initialize() { View.initialize(); }

    private function keyX(col as Number) as Number {
        return _width / 2 + (col - 1) * _step;
    }
    private function keyY(row as Number) as Number {
        return _top + row * _step;
    }

    function onUpdate(dc as Graphics.Dc) as Void {
        _width = dc.getWidth();
        _height = dc.getHeight();
        var size = _width < _height ? _width : _height;
        _step = size * 15 / 100;
        _radius = size * 6 / 100;
        _top = _height / 2 - _step;
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_BLACK);
        dc.clear();
        dc.drawText(_width/2, _height * 10 / 100, Graphics.FONT_TINY,
            "Pairing code", Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER);
        var displayed = _code;
        while (displayed.length() < 8) { displayed += "-"; }
        dc.drawText(_width/2, _height * 19 / 100, Graphics.FONT_SMALL,
            displayed, Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER);
        for (var i = 0; i < 12; i += 1) {
            var col = i % 3;
            var row = i / 3;
            var x = keyX(col);
            var y = keyY(row);
            var label = i < 9 ? (i + 1).toString() : (i == 9 ? "DEL" : (i == 10 ? "0" : "OK"));
            var enabled = (i == 9 ? _code.length() > 0 : (i == 11 ? _code.length() == 8 : _code.length() < 8));
            dc.setColor(enabled ? (i == 11 ? 0x167047 : 0x343B48) : 0x20242A, Graphics.COLOR_TRANSPARENT);
            dc.fillCircle(x, y, _radius);
            dc.setColor(enabled ? Graphics.COLOR_WHITE : 0x777777, Graphics.COLOR_TRANSPARENT);
            dc.drawText(x, y, (i == 9 || i == 11) ? Graphics.FONT_XTINY : Graphics.FONT_SMALL,
                label, Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER);
        }
    }

    function tap(x as Number, y as Number) as Void {
        for (var i = 0; i < 12; i += 1) {
            var dx = x - keyX(i % 3);
            var dy = y - keyY(i / 3);
            if (dx * dx + dy * dy > _radius * _radius) { continue; }
            if (i == 9) {
                if (_code.length() > 0) { _code = _code.substring(0, _code.length() - 1); }
            } else if (i == 11) {
                if (_code.length() == 8) {
                    var submitted = _code;
                    _code = "";
                    WatchUi.popView(WatchUi.SLIDE_DOWN);
                    ScheduleStore.pair(submitted);
                    return;
                }
            } else if (_code.length() < 8) {
                _code += i == 10 ? "0" : (i + 1).toString();
            }
            WatchUi.requestUpdate();
            return;
        }
    }
}

class PairCodeDelegate extends WatchUi.BehaviorDelegate {
    private var _view as PairCodeView;
    function initialize(view as PairCodeView) {
        BehaviorDelegate.initialize();
        _view = view;
    }
    function onTap(event as WatchUi.ClickEvent) as Boolean {
        var xy = event.getCoordinates();
        _view.tap(xy[0], xy[1]);
        return true;
    }
    function onBack() as Boolean {
        WatchUi.popView(WatchUi.SLIDE_DOWN);
        return true;
    }
}
