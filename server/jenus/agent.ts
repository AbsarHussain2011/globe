import { config } from '../config.js';
import { getJson } from '../lib/http.js';
import { HttpError } from '../lib/respond.js';
import { JENUS_PERSONA } from './persona.js';
import { TOOLS, TOOL_BY_NAME } from './tools.js';
import type { JenusRequest, JenusResponse } from '../../shared/types.js';

interface GPart { text?: string; thought?: boolean; functionCall?: { name: string; args?: Record<string, unknown> }; [k: string]: unknown }
interface GContent { role: 'user' | 'model'; parts: GPart[] }
interface GResponse { candidates?: { content?: GContent }[]; promptFeedback?: { blockReason?: string } }

const MAX_STEPS = 5;

function systemPrompt(focus: JenusRequest['focus']): string {
  const f = focus?.country
    ? `\nGlobe focus: the user is currently looking at ${focus.country}${focus.lat !== undefined && focus.lon !== undefined ? ` (centre ${focus.lat.toFixed(2)}, ${focus.lon.toFixed(2)})` : ''}.`
    : '\nGlobe focus: none selected (whole world).';
  return `${JENUS_PERSONA}\n\nCurrent time (UTC): ${new Date().toISOString()}${f}`;
}

/** Jenus: Gemini with function calling. Fetches live data via tools, then answers from it. */
export async function askJenus(req: JenusRequest): Promise<JenusResponse> {
  if (!config.geminiKey) throw new HttpError(503, 'Jenus is not configured: set GEMINI_API_KEY on the server.');

  const contents: GContent[] = (req.history ?? []).slice(-10).map((h) => ({
    role: h.role === 'model' ? 'model' : 'user',
    parts: [{ text: String(h.text).slice(0, 1500) }],
  }));
  contents.push({ role: 'user', parts: [{ text: req.question }] });

  const used = new Set<string>();
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${config.geminiModel}:generateContent`;

  for (let step = 0; step < MAX_STEPS; step++) {
    const body = {
      systemInstruction: { parts: [{ text: systemPrompt(req.focus) }] },
      contents,
      tools: [{ functionDeclarations: TOOLS.map((t) => t.declaration) }],
      generationConfig: { temperature: 0.3 },
    };
    const j = await getJson<GResponse>(
      url,
      { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': config.geminiKey }, body: JSON.stringify(body) },
      40_000,
    );

    const content = j.candidates?.[0]?.content;
    if (!content?.parts?.length) {
      return { answer: j.promptFeedback?.blockReason ? 'I cannot answer that request.' : 'No answer returned.', sources: [...used], at: new Date().toISOString() };
    }

    const calls = content.parts.filter((p) => p.functionCall);
    if (!calls.length) {
      const answer = content.parts.filter((p) => p.text && !p.thought).map((p) => p.text).join('').trim();
      return { answer: answer || 'No answer returned.', sources: [...used], at: new Date().toISOString() };
    }

    contents.push(content); // keep the model turn exactly as returned (thought signatures included)
    const results = await Promise.all(
      calls.map(async (p) => {
        const { name, args } = p.functionCall!;
        const tool = TOOL_BY_NAME.get(name);
        if (!tool) return { functionResponse: { name, response: { error: `Unknown tool ${name}` } } };
        used.add(tool.label);
        try {
          return { functionResponse: { name, response: { result: await tool.run(args ?? {}) } } };
        } catch (err) {
          return { functionResponse: { name, response: { error: err instanceof Error ? err.message : String(err) } } };
        }
      }),
    );
    contents.push({ role: 'user', parts: results });
  }
  return { answer: 'I needed too many data lookups to answer that. Try a narrower question.', sources: [...used], at: new Date().toISOString() };
}
