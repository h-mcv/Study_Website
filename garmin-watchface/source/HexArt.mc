import Toybox.Graphics;
import Toybox.Lang;
import Toybox.Math;

// All artwork uses a single 390x390 reference grid. No device-font metrics
// are used for the main face, so glyphs cannot exceed their allotted boxes.
class HexArt {
    private var _dc as Graphics.Dc;
    private var _size as Number;
    private var _ox as Number;
    private var _oy as Number;
    private const NAVY=0x071C26;
    private const PANEL=0x0B293D;
    private const DARK=0x04151D;
    private const ORANGE=0xFFA014;
    private const LINE=0xBB761A;
    private const BLUE=0x00A9EA;
    private const GLYPHS={"0"=>["01110","11011","11011","11011","11011","11011","01110"],
        "1"=>["01100","11100","01100","01100","01100","01100","11110"],
        "2"=>["01110","11011","00011","00110","01100","11000","11111"],
        "3"=>["11110","00011","00011","01110","00011","00011","11110"],
        "4"=>["11011","11011","11011","11111","00011","00011","00011"],
        "5"=>["11111","11000","11000","11110","00011","00011","11110"],
        "6"=>["01110","11000","11000","11110","11011","11011","01110"],
        "7"=>["11111","00011","00011","00110","00110","01100","01100"],
        "8"=>["01110","11011","11011","01110","11011","11011","01110"],
        "9"=>["01110","11011","11011","01111","00011","00011","01110"],
        "A"=>["01110","10001","10001","11111","10001","10001","10001"],
        "B"=>["11110","10001","10001","11110","10001","10001","11110"],
        "C"=>["01111","10000","10000","10000","10000","10000","01111"],
        "D"=>["11110","10001","10001","10001","10001","10001","11110"],
        "E"=>["11111","10000","10000","11110","10000","10000","11111"],
        "F"=>["11111","10000","10000","11110","10000","10000","10000"],
        "G"=>["01111","10000","10000","10111","10001","10001","01111"],
        "H"=>["10001","10001","10001","11111","10001","10001","10001"],
        "I"=>["111","010","010","010","010","010","111"],
        "J"=>["00111","00010","00010","00010","10010","10010","01100"],
        "K"=>["10001","10010","10100","11000","10100","10010","10001"],
        "L"=>["10000","10000","10000","10000","10000","10000","11111"],
        "M"=>["10001","11011","10101","10101","10001","10001","10001"],
        "N"=>["10001","11001","10101","10011","10001","10001","10001"],
        "O"=>["01110","10001","10001","10001","10001","10001","01110"],
        "P"=>["11110","10001","10001","11110","10000","10000","10000"],
        "Q"=>["01110","10001","10001","10001","10101","10010","01101"],
        "R"=>["11110","10001","10001","11110","10100","10010","10001"],
        "S"=>["01111","10000","10000","01110","00001","00001","11110"],
        "T"=>["11111","00100","00100","00100","00100","00100","00100"],
        "U"=>["10001","10001","10001","10001","10001","10001","01110"],
        "V"=>["10001","10001","10001","10001","10001","01010","00100"],
        "W"=>["10001","10001","10001","10101","10101","11011","10001"],
        "X"=>["10001","10001","01010","00100","01010","10001","10001"],
        "Y"=>["10001","10001","01010","00100","00100","00100","00100"],
        "Z"=>["11111","00001","00010","00100","01000","10000","11111"],
        ":"=>["00","11","11","00","11","11","00"],
        "."=>["00","00","00","00","00","11","11"],
        "-"=>["000","000","000","111","000","000","000"],
        "%"=>["11001","11010","00100","01000","10011","00011","00000"],
        "/"=>["00001","00010","00010","00100","01000","01000","10000"],
        "°"=>["110","101","110","000","000","000","000"],
        " "=>["000","000","000","000","000","000","000"],
        "?"=>["01110","10001","00001","00110","00100","00000","00100"]};
    function initialize(dc as Graphics.Dc){
        _dc=dc;_size=dc.getWidth()<dc.getHeight()?dc.getWidth():dc.getHeight();
        _ox=(dc.getWidth()-_size)/2;_oy=(dc.getHeight()-_size)/2;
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
        circle(195,195,184,NAVY);
        // Six shaded side compartments; their curved ends are inside the outer ring.
        poly([[65,65],[120,119],[96,155],[15,155],[19,140],[25,125],[32,110],[41,95],[52,80]],PANEL);
        poly([[15,155],[96,155],[70,195],[96,235],[15,235],[12,220],[11,195],[12,170]],DARK);
        poly([[15,235],[96,235],[120,271],[65,325],[52,310],[41,295],[32,280],[25,265],[19,250]],PANEL);
        poly([[325,65],[270,119],[294,155],[375,155],[371,140],[365,125],[358,110],[349,95],[338,80]],PANEL);
        poly([[375,155],[294,155],[320,195],[294,235],[375,235],[378,220],[379,195],[378,170]],DARK);
        poly([[375,235],[294,235],[270,271],[325,325],[338,310],[349,295],[358,280],[365,265],[371,250]],PANEL);
        // The diagonal lines join the hexagon edges, not its vertices or the screen edges.
        line(65,65,120,119,LINE,2);line(325,65,270,119,LINE,2);
        line(65,325,120,271,LINE,2);line(325,325,270,271,LINE,2);
        line(16,155,96,155,0x020C12,2);line(294,155,374,155,0x020C12,2);
        line(16,235,96,235,0x020C12,2);line(294,235,374,235,0x020C12,2);
        var hex=[[133,99],[257,99],[320,195],[257,291],[133,291],[70,195]];
        poly(hex,NAVY);
        for(var i=0;i<6;i+=1){var a=hex[i] as Array;var b=hex[(i+1)%6] as Array;line(a[0],a[1],b[0],b[1],LINE,3);}
        // Inner dividers and opposing little arrows match the reference.
        line(139,139,251,139,LINE,2);poly([[189,139],[201,139],[195,145]],ORANGE);
        line(139,250,251,250,LINE,2);poly([[189,250],[201,250],[195,244]],ORANGE);
        // Battery ring begins just to the right of the top battery tab.
        color(0x15344B);_dc.setPenWidth(scale(6));_dc.drawCircle(sx(195),sy(195),scale(184));_dc.setPenWidth(1);
        var b=battery;if(b>100){b=100;}if(b<0){b=0;}
        if(b>=100){color(ORANGE);_dc.setPenWidth(scale(6));_dc.drawCircle(sx(195),sy(195),scale(184));_dc.setPenWidth(1);}
        else if(b>0){
            var end=(70-(b*36/10).toNumber()+360)%360;
            arc(195,195,184,70,end,ORANGE,6);
        }
        poly([[133,20],[149,13],[176,9],[195,8],[214,9],[241,13],[257,20],[248,46],[142,46]],PANEL);
    }
    private function glyph(ch as String) as Array {
        if("ÁÀÂÄÃÅ".find(ch)!=null){ch="A";}
        else if("ÉÈÊË".find(ch)!=null){ch="E";}
        else if("ÍÌÎÏ".find(ch)!=null){ch="I";}
        else if("ÓÒÔÖÕ".find(ch)!=null){ch="O";}
        else if("ÚÙÛÜ".find(ch)!=null){ch="U";}
        else if(ch.equals("Ñ")){ch="N";}
        else if(ch.equals("Ç")){ch="C";}
        var a=GLYPHS.get(ch);
        return (a==null?GLYPHS.get("?"):a) as Array;
    }
    private function units(text as String) as Number {
        var n=0;
        for(var i=0;i<text.length();i+=1){var g=glyph(text.substring(i,i+1));n+=(g[0] as String).length()+1;}
        return n>0?n-1:0;
    }
    // Rasterise our original tiny matrix alphabet at arbitrary bounded size.
    private function letters(text as String,x as Number,y as Number,maxW as Number,maxH as Number,c as Number,condense as Boolean) as Void {
        text=text.toUpper();
        var n=units(text);if(n==0){return;}
        var h=maxH;var w=n*h/7;
        if(condense){w=w*68/100;}
        if(w>maxW){w=maxW;if(!condense){h=w*7/n;}}
        if(h<5){h=5;}
        var left=x-w/2;var top=y-h/2;var cursor=0;
        for(var i=0;i<text.length();i+=1){
            var g=glyph(text.substring(i,i+1));var gw=(g[0] as String).length();
            for(var row=0;row<7;row+=1){
                var bits=g[row] as String;
                var col=0;
                while(col<gw){
                    if(!bits.substring(col,col+1).equals("1")){col+=1;continue;}
                    var end=col+1;
                    while(end<gw&&bits.substring(end,end+1).equals("1")){end+=1;}
                    var x1=left+(cursor+col)*w/n;var x2=left+(cursor+end)*w/n;
                    var y1=top+row*h/7;var y2=top+(row+1)*h/7;
                    rect(x1,y1,x2-x1,y2-y1,c);
                    col=end;
                }
            }
            cursor+=gw+1;
        }
    }
    function text(t as String,x as Number,y as Number,w as Number,h as Number,c as Number) as Void{letters(t,x,y,w,h,c,false);}
    function clock(t as String,x as Number,y as Number,w as Number,h as Number,c as Number) as Void{letters(t,x,y,w,h,c,true);}
    function battery(v as String) as Void{text("BATT. "+v+"%",195,29,111,15,Graphics.COLOR_WHITE);}
    function move(level as Number) as Void {
        // Segmented shallow arc, not a row of text. Colour represents move-bar level.
        arc(195,195,137,123,91,ORANGE,7);
        for(var i=0;i<4;i+=1){
            var start=87-i*8;arc(195,195,137,start,start-5,i<level?ORANGE:0x81511C,7);
        }
        text("MOVE",195,82,68,16,Graphics.COLOR_WHITE);
    }
    function bluetooth(connected as Boolean) as Void {
        var bt=connected?0x8B9BA2:0x30414B;
        line(94,187,94,203,bt,2);
        line(94,187,100,193,bt,2);line(100,193,89,201,bt,2);
        line(89,189,100,197,bt,2);line(100,197,94,203,bt,2);
    }
    function steps() as Void{
        circle(60,102,4,BLUE);rect(56,102,8,10,BLUE);circle(61,117,3,BLUE);
        circle(72,106,4,BLUE);rect(68,106,8,10,BLUE);circle(69,121,3,BLUE);
    }
    function flame() as Void{
        poly([[326,95],[335,105],[334,116],[328,121],[320,118],[317,109],[322,102],[322,110]],BLUE);
        poly([[326,108],[329,113],[326,117],[323,114]],PANEL);
    }
    function cloud() as Void{
        circle(40,181,5,ORANGE);circle(49,184,6,ORANGE);circle(56,186,4,ORANGE);rect(37,185,23,5,ORANGE);
        line(32,173,35,176,ORANGE,2);line(40,170,40,174,ORANGE,2);line(29,181,34,181,ORANGE,2);
    }
    function drop() as Void{
        poly([[343,170],[335,183],[335,188],[339,192],[347,192],[351,188],[351,183]],ORANGE);
        poly([[343,175],[338,184],[338,188],[343,190],[348,187],[348,184]],DARK);
        line(343,181,346,185,ORANGE,2);
    }
    function stairs() as Void{
        line(53,286,53,279,BLUE,3);line(53,279,61,279,BLUE,3);line(61,279,61,272,BLUE,3);line(61,272,69,272,BLUE,3);line(69,272,69,265,BLUE,3);line(69,265,77,265,BLUE,3);
        line(58,288,76,270,BLUE,2);
    }
    function heart() as Void{
        circle(320,274,6,BLUE);circle(330,274,6,BLUE);poly([[314,275],[336,275],[325,288]],BLUE);
    }
    function classLabel(name as String,room as String) as Void {
        // Only these two values replace the distance chart.
        // Width narrows towards the circular bottom: 170px at y322, 138px at y350.
        if(room.length()==0){text(name,195,332,170,24,Graphics.COLOR_WHITE);return;}
        var upper=name.toUpper();
        if(units(upper)>95){
            var mid=upper.length()/2;var split=mid;
            while(split>0&&!upper.substring(split,split+1).equals(" ")){split-=1;}
            if(split==0){split=mid;}
            text(upper.substring(0,split),195,312,176,17,Graphics.COLOR_WHITE);
            text(upper.substring(split,upper.length()),195,332,165,17,Graphics.COLOR_WHITE);
        }else{text(name,195,322,178,25,Graphics.COLOR_WHITE);}
        text(room,195,350,137,16,BLUE);
    }
}
