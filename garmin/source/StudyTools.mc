import Toybox.WatchUi;
import Toybox.Lang;

// Foreground-only tools. No networking or new permissions.
module StudyTools {
    function open() as Void {
        var menu=new WatchUi.Menu2({:title=>"Tools"});
        menu.addItem(new WatchUi.MenuItem("CAO points","Offline",:cao,null));
        menu.addItem(new WatchUi.MenuItem("Calculator",null,:calculator,null));
        menu.addItem(new WatchUi.MenuItem("Marks to grade",null,:marks,null));
        menu.addItem(new WatchUi.MenuItem("Study timer",null,:timer,null));
        WatchUi.pushView(menu,new StudyToolsDelegate(),WatchUi.SLIDE_UP);
    }
}
class StudyToolsDelegate extends WatchUi.Menu2InputDelegate {
    function initialize(){Menu2InputDelegate.initialize();}
    function onSelect(item as WatchUi.MenuItem) as Void {
        if(item.getId()==:cao){
            var view=new CaoCalculatorView();
            WatchUi.pushView(view,new CaoCalculatorInput(view),WatchUi.SLIDE_UP);
        }else if(item.getId()==:calculator || item.getId()==:marks){
            var keypad=new QuickCalcView(item.getId()==:marks);
            WatchUi.pushView(keypad,new QuickCalcDelegate(keypad),WatchUi.SLIDE_UP);
        }else if(item.getId()==:timer){StudyTimerMenu.open();}
    }
}
