// Called by the Garmin watch with `Authorization: Bearer <watch token>`
// (minted by watch-exchange) and `?date=YYYY-MM-DD` (the watch's own local
// date -- deliberately not computed here, since the server has no reliable
// notion of the student's timezone). Returns that day's schedule as a flat,
// pre-sorted list of compact tiles.
//
// The resolution logic below (mondayIndex/mins/addDays/isHoliday/dayStatus/
// visibleOn/withinSchoolWindow/sourceMatches/segmentsForDate) is a direct
// port of the same-named functions in index.html (search those names there
// before changing anything here -- they must stay in sync, since this is
// re-deriving "today's timetable" from the exact same study_state.state
// blob the website itself renders from, not a separate source of truth).

import { createClient } from "npm:@supabase/supabase-js@2";
import { subjectDirectory, subjectDetail } from "./subjects.ts";
import { completeTask, watchReminders } from "./watch-actions.ts";

// Read-only rollout until revision-safe task writes have passed staging tests.
const LIVE_TASK_COMPLETION = false;

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

const TYPE_ICON: Record<string, string> = {
  class: "◫", activity: "◌", sleep: "☾", meal: "◒", study: "✦", travel: "✈", examSitting: "📝",
};
const DEFAULT_EXAM_COLOR = "#E5484D";
const DEFAULT_EXAM_DURATION_MIN = 120; // sitting duration isn't tracked in the data model -- a reasonable placeholder for display/ordering only

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS_HEADERS });
  if (req.method !== "GET" && req.method !== "POST") return jsonResponse({ error: "Method not allowed." }, 405);

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    const token = authHeader.replace(/^Bearer\s+/i, "").trim();
    if (!/^[a-f0-9]{64}$/.test(token)) return jsonResponse({ error: "Missing watch token." }, 401);

    const url = new URL(req.url);
    const body = req.method === "POST" ? await req.json().catch(()=>null) : null;
    if(req.method==="POST" && (!body || body.action!=="completeTask" || typeof body.taskId!=="string" || body.taskId.length>200 || typeof body.subjectId!=="string" || body.subjectId.length>200)) return jsonResponse({error:"Invalid action."},400);
    const date = req.method==="POST" ? body.date : url.searchParams.get("date") ?? "";
    if (typeof date!=="string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0,10)!==date) return jsonResponse({ error: "Missing or invalid ?date=YYYY-MM-DD." }, 400);

    const db = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const tokenHash = await sha256Hex(token);
    const { data: tokenRow, error: tokenError } = await db.from("watch_tokens").select("user_id").eq("token_hash", tokenHash)
      .maybeSingle();
    if (tokenError) return jsonResponse({ error: "Schedule temporarily unavailable." }, 503);
    if (!tokenRow) return jsonResponse({ error: "Not paired. Re-pair from the Simple Study website." }, 401);
    // Best-effort -- a failure here shouldn't fail the actual schedule request.
    db.from("watch_tokens").update({ last_used_at: new Date().toISOString() }).eq("token_hash", tokenHash).then(
      () => {},
    );

    const { data: stateRow, error: stateError } = await db.from("study_state").select("state,updated_at").eq("user_id", tokenRow.user_id)
      .maybeSingle();
    if (stateError) return jsonResponse({ error: "Schedule temporarily unavailable." }, 503);
    const state = stateRow?.state ?? {};

    if(req.method==="POST") {
      if(!LIVE_TASK_COMPLETION)return jsonResponse({error:"Live task completion not enabled."},503);
      const {data:allowed,error:budgetError}=await db.rpc("consume_edge_budget",{p_key:"watch-complete:"+tokenRow.user_id,p_limit:30,p_seconds:60});
      if(budgetError||!allowed)return jsonResponse({error:"Try again later."},budgetError?503:429);
      if(!stateRow?.updated_at)return jsonResponse({error:"Task unavailable."},404);
      const change=completeTask(state,body.taskId,body.subjectId);
      if(!change)return jsonResponse({error:"Task unavailable or managed by website."},404);
      if(change.changed){
        // Revision compare-and-swap: never overwrite a concurrent browser save.
        const {data:saved,error}=await db.from("study_state").update({state:change.state}).eq("user_id",tokenRow.user_id).eq("updated_at",stateRow.updated_at).select("updated_at").maybeSingle();
        if(error)return jsonResponse({error:"Save unavailable."},503);
        if(!saved || saved.updated_at===stateRow.updated_at)return jsonResponse({error:"Refresh and retry."},409);
      }
      return jsonResponse({completed:true},200);
    }
    const view = url.searchParams.get("view");
    if(view==="reminders")return jsonResponse({date,reminders:watchReminders(state,date)},200);
    if (view === "subjects") return jsonResponse({ subjects: subjectDirectory(state) }, 200);
    if (view === "subject") {
      const subject = subjectDetail(state, url.searchParams.get("subjectId") ?? "", date);
      if (!subject) return jsonResponse({ error: "Subject unavailable." }, 404);
      return jsonResponse(LIVE_TASK_COMPLETION ? subject : {...subject, tasks:subject.tasks.map(t=>({...t,canComplete:false}))},200);
    }
    const items = buildItemsForDate(state, date);
    const classInfo = classSchedule(state,date);
    const reminders=watchReminders(state,date);
    if(view==="background"){
      const minute=Number(url.searchParams.get("minute"));
      if(!Number.isInteger(minute)||minute<0||minute>1439)return jsonResponse({error:"Invalid minute."},400);
      // Strict small response for the 64 KiB process. Do not send task/grade data.
      return jsonResponse({date,compact:true,...classInfo,items:items.filter(i=>i.end>minute).slice(0,6).map(i=>({name:String(i.name).slice(0,48),end:i.end})),reminders:reminders.filter(r=>r.minute<=minute&&minute-r.minute<=20).slice(0,6)},200);
    }
    // Bound serialized storage size conservatively below Garmin's 32 KiB/value.
    const compactItems=items.slice(0,100).map(i=>({...i,name:String(i.name).slice(0,80),subjectId:i.subjectId.slice(0,200),color:/^#[0-9a-f]{6}$/i.test(i.color)?i.color:"#5B5BD6"}));
    while(new TextEncoder().encode(JSON.stringify({date,items:compactItems})).length>12000){compactItems.pop();}
    return jsonResponse({date,...classInfo,generatedAt:new Date().toISOString(),items:compactItems,truncated:compactItems.length<items.length,reminders},200);
  } catch (err) {
    return jsonResponse({ error: "Watch service unavailable." }, 500);
  }
});

// ---- Ported schedule-resolution logic (see file header) ----

const dateFrom = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const addDays = (s: string, n: number) => {
  const d = dateFrom(s);
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const mins = (time: string) => {
  const [h, m] = String(time || "00:00").split(":").map(Number);
  return h * 60 + m;
};
const mondayIndex = (date: string) => {
  const js = dateFrom(date).getDay();
  return js === 0 ? 6 : js - 1;
};

function isHoliday(state: any, date: string) {
  return (state.holidays || []).find((h: any) => date >= h.start && date <= h.end);
}
function dayStatus(state: any, date: string) {
  const h = isHoliday(state, date);
  if (h) return h.kind;
  return mondayIndex(date) >= 5 ? "weekend" : "normal";
}
function visibleOn(state: any, eventObj: any, sourceDate: string) {
  const status = dayStatus(state, sourceDate);
  if (eventObj.type === "sleep" || eventObj.type === "meal") return true;
  if (status === "holiday") return false;
  if ((status === "dayoff" || status === "weekend") && (eventObj.type === "class" || eventObj.inSchool)) return false;
  return true;
}
function latestExamDateAfter(state: any, afterDate: string) {
  let latest: string | null = null;
  (state.exams || []).forEach((exam: any) => {
    (exam.sittings || []).forEach((s: any) => {
      if (s.date && s.date > afterDate && (!latest || s.date > latest)) latest = s.date;
    });
    if (exam.end && exam.end > afterDate && (!latest || exam.end > latest)) latest = exam.end;
  });
  return latest;
}
function withinSchoolWindow(state: any, eventObj: any, date: string) {
  if (eventObj.examPeriodId) {
    const ex = (state.exams || []).find((x: any) => x.id === eventObj.examPeriodId);
    return ex ? (date >= ex.start && date <= ex.end) : false;
  }
  const { termStart, termEnd } = state.settings || {};
  if (!termStart || !termEnd) return true;
  if (date < termStart) return false;
  if (date <= termEnd) return true;
  if (eventObj.type !== "study") return false;
  const examTail = latestExamDateAfter(state, termEnd);
  return examTail ? date <= examTail : false;
}
function sourceMatches(state: any, eventObj: any, sourceDate: string, slot: any) {
  if ((eventObj.skipDates || []).includes(sourceDate)) return false;
  if (eventObj.date) return eventObj.date === sourceDate;
  return (slot.days || []).includes(mondayIndex(sourceDate)) && withinSchoolWindow(state, eventObj, sourceDate);
}
function segmentsForDate(state: any, date: string) {
  const answer: any[] = [];
  const previous = addDays(date, -1);
  (state.events || []).forEach((e: any) => {
    if (e.examPeriodId) return;
    (e.slots || []).forEach((slot: any) => {
      const start = mins(slot.start), end = mins(slot.end), overnight = end <= start;
      if (sourceMatches(state, e, date, slot) && visibleOn(state, e, date)) {
        answer.push({ event: e, start, end: overnight ? 1440 : end });
      }
      if (overnight && sourceMatches(state, e, previous, slot) && visibleOn(state, e, previous)) {
        answer.push({ event: e, start: 0, end });
      }
    });
  });
  return answer.sort((a, b) => a.start - b.start || a.end - b.end);
}

function buildItemsForDate(state: any, date: string) {
  const items = segmentsForDate(state, date).map((seg) => ({
    start: seg.start,
    end: seg.end,
    name: seg.event.name || "Untitled",
    subjectId: typeof seg.event.subjectId === "string" ? seg.event.subjectId : "",
    type: seg.event.type,
    icon: TYPE_ICON[seg.event.type] || "◫",
    color: seg.event.color || "#5B5BD6",
  }));

  (state.exams || []).forEach((exam: any) => {
    (exam.sittings || []).forEach((sitting: any) => {
      if (sitting.date !== date) return;
      const subject = (state.subjects || []).find((s: any) => s.id === sitting.subjectId);
      const start = sitting.time ? mins(sitting.time) : -1; // -1 = time not set, sorts first, watch shows "time TBC"
      items.push({
        start,
        end: start < 0 ? -1 : Math.min(1440,typeof sitting.end==="string" && /^\d{1,2}:\d{2}$/.test(sitting.end) && mins(sitting.end)>start ? mins(sitting.end):start + DEFAULT_EXAM_DURATION_MIN),
        subjectId: typeof sitting.subjectId === "string" ? sitting.subjectId : "",
        name: subject?.name ? `${subject.name} exam` : (exam.name || "Exam"),
        type: "examSitting",
        icon: TYPE_ICON.examSitting,
        color: subject?.color || DEFAULT_EXAM_COLOR,
      });
    });
  });

  return items.sort((a, b) => a.start - b.start || a.end - b.end);
}

// Use the existing timetable resolver, including holidays and skip dates.
// The legacy teacher field is also used as location by the React adapter;
// only treat recognisable room values as a room, not teacher names.
function classSchedule(state: any,date: string) {
  const holiday=isHoliday(state,date);
  if(mondayIndex(date)>=5 || holiday?.kind==="holiday" || holiday?.kind==="dayoff")return {classSchedule:[],classTruncated:false};
  const all=segmentsForDate(state,date).filter(s=>s.event.type==="class" && Number.isInteger(s.start) && s.start>=0 && s.start<1440).map(s=>{
    const ev=s.event;
    const subj=(state.subjects||[]).find((x:any)=>x.id===ev.subjectId);
    const explicit=[ev.room,ev.roomNumber,ev.location].find(x=>(typeof x==="string"&&x.trim())||typeof x==="number");
    const legacy=typeof ev.teacher==="string"?ev.teacher.trim():"";
    const room=explicit!==undefined?String(explicit):(/^(?:room\\s*|lab\\s*)[a-z0-9 -]+$/i.test(legacy)||/^[a-z]?\\d{1,4}[a-z]?$/i.test(legacy)?legacy:"");
    return {start:s.start,name:String(subj?.name||ev.name||"Class").slice(0,40),room:room.trim().slice(0,24)};
  });
  return {classSchedule:all.slice(0,24),classTruncated:all.length>24};
}

async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

function jsonResponse(body: unknown, status: number) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}
