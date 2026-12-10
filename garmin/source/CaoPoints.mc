import Toybox.Lang;

// Standard Irish Leaving Certificate common points scale.
// Slot 0 is Mathematics; slots 1-7 are regular subjects; slot 8 is LCVP.
// Code 0 is blank, 1..8 are H1..H8, 9..16 are O1..O8,
// 17..19 are LCVP distinction, merit, pass. No account data or network.
module CaoPoints {
    const HIGHER = [100,88,77,66,56,46,37,0];
    const ORDINARY = [56,46,37,28,20,12,0,0];
    const LCVP = [66,46,28];
    function valid(slot as Number, code as Number) as Boolean {
        if(slot<0||slot>8){return false;}
        if(code==0){return true;}
        return slot==8 ? code>=17&&code<=19 : code>=1&&code<=16;
    }
    function label(code as Number) as String {
        if(code>=1&&code<=8){return "H"+code;}
        if(code>=9&&code<=16){return "O"+(code-8);}
        if(code==17){return "Distinction";}
        if(code==18){return "Merit";}
        if(code==19){return "Pass";}
        return "Not entered";
    }
    function points(slot as Number, code as Number) as Number {
        if(!valid(slot,code)||code==0){return 0;}
        if(code<=8){return HIGHER[code-1]+(slot==0&&code<=6?25:0);}
        if(code<=16){return ORDINARY[code-9];}
        return LCVP[code-17];
    }
    // Insert at most six selections. The maths bonus is included BEFORE
    // ranking, and counts only if Mathematics is one of the selected six.
    function counted(grades as Array<Number>) as Array<Boolean> {
        var selected = [false,false,false,false,false,false,false,false,false];
        for(var pick=0;pick<6;pick+=1){
            var best=-1;
            var bestPoints=-1;
            for(var i=0;i<9;i+=1){
                var g=grades[i];
                if(!selected[i]&&g!=0&&valid(i,g)&&points(i,g)>bestPoints){
                    best=i;
                    bestPoints=points(i,g);
                }
            }
            if(best<0){break;}
            selected[best]=true;
        }
        return selected;
    }
    function total(grades as Array<Number>) as Number {
        var selected=counted(grades);
        var sum=0;
        for(var i=0;i<9;i+=1){if(selected[i]){sum+=points(i,grades[i]);}}
        return sum;
    }
}
