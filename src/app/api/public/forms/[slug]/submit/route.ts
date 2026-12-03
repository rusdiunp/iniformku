import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { parseFields, validateAnswers } from "@/lib/forms";

export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const form = await db.form.findUnique({ where: { slug } });
  if (!form || !form.published) return NextResponse.json({ error: "Form not found" }, { status: 404 });
  if (!form.acceptResponses) {
    return NextResponse.json({ error: "This form is no longer accepting responses." }, { status: 403 });
  }

  const text = await req.text();
  if (text.length > 200_000) return NextResponse.json({ error: "Submission too large" }, { status: 413 });

  let body: { answers?: Record<string, unknown>; website?: string };
  try {
    body = JSON.parse(text);
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  // Honeypot filled: pretend success, store nothing.
  if (body.website) return NextResponse.json({ ok: true });

  const result = validateAnswers(parseFields(form.fields), body.answers ?? {});
  if (!result.ok) {
    return NextResponse.json({ error: "Please fix the highlighted questions.", errors: result.errors }, { status: 422 });
  }

  await db.response.create({ data: { formId: form.id, data: JSON.stringify(result.data) } });
  return NextResponse.json({ ok: true });
}
