// Called by the Garmin watch with `Authorization: Bearer <watch token>`
// (minted by watch-exchange) and `?date=YYYY-MM-DD` (the watch's own local
// date -- deliberately not computed here, since the server has no reliable
// notion of the student's timezone). Returns that day's schedule as a flat,
// pre-sorted list of compact tiles.
//
// Schedule projection is tested against the React dated timetable.

import { createClient } from "npm:@supabase/supabase-js@2";
import {buildItemsForDate,readWatchDate} from "./schedule.ts";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS_HEADERS });
  if (req.method !== "GET") return jsonResponse({ error: "Method not allowed." }, 405);

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    const token = authHeader.replace(/^Bearer\s+/i, "").trim();
    if (!token) return jsonResponse({ error: "Missing watch token." }, 401);

    const url = new URL(req.url);
    const date = url.searchParams.get("date") ?? "";
    if (!readWatchDate(date)) return jsonResponse({ error: "Missing or invalid ?date=YYYY-MM-DD." }, 400);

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

    const { data: stateRow, error: stateError } = await db.from("study_state").select("state").eq("user_id", tokenRow.user_id)
      .maybeSingle();
    if (stateError) return jsonResponse({ error: "Schedule temporarily unavailable." }, 503);
    const state = stateRow?.state ?? {};

    const items = buildItemsForDate(state, date);
    return jsonResponse({ date, generatedAt: new Date().toISOString(), items }, 200);
  } catch {
    return jsonResponse({ error: "Schedule temporarily unavailable." }, 500);
  }
});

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
