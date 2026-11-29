import { createClient } from "npm:@supabase/supabase-js@2";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS_HEADERS });
  if (req.method !== "POST") return jsonResponse({ error: "Use POST." }, 405);

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !anonKey || !serviceKey) return jsonResponse({ error: "Course-spec cache is not configured on the server." }, 500);

    const authHeader = req.headers.get("Authorization") ?? "";
    const authClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authHeader } } });
    const { data: { user }, error: authError } = await authClient.auth.getUser();
    if (authError || !user) return jsonResponse({ error: "Sign in to use course-specification tracking." }, 401);

    const raw = await req.text();
    if (raw.length > 2_500_000) return jsonResponse({ error: "Course-specification cache payload is too large." }, 413);
    const body = JSON.parse(raw || "{}");
    const specId = String(body.specId || body.record?.specId || "").trim();
    const sourceSha = String(body.sourceSha || body.record?.sourceSha || "").trim();
    if (!/^[a-z0-9][a-z0-9-]{1,99}$/i.test(specId)) return jsonResponse({ error: "Invalid specification ID." }, 400);
    if (!/^[a-f0-9]{40}$/i.test(sourceSha)) return jsonResponse({ error: "Invalid SEC source fingerprint." }, 400);

    const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: existing, error: readError } = await admin.from("course_spec_cache")
      .select("*").eq("user_id", user.id).eq("spec_id", specId).maybeSingle();
    if (readError) throw readError;

    if (body.action === "get") {
      const current = existing && existing.source_sha === sourceSha &&
        Number(existing.parser_version || 1) === Number(body.parserVersion || 1) ? existing : null;
      return jsonResponse({ record: current });
    }

    if (body.action !== "save") return jsonResponse({ error: "Unknown cache action." }, 400);
    const record = body.record || {};
    const subjectName = String(record.subjectName || "").trim().slice(0, 100);
    const sourcePath = String(record.sourcePath || "").trim().slice(0, 300);
    const outcomes = Array.isArray(record.outcomes) ? record.outcomes : null;
    if (!subjectName || !sourcePath || !outcomes || !outcomes.length || outcomes.length > 1600) {
      return jsonResponse({ error: "The extracted curriculum structure is incomplete or invalid." }, 400);
    }
    const outcomeBytes = JSON.stringify(outcomes).length;
    if (outcomeBytes > 2_000_000) return jsonResponse({ error: "The parsed specification is too large to cache." }, 413);

    const row = {
      user_id: user.id,
      spec_id: specId,
      subject_name: subjectName,
      source_path: sourcePath,
      source_sha: sourceSha,
      parser_version: Math.max(1, Math.min(20, Number(record.parserVersion) || 1)),
      page_count: Math.max(0, Math.min(5000, Number(record.pageCount) || 0)),
      analysed_pages: Math.max(0, Math.min(5000, Number(record.analysedPages) || 0)),
      outcomes,
      updated_at: new Date().toISOString(),
    };

    if (existing && existing.source_sha === sourceSha &&
        Number(existing.parser_version || 1) === row.parser_version) {
      return jsonResponse({ record: existing, alreadyCached: true });
    }

    const write = existing
      ? await admin.from("course_spec_cache").update(row).eq("user_id", user.id).eq("spec_id", specId).select("*").single()
      : await admin.from("course_spec_cache").insert(row).select("*").single();
    if (write.error) {
      // Handle a concurrent first-write race by returning this user's winning record.
      if (write.error.code === "23505") {
        const { data: winner, error: winnerError } = await admin.from("course_spec_cache")
          .select("*").eq("user_id", user.id).eq("spec_id", specId).maybeSingle();
        if (winnerError) throw winnerError;
        if (winner && winner.source_sha === sourceSha &&
            Number(winner.parser_version || 1) === row.parser_version) {
          return jsonResponse({ record: winner, alreadyCached: true });
        }
      }
      throw write.error;
    }
    return jsonResponse({ record: write.data, alreadyCached: false });
  } catch (error) {
    console.error("course-spec-cache error:", error);
    return jsonResponse({ error: error instanceof Error ? error.message : "Course-specification cache failed." }, 500);
  }
});