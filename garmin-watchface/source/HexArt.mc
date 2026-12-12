import Toybox.Graphics;
import Toybox.Lang;
import Toybox.Math;

// Reference geometry is measured on the 390x390 native Venu 3S display.
// Small text uses measured scalable fonts; the clock uses original smooth
// chamfered vector outlines. No enlarged dot-matrix lettering.
class HexArt {
    private var _dc as Graphics.Dc;
    private var _size as Number;
    private var _ox as Number;
    private var _oy as Number;
    private const NAVY=0x061820;
    private const PANEL=0x0C273A;
    private const DARK=0x071B25;
    private const ORANGE=0xFFA014;
    private const LINE=0xBB761A;
    private const BLUE=0x00A9EA;
    private const DIGITS={
        "0"=>[24,[[[5,0],[19,0],[24,5],[24,51],[19,56],[5,56],[0,51],[0,5]]],[[[8,9],[16,9],[16,47],[8,47]]]],
        "1"=>[17,[[[0,6],[7,0],[17,0],[17,56],[8,56],[8,10],[0,10]]],[]],
        "2"=>[24,[[[5,0],[19,0],[24,5],[24,25],[8,41],[8,47],[24,47],[24,56],[0,56],[0,37],[16,20],[16,9],[8,9],[8,18],[0,18],[0,5]]],[]],
        "3"=>[24,[[[5,0],[19,0],[24,5],[24,23],[20,28],[24,33],[24,51],[19,56],[5,56],[0,51],[0,40],[8,40],[8,47],[16,47],[16,33],[8,33],[8,24],[16,24],[16,9],[8,9],[8,16],[0,16],[0,5]]],[]],
        "4"=>[24,[[[0,0],[8,0],[8,26],[16,26],[16,0],[24,0],[24,56],[16,56],[16,35],[0,35]]],[]],
        "5"=>[24,[[[0,0],[24,0],[24,9],[8,9],[8,23],[19,23],[24,28],[24,51],[19,56],[5,56],[0,51],[0,40],[8,40],[8,47],[16,47],[16,32],[0,32]]],[]],
        "6"=>[24,[[[5,0],[19,0],[24,5],[24,16],[16,16],[16,9],[8,9],[8,23],[19,23],[24,28],[24,51],[19,56],[5,56],[0,51],[0,5]]],[[[8,32],[16,32],[16,47],[8,47]]]],
        "7"=>[24,[[[0,0],[24,0],[24,9],[12,56],[3,56],[15,9],[0,9]]],[]],
        "8"=>[24,[[[5,0],[19,0],[24,5],[24,22],[19,28],[24,34],[24,51],[19,56],[5,56],[0,51],[0,34],[5,28],[0,22],[0,5]]],[[[8,9],[16,9],[16,23],[8,23]],[[8,33],[16,33],[16,47],[8,47]]]],
        "9"=>[24,[[[5,0],[19,0],[24,5],[24,51],[19,56],[5,56],[0,51],[0,40],[8,40],[8,47],[16,47],[16,33],[5,33],[0,28],[0,5]]],[[[8,9],[16,9],[16,24],[8,24]]]],
        ":"=>[9,[[[0,13],[9,13],[9,22],[0,22]],[[0,34],[9,34],[9,43],[0,43]]],[]]
    };
    private var _fonts as Dictionary={};
    function initialize(dc as Graphics.Dc){
        _dc=dc;_size=dc.getWidth()<dc.getHeight()?dc.getWidth():dc.getHeight();
        _ox=(dc.getWidth()-_size)/2;_oy=(dc.getHeight()-_size)/2;
        if(dc has :setAntiAlias){dc.setAntiAlias(true);}
    }
    private function sx(x as Number) as Number{return _ox+x*_size/390;}
    private function sy(y as Number) as Number{return _oy+y*_size/390;}
    private function scale(v as Number) as Number {var n=v*_size/390;return n<1?1:n;}
    private function color(c as Number) as Void {_dc.setColor(c,Graphics.COLOR_TRANSPARENT);}
    private function rect(x as Number,y as Number,w as Number,h as Number,c as Number) as Void{
        if(w<=0||h<=0){return;}
        color(c);_dc.fillRectangle(sx(x),sy(y),scale(w),scale(h));
    }
    private function circle(x as Number,y as Number,r as Number,c as Number) as Void{
        color(c);_dc.fillCircle(sx(x),sy(y),scale(r));
    }
    private function line(x1 as Number,y1 as Number,x2 as Number,y2 as Number,c as Number,t as Number) as Void{
        color(c);_dc.setPenWidth(scale(t));_dc.drawLine(sx(x1),sy(y1),sx(x2),sy(y2));_dc.setPenWidth(1);
    }
    private function poly(points as Array,c as Number) as Void{
        var p=[];
        for(var i=0;i<points.size();i+=1){var a=points[i] as Array;p.add([sx(a[0]),sy(a[1])]);}
        color(c);_dc.fillPolygon(p);
    }
    private function arc(x as Number,y as Number,r as Number,start as Number,end as Number,c as Number,t as Number) as Void{
        color(c);_dc.setPenWidth(scale(t));_dc.drawArc(sx(x),sy(y),scale(r),Graphics.ARC_CLOCKWISE,start,end);_dc.setPenWidth(1);
    }
    function background(battery as Number or Float) as Void {
        circle(195,195,191,NAVY);
        // Trace the reference's six compartments to the INNER edge of
        // the battery ring, then draw the central hexagon over them.
        var leftTop=[[64,64],[118,116],[96,154],[10,154],[16,132],[25,111],[36,92],[50,76]];
        var leftMid=[[10,154],[96,154],[72,194],[96,234],[10,234],[7,213],[7,175]];
        var leftBottom=[[10,234],[96,234],[118,272],[64,324],[50,310],[36,296],[25,277],[16,256]];
        poly(leftTop,PANEL);poly(leftMid,DARK);poly(leftBottom,PANEL);
        mirrorPanel(leftTop,PANEL);mirrorPanel(leftMid,DARK);mirrorPanel(leftBottom,PANEL);
        line(64,64,118,116,LINE,2);line(326,64,272,116,LINE,2);
        line(64,324,118,272,LINE,2);line(326,324,272,272,LINE,2);
        line(10,154,96,154,0x020C12,2);line(294,154,380,154,0x020C12,2);
        line(10,234,96,234,0x020C12,2);line(294,234,380,234,0x020C12,2);
        var hex=[[131,95],[259,95],[318,194],[259,293],[131,293],[72,194]];
        poly(hex,NAVY);
        for(var i=0;i<6;i+=1){var a=hex[i] as Array;var b=hex[(i+1)%6] as Array;line(a[0],a[1],b[0],b[1],LINE,2);}
        line(137,137,253,137,LINE,2);poly([[189,137],[201,137],[195,143]],ORANGE);
        line(137,250,253,250,LINE,2);poly([[189,250],[201,250],[195,244]],ORANGE);
        // Both the empty track and filled arc span the same visible 320 degrees.
        // Leave a 40-degree gap for the battery tab. Garmin measures angles
        // counterclockwise from 3 o'clock; clockwise drawing decreases angles.
        arc(195,195,190,70,110,0x15344B,6);
        var b=battery;if(b>100){b=100;}if(b<0){b=0;}
        var sweep=(b*320/100).toNumber();
        // Equal start/end angles would draw an entire circle, so never draw zero.
        if(sweep>0){
            var end=(70-sweep+360)%360;
            arc(195,195,190,70,end,ORANGE,6);
        }
        // The small battery tab slopes in from the circular rim.
        poly([[130,15],[150,8],[173,4],[195,3],[217,4],[240,8],[260,15],[250,42],[140,42]],PANEL);
    }
    private function mirrorPanel(points as Array,c as Number) as Void {
        var p=[];
        for(var i=0;i<points.size();i+=1){var pt=points[i] as Array;p.add([390-pt[0],pt[1]]);}
        poly(p,c);
    }
    private function fontAt(size as Number) as Graphics.FontType? {
        if(_fonts.hasKey(size)){return _fonts.get(size) as Graphics.FontType?;}
        var font=Graphics.getVectorFont({:face=>["NanumGothicBold","YantramanavRegular"],:size=>size});
        if(font==null){
            font=Graphics.getVectorFont({:font=>Graphics.FONT_XTINY,:scale=>size.toFloat()/32.0});
        }
        if(_fonts.size()<18){_fonts.put(size,font);}
        return font;
    }
    private function fitFont(t as String,w as Number,h as Number) as Graphics.FontType? {
        // Use the device's real font measurements, not estimated character counts.
        var lo=8;var hi=h*2;var best=null;
        while(lo<=hi){
            var mid=(lo+hi)/2;var font=fontAt(mid);
            if(font!=null&&_dc.getTextWidthInPixels(t,font)<=w&&_dc.getFontHeight(font)<=h){
                best=font;lo=mid+1;
            }else{hi=mid-1;}
        }
        return best;
    }
    function text(t as String,x as Number,y as Number,w as Number,h as Number,c as Number) as Void {
        if(t.length()==0){return;}
        t=t.toUpper();
        var font=fitFont(t,scale(w),scale(h));
        if(font==null){
            // Preserve a readable size even for unexpectedly long account values.
            var short=t;
            while(short.length()>1&&font==null){
                short=short.substring(0,short.length()-1);
                font=fitFont(short+"...",scale(w),scale(h));
            }
            if(font!=null){t=short+"...";}
        }
        if(font==null){
            // Built-in font is only a final fallback if it actually fits.
            if(_dc.getFontHeight(Graphics.FONT_XTINY)>scale(h)||_dc.getTextWidthInPixels(t,Graphics.FONT_XTINY)>scale(w)){return;}
            font=Graphics.FONT_XTINY;
        }
        color(c);
        _dc.drawText(sx(x),sy(y),font,t,Graphics.TEXT_JUSTIFY_CENTER|Graphics.TEXT_JUSTIFY_VCENTER);
    }
    private function contour(points as Array,x as Number,y as Number,w as Number,h as Number,units as Number,c as Number) as Void {
        var p=[];
        for(var i=0;i<points.size();i+=1){
            var a=points[i] as Array;
            p.add([x+a[0]*w/units,y+a[1]*h/56]);
        }
        poly(p,c);
    }
    function digits(t as String,x as Number,y as Number,maxW as Number,h as Number,c as Number,bg as Number) as Void {
        // Real angular outlines rather than an enlarged 5x7 pixel grid.
        var units=0;var spacing=4;
        for(var i=0;i<t.length();i+=1){
            var d=DIGITS.get(t.substring(i,i+1)) as Array?;
            if(d==null){text(t,x,y,maxW,h,c);return;}
            units+=(d[0] as Number)+spacing;
        }
        units-=spacing;if(units<=0){return;}
        var w=units*h/56;if(w>maxW){w=maxW;}
        var left=x-w/2;var top=y-h/2;var cursor=0;
        for(var i=0;i<t.length();i+=1){
            var d=DIGITS.get(t.substring(i,i+1)) as Array;
            var outer=d[1] as Array;var holes=d[2] as Array;
            for(var k=0;k<outer.size();k+=1){contour(outer[k] as Array,left+cursor*w/units,top,w,h,units,c);}
            for(var k=0;k<holes.size();k+=1){contour(holes[k] as Array,left+cursor*w/units,top,w,h,units,bg);}
            cursor+=(d[0] as Number)+spacing;
        }
    }
    function clock(t as String,x as Number,y as Number,w as Number,h as Number,c as Number) as Void {
        digits(t,x,y,w,h,c,NAVY);
    }
    function battery(v as String) as Void{text("BATT. "+v+"%",195,24,112,23,Graphics.COLOR_WHITE);}
    function bodyBattery(level as Number?) as Void {
        // Five equally weighted sections. Fill partial sections rather than
        // rounding to a whole segment. Unknown is not treated as zero.
        var known=level!=null && level>=0 && level<=100;
        var charge=known?(level as Number):0;
        for(var i=0;i<5;i+=1){
            var start=121-i*14;
            arc(195,195,144,start,start-11,0x354957,6);
            var remaining=charge-i*20;
            if(remaining>20){remaining=20;}
            if(remaining>0){
                var sweep=remaining*11/20;
                if(sweep<1){sweep=1;}
                arc(195,195,144,start,start-sweep,ORANGE,6);
            }
        }
        var label=known?"BODY BATTERY "+charge:"BODY BATTERY --";
        text(label,195,80,138,22,Graphics.COLOR_WHITE);
    }
    function bluetooth(connected as Boolean) as Void {
        var bt=connected?0x8B9BA2:0x30414B;
        line(94,187,94,203,bt,2);
        line(94,187,100,193,bt,2);line(100,193,89,201,bt,2);
        line(89,189,100,197,bt,2);line(100,197,94,203,bt,2);
    }
    function steps() as Void{
        // Upper right: footsteps.
        circle(320,102,4,BLUE);rect(316,102,8,10,BLUE);circle(321,117,3,BLUE);
        circle(332,106,4,BLUE);rect(328,106,8,10,BLUE);circle(329,121,3,BLUE);
    }
    function flame() as Void{
        // Upper left: calories.
        poly([[64,95],[73,105],[72,116],[66,121],[58,118],[55,109],[60,102],[60,110]],BLUE);
        poly([[64,108],[67,113],[64,117],[61,114]],PANEL);
    }
    function cloud() as Void{
        circle(40,181,5,ORANGE);circle(49,184,6,ORANGE);circle(56,186,4,ORANGE);rect(37,185,23,5,ORANGE);
        line(32,173,35,176,ORANGE,2);line(40,170,40,174,ORANGE,2);line(29,181,34,181,ORANGE,2);
    }
    function stress() as Void{
        // Orange pulse trace, distinct from the heart-rate icon below.
        line(332,182,338,182,ORANGE,2);
        line(338,182,341,174,ORANGE,2);
        line(341,174,345,191,ORANGE,2);
        line(345,191,349,180,ORANGE,2);
        line(349,180,355,180,ORANGE,2);
    }
    function recovery() as Void{
        // Blue recovery clock and arrow.
        arc(65,279,10,45,330,BLUE,2);
        poly([[73,269],[78,272],[71,276]],BLUE);
        line(65,273,65,279,BLUE,2);
        line(65,279,70,282,BLUE,2);
    }
    function heart() as Void{
        circle(320,274,6,BLUE);circle(330,274,6,BLUE);poly([[314,275],[336,275],[325,288]],BLUE);
    }
    function classLabel(name as String,room as String) as Void {
        // Only these two values replace the distance chart.
        // Width narrows towards the circular bottom: 170px at y322, 138px at y350.
        if(room.length()==0){text(name,195,334,174,28,Graphics.COLOR_WHITE);return;}
        var upper=name.toUpper();
        if(upper.length()>19){
            var mid=upper.length()/2;var split=mid;
            while(split>0&&!upper.substring(split,split+1).equals(" ")){split-=1;}
            if(split==0){split=mid;}
            var second=split;
            if(upper.substring(split,split+1).equals(" ")){second+=1;}
            text(upper.substring(0,split),195,311,172,23,Graphics.COLOR_WHITE);
            text(upper.substring(second,upper.length()),195,333,166,23,Graphics.COLOR_WHITE);
        }else{text(name,195,322,177,30,Graphics.COLOR_WHITE);}
        text(room,195,351,141,24,BLUE);
    }
}
