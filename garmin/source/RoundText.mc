import Toybox.Graphics;
import Toybox.Lang;

// Foreground-only shared typography. Measure actual glyphs, not character
// counts; keep every rendered line inside its circular-screen text band.
module RoundText {
    function safeWidth(dc as Graphics.Dc, y as Number, bandHeight as Number) as Number {
        var w=dc.getWidth();
        var h=dc.getHeight();
        var radius=(w<h?w:h)/2-12;
        var dy=y-h/2;
        if(dy<0){dy=-dy;}
        dy+=bandHeight/2;
        var half=radius;
        while(half>0 && half*half+dy*dy>radius*radius){half-=2;}
        return half>0?half*2:0;
    }
    function lines(dc as Graphics.Dc, text as String, font as Graphics.FontType, width as Number) as Array {
        var out=[];
        var start=0;
        var n=text.length();
        while(start<n){
            // Preserve explicit newlines and avoid leading spaces after wraps.
            if(text.substring(start,start+1).equals("\n")){out.add("");start+=1;continue;}
            if(text.substring(start,start+1).equals(" ")){start+=1;continue;}
            var end=start;
            var wordEnd=-1;
            while(end<n){
                var ch=text.substring(end,end+1);
                if(ch.equals("\n")){break;}
                if(dc.getTextWidthInPixels(text.substring(start,end+1),font)>width){break;}
                if(ch.equals(" ")){wordEnd=end;}
                end+=1;
            }
            if(end==start){end=start+1;}
            else if(end<n && !text.substring(end,end+1).equals("\n") && wordEnd>start){end=wordEnd;}
            out.add(text.substring(start,end));
            start=end;
            if(start<n && text.substring(start,start+1).equals("\n")){start+=1;}
        }
        if(out.size()==0){out.add("");}
        return out;
    }
    function ellipsis(dc as Graphics.Dc, text as String, font as Graphics.FontType, width as Number) as String {
        var result=text;
        while(result.length()>0 && dc.getTextWidthInPixels(result+"...",font)>width){
            result=result.substring(0,result.length()-1);
        }
        return dc.getTextWidthInPixels(result+"...",font)<=width?result+"...":"";
    }
    function draw(dc as Graphics.Dc, text as String, x as Number, y as Number, width as Number, height as Number, preferred as Graphics.FontType) as Void {
        var safe=safeWidth(dc,y,height);
        if(safe<width){width=safe;}
        if(width<8){return;}
        var font=preferred;
        var rows=lines(dc,text,font,width);
        if(rows.size()>1 || dc.getFontHeight(font)>height){
            font=Graphics.FONT_XTINY;
            rows=lines(dc,text,font,width);
        }
        var step=dc.getFontHeight(font)+2;
        var capacity=height/step;
        if(capacity<1){capacity=1;}
        var count=rows.size()<capacity?rows.size():capacity;
        for(var i=0;i<count;i+=1){
            var value=rows[i] as String;
            if(i==count-1 && rows.size()>count){value=ellipsis(dc,value,font,width);}
            var lineY=y-(count-1)*step/2+i*step;
            dc.drawText(x,lineY,font,value,Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER);
        }
    }
}
