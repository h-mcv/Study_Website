import Toybox.Lang;
import Toybox.Application.Storage;
import Toybox.Time;
import Toybox.Time.Gregorian;

// Foreground-only sample fixture, embedded from garmin/demo/sample.json.
// Never sends a request or writes real account data.
module DemoData {
    function fixture() as Dictionary { return {"subjects"=>[{"id"=>"maths","name"=>"Mathematics","color"=>"#5279BD","grade"=>"H1 / 92%","previous"=>"H2 / 85%","average"=>88.5,"best"=>92,"change"=>7,"weak"=>["Logarithms","Integration"],"tasks"=>[{"id"=>"m1","title"=>"Differentiation exercises","notes"=>"Exercise 4, questions 1-10","minutes"=>30},{"id"=>"m2","title"=>"Algebra revision","notes"=>"Complete worksheet","minutes"=>20}]},{"id"=>"physics","name"=>"Physics","color"=>"#488D72","grade"=>"H2 / 84%","previous"=>"H3 / 76%","average"=>80,"best"=>84,"change"=>8,"weak"=>["Electric circuits"],"tasks"=>[{"id"=>"p1","title"=>"Electricity experiment","notes"=>"Write up the results","minutes"=>25}]},{"id"=>"economics","name"=>"Economics","color"=>"#B18143","grade"=>"H1 / 91%","previous"=>"H2 / 83%","average"=>87,"best"=>91,"change"=>8,"weak"=>["Elasticity"],"tasks"=>[{"id"=>"e1","title"=>"Supply and demand diagrams","notes"=>"Draw and label two diagrams","minutes"=>20}]},{"id"=>"spanish","name"=>"Spanish","color"=>"#B36A75","grade"=>"H2 / 86%","previous"=>"H3 / 78%","average"=>82,"best"=>86,"change"=>8,"weak"=>["Subjunctive"],"tasks"=>[{"id"=>"s1","title"=>"Learn ten new verbs","notes"=>"Vocabulary revision","minutes"=>15}]},{"id"=>"english","name"=>"English","color"=>"#8066B2","grade"=>"H2 / 82%","previous"=>"H3 / 75%","average"=>78.5,"best"=>82,"change"=>7,"weak"=>["Essay structure"],"tasks"=>[]}],"reminders"=>[{"id"=>"demo-reminder-1","time"=>"16:00","minute"=>960,"text"=>"Bring calculator tomorrow"},{"id"=>"demo-reminder-2","time"=>"19:00","minute"=>1140,"text"=>"Pack school bag"}]}; }
    function classData() as Dictionary {
        var date=WatchCache.todayString();
        var day=Gregorian.info(Time.now(),Time.FORMAT_SHORT).day_of_week;
        var rows=[];
        if(day!=1&&day!=7){
            var subjects=fixture().get("subjects") as Array;
            for(var i=0;i<subjects.size();i+=1){
                var s=subjects[i] as Dictionary;
                rows.add({"start"=>540+i*65,"name"=>s.get("name"),"room"=>"Room "+(12+i)});
            }
        }
        return {"date"=>date,"classSchedule"=>rows,"classTruncated"=>false};
    }
    function reset() as Void { Storage.deleteValue("demoCompleted"); }
    function schedule(date as String) as Dictionary {
        var subjects=fixture().get("subjects") as Array;
        var items=[];
        for(var i=0;i<subjects.size();i+=1){
            var s=subjects[i] as Dictionary;
            items.add({"start"=>540+i*65,"end"=>590+i*65,"name"=>s.get("name"),"subjectId"=>s.get("id"),"type"=>"class","color"=>s.get("color")});
        }
        items.add({"start"=>970,"end"=>1045,"name"=>"Supervised study","subjectId"=>"","type"=>"study","color"=>"#475569"});
        return {"date"=>date,"items"=>items,"reminders"=>reminders(date)};
    }
    function reminders(date as String) as Array {
        var list=fixture().get("reminders") as Array;
        for(var i=0;i<list.size();i+=1){(list[i] as Dictionary).put("date",date);}
        return list;
    }
    function shiftedDate(days as Number) as String {
        var now=Gregorian.info(Time.now(),Time.FORMAT_SHORT);
        var noon=Gregorian.moment({:year=>now.year,:month=>now.month,:day=>now.day,:hour=>12});
        var d=Gregorian.info(noon.add(new Time.Duration(days*86400)),Time.FORMAT_SHORT);
        return d.year.format("%04d")+"-"+d.month.format("%02d")+"-"+d.day.format("%02d");
    }
    function completed() as Array {
        var v=Storage.getValue("demoCompleted");
        return v instanceof Array ? v : [];
    }
    function isDone(id as String) as Boolean {
        var list=completed();
        for(var i=0;i<list.size();i+=1){if(id.equals(list[i])){return true;}}
        return false;
    }
    function complete(subjectId as String,taskId as String) as Boolean {
        var d=subject(subjectId);
        if(d==null){return false;}
        var tasks=d.get("tasks") as Array;
        for(var i=0;i<tasks.size();i+=1){
            if(taskId.equals((tasks[i] as Dictionary).get("id"))){
                var done=completed();done.add(taskId);Storage.setValue("demoCompleted",done);return true;
            }
        }
        return isDone(taskId);
    }
    function directory() as Dictionary {
        var raw=fixture().get("subjects") as Array;
        var out=[];
        for(var i=0;i<raw.size();i+=1){var s=raw[i] as Dictionary;out.add({"id"=>s.get("id"),"name"=>s.get("name")});}
        return {"subjects"=>out};
    }
    function subject(id as String) as Dictionary? {
        var raw=fixture().get("subjects") as Array;
        for(var i=0;i<raw.size();i+=1){
            var s=raw[i] as Dictionary;
            if(!id.equals(s.get("id"))){continue;}
            var tasks=[];var all=s.get("tasks") as Array;
            for(var j=0;j<all.size();j+=1){
                var task=all[j] as Dictionary;
                if(isDone(task.get("id") as String)){continue;}
                task.put("due",shiftedDate(j==0?1:-1));task.put("type","Homework");task.put("canComplete",true);task.put("important",j==1);tasks.add(task);
            }
            var latest={"name"=>"Sample Christmas exam","date"=>shiftedDate(-7),"grade"=>s.get("grade")};
            var previous={"name"=>"Sample class test","date"=>shiftedDate(-14),"grade"=>s.get("previous")};
            var weak=s.get("weak") as Array;
            var overdue=0;
            for(var k=0;k<tasks.size();k+=1){if((tasks[k] as Dictionary).get("important")==true){overdue+=1;}}
            return {"id"=>id,"name"=>s.get("name"),"homeworkCount"=>tasks.size(),"pendingCount"=>tasks.size(),"overdueCount"=>overdue,"tasks"=>tasks,"latestExam"=>latest,"latestTest"=>previous,"nextAssessment"=>{"name"=>"Sample test","date"=>shiftedDate(5),"time"=>"09:00"},"performance"=>{"count"=>2,"percentCount"=>2,"average"=>s.get("average"),"best"=>s.get("best"),"change"=>s.get("change"),"recent"=>[latest,previous]},"weakCount"=>weak.size(),"weakTopics"=>weak};
        }
        return null;
    }
}
