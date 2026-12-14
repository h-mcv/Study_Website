import Toybox.Communications;
import Toybox.Lang;

// Thin wrapper around the two Simple Study endpoints this watch app talks
// to. Both are Supabase Edge Functions with verify_jwt disabled (see
// supabase/config.toml) -- watch-exchange trades a pairing code for a
// durable token, watch-schedule takes that token as a plain Bearer header
// and returns the day's schedule. No Supabase anon/publishable key is
// needed for either call.
(:background)
module ApiClient {

    function errorMessage(code as Number) as String {
        if(code==Communications.BLE_CONNECTION_UNAVAILABLE){return "Open Garmin Connect on phone. Tap to retry";}
        if(code==401){return "Pair again";}
        if(code==429){return "Try again later";}
        if(code>=500){return "Server unavailable. Tap to retry";}
        return "Error "+code+". Tap to retry";
    }

    const API_BASE = "https://rlwfxvnwekkyfslxltus.supabase.co/functions/v1";

    function exchangeCode(code as String, callback as Method) as Void {
        if(code.equals("11111111")){return;}
        var options = {
            :method => Communications.HTTP_REQUEST_METHOD_POST,
            :headers => { "Content-Type" => Communications.REQUEST_CONTENT_TYPE_JSON },
            :responseType => Communications.HTTP_RESPONSE_CONTENT_TYPE_JSON
        };
        Communications.makeWebRequest(API_BASE + "/watch-exchange", { "code" => code }, options, callback);
    }

    function fetchBackground(token as String, dateStr as String, minute as Number, callback as Method) as Void {
        if(token.equals("local-demo-only")){return;}
        Communications.makeWebRequest(API_BASE+"/watch-schedule", {"date"=>dateStr,"view"=>"background","minute"=>minute}, {:method=>Communications.HTTP_REQUEST_METHOD_GET,:headers=>{"Authorization"=>"Bearer "+token},:responseType=>Communications.HTTP_RESPONSE_CONTENT_TYPE_JSON}, callback);
    }

    function fetchSchedule(token as String, dateStr as String, callback as Method) as Void {
        if(token.equals("local-demo-only")){return;}
        var options = {
            :method => Communications.HTTP_REQUEST_METHOD_GET,
            :headers => { "Authorization" => "Bearer " + token },
            :responseType => Communications.HTTP_RESPONSE_CONTENT_TYPE_JSON
        };
        Communications.makeWebRequest(API_BASE + "/watch-schedule", { "date" => dateStr }, options, callback);
    }
}

// Foreground-only subject requests; never part of periodic background sync.
module SubjectApi {
    function complete(token as String, subjectId as String, taskId as String, callback as Method) as Void {
        if(token.equals("local-demo-only")){return;}
        Communications.makeWebRequest(ApiClient.API_BASE + "/watch-schedule", {"action"=>"completeTask","subjectId"=>subjectId,"taskId"=>taskId,"date"=>WatchCache.todayString()}, {:method=>Communications.HTTP_REQUEST_METHOD_POST,:headers=>{"Authorization"=>"Bearer "+token,"Content-Type"=>Communications.REQUEST_CONTENT_TYPE_JSON},:responseType=>Communications.HTTP_RESPONSE_CONTENT_TYPE_JSON},callback);
    }
    function fetch(token as String, subjectId as String?, callback as Method) as Void {
        if(token.equals("local-demo-only")){return;}
        var params = { "date" => WatchCache.todayString(), "view" => "subjects" };
        if (subjectId != null) {
            params.put("view", "subject");
            params.put("subjectId", subjectId);
        }
        Communications.makeWebRequest(ApiClient.API_BASE + "/watch-schedule", params, {
            :method => Communications.HTTP_REQUEST_METHOD_GET,
            :headers => { "Authorization" => "Bearer " + token },
            :responseType => Communications.HTTP_RESPONSE_CONTENT_TYPE_JSON
        }, callback);
    }
}
