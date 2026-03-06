import { NextResponse } from "next/server";
import OpenAI from "openai";

export async function POST(request: Request) {
  try {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "OPENAI_API_KEY is not set. Add it to .env.local." },
        { status: 503 }
      );
    }

    let body: { task?: string };
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON body" },
        { status: 400 }
      );
    }

    const task = typeof body.task === "string" ? body.task.trim() : "";
    if (!task) {
      return NextResponse.json(
        { error: "Missing or empty 'task' in request body" },
        { status: 400 }
      );
    }

    const openai = new OpenAI({ apiKey });

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content: `You are a task planner. Given a single task, respond with a JSON array of 3 to 7 concrete subtasks that break it down. Each subtask should be a short, actionable string. Reply with ONLY the JSON array, no markdown or other text. Example: ["Subtask 1","Subtask 2","Subtask 3"]`,
        },
        {
          role: "user",
          content: task,
        },
      ],
      temperature: 0.3,
    });

    const raw = completion.choices[0]?.message?.content?.trim() ?? "";
    const json = raw.replace(/^```json\s*|\s*```$/g, "").trim();
    const subtasks = JSON.parse(json) as unknown;

    if (!Array.isArray(subtasks)) {
      return NextResponse.json(
        { error: "API did not return an array" },
        { status: 502 }
      );
    }

    const list = subtasks
      .filter((s): s is string => typeof s === "string")
      .map((s) => String(s).trim())
      .filter(Boolean);

    return NextResponse.json({ subtasks: list });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "OpenAI request failed";
    const status =
      typeof (err as { status?: number }).status === "number"
        ? (err as { status: number }).status
        : 502;
    const isQuotaError =
      status === 429 ||
      /429|quota|billing|exceeded/i.test(message);
    if (isQuotaError) {
      return NextResponse.json(
        {
          error:
            "OpenAI の利用枠を超えました。プランと支払い設定を確認するか、しばらく時間をおいて再試行してください。",
        },
        { status: 429 }
      );
    }
    return NextResponse.json({ error: message }, { status });
  }
}
