import Toybox.Lang;
import Toybox.Graphics;
import Toybox.WatchUi;

// Simple two-operand arithmetic and LC marks calculator. Foreground only.
module QuickMath {
    function calculate(a as Double,b as Double,op as String) as Double? {
        var result=0.0d;
        if(op.equals("+")){result=a+b;}
        else if(op.equals("-")){result=a-b;}
        else if(op.equals("*")){result=a*b;}
        else if(op.equals("/")){if(b==0.0d){return null;}result=a/b;}
        else{return null;}
        // Keep values finite and small enough for a watch display.
        if(result>999999999.0d || result< -999999999.0d){return null;}
        return result;
    }
    function grade(earned as Double,maximum as Double) as Number {
        if(maximum<=0.0d || earned<0.0d || earned>maximum){return 0;}
        // Compare original marks, not the rounded percentage on screen.
        for(var g=1;g<=7;g+=1){
            if(earned*100.0d>=maximum*(100-10*g)){return g;}
        }
        return 8;
    }
    function display(value as Double) as String {
        var text=value.format("%.6f");
        while(text.length()>0 && text.substring(text.length()-1,text.length()).equals("0")){
            text=text.substring(0,text.length()-1);
        }
        if(text.length()>0 && text.substring(text.length()-1,text.length()).equals(".")){text=text.substring(0,text.length()-1);}
        return text.equals("-0")?"0":text;
    }
}
class QuickCalcView extends WatchUi.View {
    private var _marks as Boolean;
    private var _input as String="";
    private var _left as Double=0.0d;
    private var _op as String="";
    private var _result as String="";
    private var _error as String="";
    private var _stage=0;
    private var _w=390;
    private var _h=390;
    private var _step=54;
    private var _radius=23;
    private var _top=130;
    private var _keys as Array=["7","8","9","/","4","5","6","*","1","2","3","-",".","0","=","+"];

    function initialize(marks as Boolean){
        View.initialize();_marks=marks;
        if(marks){_keys=["7","8","9","C","4","5","6","DEL","1","2","3",""," .","0","OK",""];_keys[12]=".";}
    }
    private function keyX(i as Number) as Number {return _w/2-3*_step/2+(i%4)*_step;}
    private function keyY(i as Number) as Number {return _top+(i/4)*_step;}
    private function clear() as Void {_input="";_left=0.0d;_op="";_result="";_error="";_stage=0;}
    private function erase() as Void {
        if(_input.length()>0){_input=_input.substring(0,_input.length()-1);}
        _error="";
    }
    private function append(key as String) as Void {
        if(_result.length()>0 && _op.length()==0){
            if(_marks){clear();}else{_input="";_result="";}
        }
        if(_input.length()>=11){return;}
        if(key.equals(".")){
            if(_input.find(".")!=null){return;}
            if(_input.length()==0){_input="0";}
        }
        if(_input.equals("0") && !key.equals(".")){_input="";}
        _input+=key;_error="";
    }
    private function readNumber() as Double? {
        if(_input.length()==0){return null;}
        return _input.toDouble();
    }
    private function operation(key as String) as Void {
        var value=readNumber();
        if(value==null){
            if(_op.length()>0 && !key.equals("=")){_op=key;}
            return;
        }
        if(_op.length()>0){
            var answer=QuickMath.calculate(_left,value,_op);
            if(answer==null){_error="Invalid result";_input="";_op="";_result="";return;}
            _left=answer;
        }else{_left=value;}
        _result=QuickMath.display(_left);
        if(key.equals("=")){_op="";_input=_result;}
        else{_op=key;_input="";}
        _error="";
    }
    private function marksNext() as Void {
        var value=readNumber();
        if(value==null){_error="Enter marks";return;}
        if(_stage==0){_left=value;_stage=1;_input="";_error="";return;}
        var band=QuickMath.grade(_left,value);
        if(band==0){_error="Check total";return;}
        _result=(_left*100.0d/value).format("%.1f")+"%";
        _error="H"+band+" / O"+band;
        _stage=2;_input="";
    }
    function onUpdate(dc as Graphics.Dc) as Void {
        _w=dc.getWidth();_h=dc.getHeight();
        var size=_w<_h?_w:_h;
        _step=size*14/100;_radius=size*6/100;_top=_h*34/100;
        dc.setColor(Graphics.COLOR_WHITE,Graphics.COLOR_BLACK);dc.clear();
        var title=_marks?(_stage==0?"Marks earned":_stage==1?"Total marks":"LC grade"):"Calculator";
        RoundText.draw(dc,title,_w/2,_h*10/100,_w*72/100,30,Graphics.FONT_XTINY);
        var display=_input.length()>0?_input:_result.length()>0?_result:"0";
        RoundText.draw(dc,display,_w/2,_h*20/100,_w*76/100,42,Graphics.FONT_SMALL);
        var hint=_error.length()>0?_error:_marks?(_stage==1?"Earned: "+QuickMath.display(_left):"Tap OK"):_op.length()>0?_op:"Tap display to clear";
        dc.setColor(0x9CC8FF,Graphics.COLOR_TRANSPARENT);
        RoundText.draw(dc,hint,_w/2,_h*27/100,_w*70/100,28,Graphics.FONT_XTINY);
        for(var i=0;i<16;i+=1){
            var key=_keys[i] as String;
            if(key.length()==0){continue;}
            var x=keyX(i);var y=keyY(i);
            dc.setColor(i%4==3 || key.equals("=")||key.equals("OK")?0x275D8A:0x343B48,Graphics.COLOR_TRANSPARENT);
            dc.fillCircle(x,y,_radius);
            dc.setColor(Graphics.COLOR_WHITE,Graphics.COLOR_TRANSPARENT);
            var font=key.length()>1?Graphics.FONT_XTINY:Graphics.FONT_TINY;
            dc.drawText(x,y,font,key,Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER);
        }
        dc.setColor(Graphics.COLOR_LT_GRAY,Graphics.COLOR_TRANSPARENT);
        RoundText.draw(dc,_marks?"Tap result to reset":"Swipe left to delete",_w/2,_h*88/100,_w*55/100,28,Graphics.FONT_XTINY);
    }
    function tap(x as Number,y as Number) as Void {
        if(y<_h*29/100){clear();WatchUi.requestUpdate();return;}
        for(var i=0;i<16;i+=1){
            var dx=x-keyX(i);var dy=y-keyY(i);
            if(dx*dx+dy*dy>_radius*_radius){continue;}
            var key=_keys[i] as String;
            if(key.length()==0){return;}
            if(key.equals("C")){clear();}
            else if(key.equals("DEL")){erase();}
            else if(_marks && key.equals("OK")){if(_stage==2){clear();}else{marksNext();}}
            else if(!_marks && (key.equals("+")||key.equals("-")||key.equals("*")||key.equals("/")||key.equals("="))){operation(key);}
            else{append(key);}
            WatchUi.requestUpdate();return;
        }
    }
    function deleteDigit() as Void {erase();WatchUi.requestUpdate();}
}
class QuickCalcDelegate extends WatchUi.BehaviorDelegate {
    private var _view as QuickCalcView;
    function initialize(view as QuickCalcView){BehaviorDelegate.initialize();_view=view;}
    function onTap(event as WatchUi.ClickEvent) as Boolean {var xy=event.getCoordinates();_view.tap(xy[0],xy[1]);return true;}
    function onSwipe(event as WatchUi.SwipeEvent) as Boolean {if(event.getDirection()==WatchUi.SWIPE_LEFT){_view.deleteDigit();return true;}return false;}
    function onBack() as Boolean {WatchUi.popView(WatchUi.SLIDE_DOWN);return true;}
}
