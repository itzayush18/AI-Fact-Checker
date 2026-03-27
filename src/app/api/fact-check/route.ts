import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const maxDuration = 120;

const INVOKE_URL = "https://integrate.api.nvidia.com/v1/chat/completions";

const SYSTEM_PROMPT = `You are an expert fact-checker and journalist. Your task is to analyze the provided text and identify specific factual claims. For each claim:

1. Identify the claim clearly
2. Rate it as: VERIFIED ✓, MISLEADING ⚠, FALSE ✗, or UNVERIFIABLE ?
3. Provide a confidence score (0-100%)
4. Give a brief explanation (2-3 sentences)
5. List potential sources or references that could verify it

Format your response as valid JSON array with this exact structure:
[
  {
    "id": 1,
    "claim": "The exact claim text from the article",
    "verdict": "VERIFIED" | "MISLEADING" | "FALSE" | "UNVERIFIABLE",
    "confidence": 85,
    "explanation": "Your explanation here",
    "sources": ["Source 1", "Source 2"],
    "category": "Science" | "Politics" | "Health" | "Technology" | "History" | "Economics" | "Other",
    "severity": "low" | "medium" | "high"
  }
]

Focus on factual, verifiable claims. Ignore opinions. You MUST extract exactly 5-8 key claims from the text. Return ONLY the valid JSON array, no other text before or after.`;

export async function POST(req: NextRequest) {
  try {
    const { text } = await req.json();

    if (!text || text.trim().length < 10) {
      return NextResponse.json({ error: 'Please provide text to fact-check.' }, { status: 400 });
    }

    const apiKey = process.env.NVIDIA_API_KEY;
    if (!apiKey || apiKey === 'your_nvidia_api_key_here') {
      return NextResponse.json({ error: 'NVIDIA API key not configured. Please set NVIDIA_API_KEY in .env.local' }, { status: 500 });
    }

    const payload = {
      model: "qwen/qwen3.5-122b-a10b",
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: `Fact-check the following text:\n\n${text}` }
      ],
      max_tokens: 4096, // Reduced from 16384 for faster initial response
      temperature: 0.60,
      top_p: 0.95,
      stream: true,
    };

    console.log(`Sending fact-check request for text (${text.length} chars) to model: ${payload.model}`);
    const response = await fetch(INVOKE_URL, {
      method: 'POST',
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Accept": "text/event-stream",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      console.error('NVIDIA API Error:', response.status, errorData);
      return NextResponse.json(
        { error: `Model API returned ${response.status}. ${errorData.message || ''}` },
        { status: 500 }
      );
    }

    const encoder = new TextEncoder();
    const decoder = new TextDecoder();
    const stream = new ReadableStream({
      async start(controller) {
        if (!response.body) {
          controller.close();
          return;
        }

        const reader = response.body.getReader();
        let buffer = '';

        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n');
            buffer = lines.pop() || '';

            for (const line of lines) {
              const trimmed = line.trim();
              if (!trimmed || !trimmed.startsWith('data: ')) continue;
              const data = trimmed.slice(6);
              if (data === '[DONE]') {
                controller.close();
                return;
              }
              try {
                const parsed = JSON.parse(data);
                const content = parsed.choices?.[0]?.delta?.content || '';
                if (content) {
                  controller.enqueue(encoder.encode(content));
                }
              } catch {
                // skip malformed chunks
              }
            }
          }
        } catch (err) {
          controller.error(err);
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Transfer-Encoding': 'chunked',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
      },
    });
  } catch (error: unknown) {
    console.error('Fact-check API error:', error);
    // If it's an axios error, log the response body for debugging
    if (error && typeof error === 'object' && 'response' in error) {
      const axiosErr = error as { response?: { status?: number; data?: unknown } };
      console.error('API response status:', axiosErr.response?.status);
      console.error('API response body:', JSON.stringify(axiosErr.response?.data));
      const status = axiosErr.response?.status ?? 500;
      return NextResponse.json(
        { error: `Model API returned ${status}. Check server logs for details.` },
        { status: 500 }
      );
    }
    const errMsg = error instanceof Error ? error.message : 'Internal server error';
    return NextResponse.json({ error: errMsg }, { status: 500 });
  }
}
