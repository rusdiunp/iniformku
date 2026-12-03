import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { FIELD_TYPES, newFieldId, type FormContent } from "./forms";

// Schema the model must fill. Kept flat and fully required so structured outputs can
// enforce it; ids are assigned server-side.
const AiForm = z.object({
  title: z.string(),
  description: z.string(),
  fields: z.array(
    z.object({
      type: z.enum(FIELD_TYPES),
      label: z.string(),
      description: z.string(),
      required: z.boolean(),
      placeholder: z.string(),
      options: z.array(z.string()),
    }),
  ),
});

const SYSTEM = `You design online forms (surveys, registrations, quizzes, feedback, orders) for a Google-Forms-like builder.

Field types you can use:
- short_text: one-line free text (names, short answers)
- long_text: multi-line free text (comments, explanations)
- email, phone, number, date: typed inputs
- single_choice: radio buttons, pick one
- multiple_choice: checkboxes, pick many
- dropdown: pick one from a long list (use when there are more than ~6 options)
- rating: 1 to 5 stars

Guidelines:
- Write the form in the same language as the user's request.
- Ask only what the stated purpose needs; usually 4 to 15 questions.
- Put identifying questions (name, email) first when the form needs them.
- Mark a field required only when the form cannot work without it.
- "options" must be non-empty for single_choice, multiple_choice and dropdown, and an empty array for every other type.
- "description" and "placeholder" may be empty strings; use them for short helpful hints only.
- The form description should be one or two sentences telling respondents what the form is for.`;

export class AiError extends Error {}

export function aiEnabled(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
}

let client: Anthropic | null = null;
function getClient() {
  client ??= new Anthropic();
  return client;
}

/**
 * Generate a new form from a prompt, or revise an existing one when `current` is given.
 */
export async function generateForm(prompt: string, current?: FormContent): Promise<FormContent> {
  if (!aiEnabled()) throw new AiError("AI is not configured. Set ANTHROPIC_API_KEY on the server.");

  const userContent = current
    ? `Here is the current form as JSON:\n\n${JSON.stringify(
        { title: current.title, description: current.description, fields: current.fields.map(({ id: _id, ...f }) => f) },
        null,
        2,
      )}\n\nRevise it according to this instruction and return the complete updated form:\n\n${prompt}`
    : `Create a form for this request:\n\n${prompt}`;

  let response;
  try {
    response = await getClient().beta.messages.parse({
      model: process.env.AI_MODEL || "claude-opus-5-5",
      max_tokens: 16000,
      // If the primary model declines, the API retries on a suitable fallback model.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: betaZodOutputFormat(AiForm) },
      system: SYSTEM,
      messages: [{ role: "user", content: userContent }],
    });
  } catch (err) {
    if (err instanceof Anthropic.AuthenticationError) throw new AiError("Invalid Anthropic API key.");
    if (err instanceof Anthropic.RateLimitError) throw new AiError("AI is busy right now, try again in a moment.");
    if (err instanceof Anthropic.APIError) throw new AiError(`AI request failed (${err.status ?? "network"}).`);
    throw err;
  }

  if (response.stop_reason === "refusal") throw new AiError("The AI declined to create this form.");
  if (response.stop_reason === "max_tokens") throw new AiError("The form was too long to generate. Try a narrower prompt.");
  const out = response.parsed_output;
  if (!out) throw new AiError("The AI returned an invalid form. Please try again.");

  // Map back onto existing ids when revising so collected responses stay aligned by position/label.
  const existingByLabel = new Map(current?.fields.map((f) => [f.label.trim().toLowerCase(), f.id]) ?? []);

  return {
    title: out.title.slice(0, 200) || "Untitled form",
    description: out.description.slice(0, 5000),
    fields: out.fields.slice(0, 100).map((f) => {
      const isChoice = f.type === "single_choice" || f.type === "multiple_choice" || f.type === "dropdown";
      const options = isChoice ? f.options.filter(Boolean).slice(0, 50) : [];
      return {
        id: existingByLabel.get(f.label.trim().toLowerCase()) ?? newFieldId(),
        type: isChoice && options.length === 0 ? "short_text" : f.type,
        label: f.label.slice(0, 500),
        description: f.description.slice(0, 2000),
        required: f.required,
        placeholder: f.placeholder.slice(0, 200),
        options,
      };
    }),
  };
}
