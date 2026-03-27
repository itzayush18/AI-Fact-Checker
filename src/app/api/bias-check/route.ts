import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';

const INVOKE_URL = "https://integrate.api.nvidia.com/v1/chat/completions";

const BIAS_PROMPT = `You are an expert media bias analyst. Analyze the provided text for linguistic bias, framing, and emotional manipulation.

Format your response as valid JSON with this structure:
{
  "biasScore": 0-100,
  "lean": "Left" | "Right" | "Center" | "Unknown",
  "sentiment": "Positive" | "Negative" | "Neutral",
  "keyFindings": ["Finding 1", "Finding 2"],
  "framingAnalysis": "A brief paragraph explaining how the story is framed.",
  "loadedWords": ["word1", "word2"]
}

Return ONLY the JSON.`;

export async function POST(req: NextRequest) {
  try {
    const { text } = await req.json();
    const apiKey = process.env.NVIDIA_API_KEY;

    const payload = {
      model: "qwen/qwq-32b", // Using a slightly smaller model for speed
      messages: [
        { role: "system", content: BIAS_PROMPT },
        { role: "user", content: `Analyze this text for bias:\n\n${text}` }
      ],
      max_tokens: 1024,
      stream: false,
    };

    const res = await fetch(INVOKE_URL, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const err = await res.json();
      return NextResponse.json({ error: err.message || "API Error" }, { status: 500 });
    }

    const data = await res.json();
    const content = data.choices[0].message.content;
    
    // Simple JSON extraction
    const match = content.match(/\{[\s\S]*\}/);
    const parsed = match ? JSON.parse(match[0]) : null;

    if (!parsed) throw new Error("AI failed to return valid JSON");

    return NextResponse.json(parsed);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
