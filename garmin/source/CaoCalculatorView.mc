import Toybox.WatchUi;
import Toybox.Graphics;
import Toybox.Lang;

// Fixed live total, direct grade buttons, automatic advance.
// The same CaoPoints module remains the scoring authority.
class CaoCalculatorView extends WatchUi.View {
    private var _grades as Array<Number>=[0,0,0,0,0,0,0,0,0];
    private var _slot as Number=0;
    private var _done=false;
    private var _confirmReset=false;
    private var _hits as Array=[];
    private var _w as Number=390;
    private var _h as Number=390;
    function initialize(){View.initialize();}
    private function x(v as Number) as Number{return v*_w/390;}
    private function y(v as Number) as Number{return v*_h/390;}
    private function name() as String {
        if(_slot==0){return "Mathematics";}
        if(_slot==8){return "LCVP (optional)";}
        return "Subject "+_slot;
    }
    private function button(dc as Graphics.Dc,l as Number,t as Number,w as Number,h as Number,label as String,action as Number,selected as Boolean) as Void{
        var left=x(l);var top=y(t);var width=x(w);var height=y(h);
        dc.setColor(selected?0x285AA4:0x202B39,Graphics.COLOR_TRANSPARENT);
        dc.fillRoundedRectangle(left,top,width,height,7);
        dc.setColor(selected?0xFFFFFF:0xDCE9FA,Graphics.COLOR_TRANSPARENT);
        var font=Graphics.FONT_XTINY;
        var text=label;
        if(dc.getTextWidthInPixels(text,font)>width-4){text=RoundText.ellipsis(dc,text,font,width-4);}
        dc.drawText(left+width/2,top+height/2,font,text,Graphics.TEXT_JUSTIFY_CENTER|Graphics.TEXT_JUSTIFY_VCENTER);
        _hits.add([left,top,width,height,action]);
    }
    function onUpdate(dc as Graphics.Dc) as Void{
        _w=dc.getWidth();_h=dc.getHeight();_hits=[];
        dc.setColor(Graphics.COLOR_WHITE,Graphics.COLOR_BLACK);dc.clear();
        var entered=0;
        for(var i=0;i<9;i+=1){if(_grades[i]!=0){entered+=1;}}
        dc.setColor(0x9CC8FF,Graphics.COLOR_TRANSPARENT);
        RoundText.draw(dc,"CAO POINTS",x(195),y(32),x(165),y(24),Graphics.FONT_XTINY);
        dc.setColor(Graphics.COLOR_WHITE,Graphics.COLOR_TRANSPARENT);
        RoundText.draw(dc,CaoPoints.total(_grades)+" / 625",x(195),y(67),x(248),y(44),Graphics.FONT_MEDIUM);
        dc.setColor(0x9CC8FF,Graphics.COLOR_TRANSPARENT);
        RoundText.draw(dc,(entered<6?entered:6)+"/6 results counted",x(195),y(101),x(245),y(24),Graphics.FONT_XTINY);
        dc.setColor(Graphics.COLOR_WHITE,Graphics.COLOR_TRANSPARENT);
        if(_confirmReset){
            RoundText.draw(dc,"Clear all grades?",x(195),y(185),x(265),y(52),Graphics.FONT_TINY);
            button(dc,82,225,108,42,"Cancel",-5,false);
            button(dc,200,225,108,42,"Reset",-6,true);
            return;
        }
        if(_done){
            RoundText.draw(dc,"Results entered",x(195),y(141),x(280),y(30),Graphics.FONT_TINY);
            var counted=CaoPoints.counted(_grades);
            for(var i=0;i<9;i+=1){
                var col=i%3;var row=i/3;
                var prefix=i==0?"M":i==8?"LCVP":i.toString();
                var grade=_grades[i]==0?"-":i==8?(_grades[i]==17?"D":_grades[i]==18?"M":"P"):CaoPoints.label(_grades[i]);
                button(dc,75+col*82,165+row*43,76,37,prefix+" "+grade,100+i,counted[i]);
            }
            button(dc,105,309,85,34,"Edit",-1,false);
            button(dc,200,309,85,34,"Reset",-4,false);
            return;
        }
        RoundText.draw(dc,name(),x(195),y(135),x(280),y(34),Graphics.FONT_TINY);
        if(_slot==8){
            button(dc,62,171,266,37,"Distinction 66",17,_grades[8]==17);
            button(dc,62,214,266,37,"Merit 46",18,_grades[8]==18);
            button(dc,80,257,230,37,"Pass 28",19,_grades[8]==19);
        }else{
            for(var i=0;i<16;i+=1){
                var col=i%4;var row=i/4;var code=i+1;
                button(dc,61+col*68,155+row*36,64,32,CaoPoints.label(code),code,_grades[_slot]==code);
            }
        }
        button(dc,85,302,70,34,"Back",-1,false);
        button(dc,160,302,70,34,_grades[_slot]==0?"Skip":"Clear",-2,false);
        button(dc,235,302,70,34,"Done",-3,false);
    }
    private function advance() as Void{
        if(_slot>=8){_done=true;}else{_slot+=1;}
    }
    function tap(px as Number,py as Number) as Void{
        for(var i=0;i<_hits.size();i+=1){
            var b=_hits[i] as Array;
            if(px<b[0]||px>=b[0]+b[2]||py<b[1]||py>=b[1]+b[3]){continue;}
            var action=b[4] as Number;
            if(action>=100&&action<=108){_slot=action-100;_done=false;}
            else if(action>0&&CaoPoints.valid(_slot,action)){_grades[_slot]=action;advance();}
            else if(action==-1){if(_done){_done=false;}else if(_slot>0){_slot-=1;}}
            else if(action==-2){_grades[_slot]=0;advance();}
            else if(action==-3){_done=true;}
            else if(action==-4){_confirmReset=true;}
            else if(action==-5){_confirmReset=false;}
            else if(action==-6){_grades=[0,0,0,0,0,0,0,0,0];_slot=0;_done=false;_confirmReset=false;}
            WatchUi.requestUpdate();return;
        }
    }
    function back() as Boolean{
        if(_confirmReset){_confirmReset=false;}
        else if(_done){_done=false;}
        else if(_slot>0){_slot-=1;}
        else{return false;}
        WatchUi.requestUpdate();return true;
    }
    function step(direction as Number) as Void{
        if(_confirmReset){return;}
        if(direction<0){if(_done){_done=false;}else if(_slot>0){_slot-=1;}}
        else if(!_done){advance();}
        WatchUi.requestUpdate();
    }
}
class CaoCalculatorInput extends WatchUi.BehaviorDelegate{
    private var _view as CaoCalculatorView;
    function initialize(view as CaoCalculatorView){BehaviorDelegate.initialize();_view=view;}
    function onTap(e as WatchUi.ClickEvent) as Boolean{
        var xy=e.getCoordinates();_view.tap(xy[0],xy[1]);return true;
    }
    function onSwipe(e as WatchUi.SwipeEvent) as Boolean{
        if(e.getDirection()==WatchUi.SWIPE_LEFT){_view.step(1);return true;}
        if(e.getDirection()==WatchUi.SWIPE_RIGHT){_view.step(-1);return true;}
        return false;
    }
    function onBack() as Boolean{
        if(!_view.back()){WatchUi.popView(WatchUi.SLIDE_DOWN);}
        return true;
    }
}
