// Form field model shared by the builder, the public form, the AI generator and the API.
import { z } from "zod";

export const FIELD_TYPES = [
  "short_text",
  "long_text",
  "email",
  "number",
  "phone",
  "date",
  "single_choice",
  "multiple_choice",
  "dropdown",
  "rating",
] as const;

export type FieldType = (typeof FIELD_TYPES)[number];

export const FIELD_LABELS: Record<FieldType, string> = {
  short_text: "Short answer",
  long_text: "Paragraph",
  email: "Email",
  number: "Number",
  phone: "Phone",
  date: "Date",
  single_choice: "Multiple choice (one)",
  multiple_choice: "Checkboxes (many)",
  dropdown: "Dropdown",
  rating: "Rating (1–5)",
};

export const CHOICE_TYPES: FieldType[] = ["single_choice", "multiple_choice", "dropdown"];

export const fieldSchema = z.object({
  id: z.string().min(1).max(64),
  type: z.enum(FIELD_TYPES),
  label: z.string().max(500),
  description: z.string().max(2000),
  required: z.boolean(),
  placeholder: z.string().max(200),
  options: z.array(z.string().max(200)).max(50),
});

export type FormField = z.infer<typeof fieldSchema>;

export const formContentSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(5000),
  fields: z.array(fieldSchema).max(100),
});

export type FormContent = z.infer<typeof formContentSchema>;

export function newFieldId(): string {
  return "f_" + Math.random().toString(36).slice(2, 10);
}

export function blankField(type: FieldType = "short_text"): FormField {
  return {
    id: newFieldId(),
    type,
    label: "Untitled question",
    description: "",
    required: false,
    placeholder: "",
    options: CHOICE_TYPES.includes(type) ? ["Option 1", "Option 2"] : [],
  };
}

export function parseFields(json: string): FormField[] {
  try {
    const parsed = z.array(fieldSchema).safeParse(JSON.parse(json));
    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
}

export type AnswerValue = string | string[] | number | null;

/**
 * Validate a submission against the form's fields. Returns cleaned answers or
 * a map of field id -> error message.
 */
export function validateAnswers(
  fields: FormField[],
  raw: Record<string, unknown>,
): { ok: true; data: Record<string, AnswerValue> } | { ok: false; errors: Record<string, string> } {
  const data: Record<string, AnswerValue> = {};
  const errors: Record<string, string> = {};

  for (const f of fields) {
    const v = raw[f.id];
    const empty = v === undefined || v === null || v === "" || (Array.isArray(v) && v.length === 0);
    if (empty) {
      if (f.required) errors[f.id] = "This question is required";
      data[f.id] = null;
      continue;
    }

    switch (f.type) {
      case "multiple_choice": {
        const arr = Array.isArray(v) ? v.map(String) : [String(v)];
        if (arr.some((x) => !f.options.includes(x))) errors[f.id] = "Invalid option";
        data[f.id] = arr;
        break;
      }
      case "single_choice":
      case "dropdown": {
        const s = String(v);
        if (!f.options.includes(s)) errors[f.id] = "Invalid option";
        data[f.id] = s;
        break;
      }
      case "number": {
        const n = Number(v);
        if (!Number.isFinite(n)) errors[f.id] = "Must be a number";
        data[f.id] = n;
        break;
      }
      case "rating": {
        const n = Number(v);
        if (!Number.isInteger(n) || n < 1 || n > 5) errors[f.id] = "Pick a rating from 1 to 5";
        data[f.id] = n;
        break;
      }
      case "email": {
        const s = String(v).trim();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) errors[f.id] = "Enter a valid email";
        data[f.id] = s;
        break;
      }
      case "date": {
        const s = String(v);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) errors[f.id] = "Enter a valid date";
        data[f.id] = s;
        break;
      }
      default: {
        const s = String(v);
        if (s.length > 10000) errors[f.id] = "Answer is too long";
        data[f.id] = s;
      }
    }
  }

  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, data };
}

export function formatAnswer(v: AnswerValue | undefined): string {
  if (v === null || v === undefined) return "";
  if (Array.isArray(v)) return v.join(", ");
  return String(v);
}
