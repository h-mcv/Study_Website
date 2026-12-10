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
            var menu=new CaoCalculatorMenu();
            WatchUi.pushView(menu,new CaoCalculatorDelegate(menu),WatchUi.SLIDE_UP);
        }else if(item.getId()==:calculator || item.getId()==:marks){
            var keypad=new QuickCalcView(item.getId()==:marks);
            WatchUi.pushView(keypad,new QuickCalcDelegate(keypad),WatchUi.SLIDE_UP);
        }else if(item.getId()==:timer){StudyTimerMenu.open();}
    }
}
class CaoCalculatorMenu extends WatchUi.Menu2 {
    private var _grades as Array<Number> = [0,0,0,0,0,0,0,0,0];
    function initialize(){
        Menu2.initialize({:title=>"CAO points"});
        addItem(new WatchUi.MenuItem("0 / 625","Best six results",:total,null));
        for(var i=0;i<9;i+=1){addItem(makeRow(i,false));}
        addItem(new WatchUi.MenuItem("Reset grades","Clear all",:reset,null));
        refresh();
    }
    function slotName(slot as Number) as String {
        if(slot==0){return "Mathematics";}
        if(slot==8){return "LCVP";}
        return "Subject "+slot;
    }
    private function makeRow(slot as Number, selected as Boolean) as WatchUi.MenuItem {
        var grade=_grades[slot];
        var detail=CaoPoints.label(grade);
        if(grade!=0){detail+=": "+CaoPoints.points(slot,grade);detail+=selected?" *":"";}
        return new WatchUi.MenuItem(slotName(slot),detail,slot,null);
    }
    function refresh() as Void {
        var selected=CaoPoints.counted(_grades);
        var entered=0;
        for(var i=0;i<9;i+=1){if(_grades[i]!=0){entered+=1;}}
        var used=entered<6?entered:6;
        updateItem(new WatchUi.MenuItem(CaoPoints.total(_grades)+" / 625",used+"/6 counted",:total,null),0);
        for(var j=0;j<9;j+=1){updateItem(makeRow(j,selected[j]),j+1);}
    }
    function setGrade(slot as Number,code as Number) as Void {
        if(!CaoPoints.valid(slot,code)){return;}
        _grades[slot]=code;
        refresh();
    }
    function reset() as Void {
        _grades=[0,0,0,0,0,0,0,0,0];refresh();
    }
    function chooseGrade(slot as Number) as Void {
        var picker=new WatchUi.Menu2({:title=>slotName(slot)});
        picker.addItem(new WatchUi.MenuItem("Not entered",null,0,null));
        var first=slot==8?17:1;
        var last=slot==8?19:16;
        for(var i=first;i<=last;i+=1){
            picker.addItem(new WatchUi.MenuItem(CaoPoints.label(i),CaoPoints.points(slot,i)+" points",i,null));
        }
        WatchUi.pushView(picker,new CaoGradeDelegate(self,slot),WatchUi.SLIDE_UP);
    }
}
class CaoCalculatorDelegate extends WatchUi.Menu2InputDelegate {
    private var _menu as CaoCalculatorMenu;
    function initialize(menu as CaoCalculatorMenu){Menu2InputDelegate.initialize();_menu=menu;}
    function onSelect(item as WatchUi.MenuItem) as Void {
        var id=item.getId();
        if(id instanceof Number && id>=0 && id<=8){_menu.chooseGrade(id);}
        else if(id==:reset){
            var confirm=new WatchUi.Menu2({:title=>"Reset grades?"});
            confirm.addItem(new WatchUi.MenuItem("Cancel",null,:cancel,null));
            confirm.addItem(new WatchUi.MenuItem("Reset",null,:confirm,null));
            WatchUi.pushView(confirm,new CaoResetDelegate(_menu),WatchUi.SLIDE_UP);
        }
    }
}
class CaoGradeDelegate extends WatchUi.Menu2InputDelegate {
    private var _menu as CaoCalculatorMenu;
    private var _slot as Number;
    function initialize(menu as CaoCalculatorMenu,slot as Number){Menu2InputDelegate.initialize();_menu=menu;_slot=slot;}
    function onSelect(item as WatchUi.MenuItem) as Void {
        var id=item.getId();
        if(id instanceof Number){_menu.setGrade(_slot,id);}
        WatchUi.popView(WatchUi.SLIDE_DOWN);
    }
}
class CaoResetDelegate extends WatchUi.Menu2InputDelegate {
    private var _menu as CaoCalculatorMenu;
    function initialize(menu as CaoCalculatorMenu){Menu2InputDelegate.initialize();_menu=menu;}
    function onSelect(item as WatchUi.MenuItem) as Void {
        if(item.getId()==:confirm){_menu.reset();}
        WatchUi.popView(WatchUi.SLIDE_DOWN);
    }
}
