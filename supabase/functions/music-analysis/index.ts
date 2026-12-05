// Analyses a user-owned MP3 passage for music listening-extract flashcards.
// Audio is kept in the private Supabase bucket; a temporary Gemini Files API
// copy is deleted after analysis. Only the text analysis/questions are saved
// into the user's flashcard data.

import { createClient } from "npm:@supabase/supabase-js@2";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const BUCKET = "music-audio";
const MAX_AUDIO_BYTES = 25 * 1024 * 1024;
const GEMINI_MODEL = "gemini-3.8-flash";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS_HEADERS });
  if (req.method !== "POST") return jsonResponse({ error: "Method not allowed." }, 405);

  let geminiFileName: string | null = null;
  const geminiKey = Deno.env.get("GEMINI_API_KEY");

  try {
    const authorization = req.headers.get("Authorization") ?? "";
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    if (!supabaseUrl || !anonKey) throw new Error("Supabase authentication is not configured.");

    const authClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authorization } },
    });
    const { data: { user }, error: authError } = await authClient.auth.getUser();
    if (authError || !user) return jsonResponse({ error: "Sign in before analysing music." }, 401);

    const budgetClient = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: budgetAllowed, error: budgetError } = await budgetClient.rpc("consume_edge_budget", {
      p_key: "music-analysis:" + user.id, p_limit: 10, p_seconds: 3600,
    });
    if (budgetError) return jsonResponse({ error: "Service temporarily unavailable." }, 503);
    if (!budgetAllowed) return jsonResponse({ error: "Request limit reached. Please try again later." }, 429);
    const { data: globalAllowed, error: globalBudgetError } = await budgetClient.rpc("consume_edge_budget", {
      p_key: "music-analysis:global", p_limit: 200, p_seconds: 3600,
    });
    if (globalBudgetError) return jsonResponse({ error: "Service temporarily unavailable." }, 503);
    if (!globalAllowed) return jsonResponse({ error: "Service capacity reached. Please try again later." }, 429);

    if (!geminiKey) return jsonResponse({ error: "Gemini audio analysis is not configured. Check the GEMINI_API_KEY secret." }, 503);

    const body = await req.json();
    const storagePath = String(body.storagePath || "");
    const startSeconds = Number(body.startSeconds);
    const endSeconds = Number(body.endSeconds);
    const pieceTitle = String(body.pieceTitle || "").slice(0, 180);
    const composer = String(body.composer || "").slice(0, 180);
    const questionCount = Math.max(3, Math.min(5, Number(body.questionCount) || 4));

    if (!storagePath || !storagePath.startsWith(user.id + "/")) {
      return jsonResponse({ error: "You can only analyse recordings in your own account." }, 403);
    }
    if (!Number.isFinite(startSeconds) || !Number.isFinite(endSeconds) ||
        startSeconds < 0 || endSeconds <= startSeconds || endSeconds - startSeconds > 600) {
      return jsonResponse({ error: "Choose a valid extract of up to 10 minutes." }, 400);
    }

    const { data: audioBlob, error: downloadError } = await authClient.storage.from(BUCKET).download(storagePath);
    if (downloadError || !audioBlob) {
      return jsonResponse({ error: "The uploaded MP3 could not be found in your private music storage." }, 404);
    }
    if (audioBlob.size > MAX_AUDIO_BYTES) {
      return jsonResponse({ error: "The MP3 exceeds the 25 MB analysis limit." }, 413);
    }

    const audioBytes = new Uint8Array(await audioBlob.arrayBuffer());
    const uploadStart = await fetch("https://generativelanguage.googleapis.com/upload/v1beta/files", {
      method: "POST",
      headers: {
        "x-goog-api-key": geminiKey,
        "X-Goog-Upload-Protocol": "resumable",
        "X-Goog-Upload-Command": "start",
        "X-Goog-Upload-Header-Content-Length": String(audioBytes.byteLength),
        "X-Goog-Upload-Header-Content-Type": "audio/mpeg",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        file: { display_name: "music-extract-" + user.id.slice(0, 8) + "-" + Date.now() + ".mp3" },
      }),
    });
    if (!uploadStart.ok) {
      throw new Error("Gemini file upload could not start (" + uploadStart.status + "): " + await safeError(uploadStart));
    }
    const uploadUrl = uploadStart.headers.get("x-goog-upload-url");
    if (!uploadUrl) throw new Error("Gemini did not return an upload URL.");

    const uploadFinal = await fetch(uploadUrl, {
      method: "POST",
      headers: {
        "X-Goog-Upload-Offset": "0",
        "X-Goog-Upload-Command": "upload, finalize",
        "Content-Type": "audio/mpeg",
      },
      body: audioBytes,
    });
    if (!uploadFinal.ok) {
      throw new Error("Gemini audio upload failed (" + uploadFinal.status + "): " + await safeError(uploadFinal));
    }
    const uploadPayload = await uploadFinal.json();
    let geminiFile = uploadPayload.file || uploadPayload;
    geminiFileName = geminiFile.name || null;
    if (!geminiFile.uri || !geminiFileName) throw new Error("Gemini did not return a usable uploaded audio file.");

    // A file can briefly be PROCESSING after finalize. Wait for ACTIVE before
    // referring to it in generateContent.
    for (let attempt = 0; attempt < 12 && geminiFile.state && geminiFile.state !== "ACTIVE"; attempt++) {
      if (geminiFile.state === "FAILED") throw new Error("Gemini could not process this MP3.");
      await new Promise(resolve => setTimeout(resolve, 1000));
      const statusRes = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/" + geminiFileName,
        { headers: { "x-goog-api-key": geminiKey } },
      );
      if (!statusRes.ok) throw new Error("Gemini could not check the uploaded audio file.");
      const statusPayload = await statusRes.json();
      geminiFile = statusPayload.file || statusPayload;
    }
    if (geminiFile.state && geminiFile.state !== "ACTIVE") {
      throw new Error("The audio file is still processing. Try the analysis again in a moment.");
    }

    const prompt = [
      "You are a specialist music analyst and an Irish secondary-school Music examiner.",
      "Analyse only the requested extract of the supplied MP3, not the whole recording.",
      "The selected interval starts at " + startSeconds.toFixed(1) + " seconds and ends at " + endSeconds.toFixed(1) + " seconds. Ignore musical events outside that interval.",
      "Piece: " + (pieceTitle || "not supplied") + ". Composer: " + (composer || "not supplied") + ".",
      "Focus on evidence that can actually be heard: rhythm and metre, pulse, tempo, melodic shape and motifs, intervals and phrasing, harmony/tonality where identifiable, texture, instrumentation/timbre, dynamics, articulation, and changes or structure within the extract.",
      "Do not invent an exact key, chord, time signature, instrument, tempo marking, period, or score detail when the recording does not make it clear. Distinguish an audible observation from an inference. Put uncertain details in the uncertainties list.",
      "Give concise, specific analysis points that a student could learn for an exam. Avoid generic statements that could describe any piece.",
      "The student does not supply a question: the selected audio extract is the prompt. Generate exactly " + questionCount + " distinct short-answer listening questions from what can be heard in this extract. Include a variety of question forms, such as 'Name two melodic features heard in this extract' or 'Describe two rhythmic features'. Each question must have a list of acceptable points/answers and clear marking notes. The acceptable answers must be supported by the analysis and audible in the selected interval.",
      "Return only valid JSON with this shape:",
      '{"analysis":[{"heading":"Rhythm","points":[{"text":"...","subs":["..."]}]}],"questions":[{"question":"...","acceptedAnswers":["..."],"markingNotes":"..."}],"uncertainties":["..."]}.',
      "Use the section headings Rhythm, Melody, Harmony and tonality, Texture and instrumentation, Dynamics and expression, and Structure/phrasing when they are relevant; omit a heading if there is no useful evidence."
    ].join("\n");

    const generateRes = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/" + GEMINI_MODEL + ":generateContent",
      {
        method: "POST",
        headers: {
          "x-goog-api-key": geminiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          contents: [{
            role: "user",
            parts: [
              { fileData: { mimeType: "audio/mpeg", fileUri: geminiFile.uri } },
              { text: prompt },
            ],
          }],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.25,
          },
        }),
      },
    );
    if (!generateRes.ok) {
      throw new Error("Gemini could not analyse this audio (" + generateRes.status + "): " + await safeError(generateRes));
    }
    const response = await generateRes.json();
    const modelText = (response.candidates?.[0]?.content?.parts || [])
      .filter((part: any) => typeof part.text === "string" && !part.thought)
      .map((part: any) => part.text)
      .join("\n")
      .trim();
    const parsed = parseJsonObject(modelText);
    const analysis = Array.isArray(parsed.analysis) ? parsed.analysis.slice(0, 12) : [];
    const questions = Array.isArray(parsed.questions) ? parsed.questions.slice(0, 5) : [];
    const uncertainties = Array.isArray(parsed.uncertainties)
      ? parsed.uncertainties.map((item: unknown) => String(item)).filter(Boolean).slice(0, 10)
      : [];

    if (!analysis.length || !questions.length) {
      throw new Error("Gemini returned an incomplete musical analysis. Try another extract or a shorter passage.");
    }

    return jsonResponse({ analysis, questions, uncertainties }, 200);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return jsonResponse({ error: message }, 500);
  } finally {
    if (geminiFileName && geminiKey) {
      try {
        await fetch("https://generativelanguage.googleapis.com/v1beta/" + geminiFileName, {
          method: "DELETE",
          headers: { "x-goog-api-key": geminiKey },
        });
      } catch (_) {
        // The temporary Gemini copy may expire server-side even if cleanup fails.
      }
    }
  }
});

function jsonResponse(body: unknown, status: number) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
  });
}

async function safeError(response: Response) {
  try {
    const data = await response.json();
    return data?.error?.message || JSON.stringify(data);
  } catch (_) {
    return "";
  }
}

function parseJsonObject(text: string): any {
  try {
    return JSON.parse(text);
  } catch (_) {
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");
    if (start >= 0 && end > start) return JSON.parse(text.slice(start, end + 1));
    throw new Error("Gemini returned an invalid JSON analysis.");
  }
}
