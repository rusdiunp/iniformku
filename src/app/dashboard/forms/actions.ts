"use server";

import { customAlphabet } from "nanoid";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { AiError, generateForm } from "@/lib/ai";
import { getAiQuota, withAiQuota, type AiQuota } from "@/lib/ai-quota";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { blankField, formContentSchema, type FormContent } from "@/lib/forms";

const slugId = customAlphabet("23456789abcdefghijkmnpqrstuvwxyz", 10);

async function ownForm(id: string) {
  const user = await requireUser();
  const form = await db.form.findFirst({ where: { id, userId: user.id } });
  if (!form) throw new Error("Form not found");
  return form;
}

async function insertForm(userId: string, content: FormContent) {
  return db.form.create({
    data: {
      userId,
      slug: slugId(),
      title: content.title,
      description: content.description,
      fields: JSON.stringify(content.fields),
    },
  });
}

export async function createBlankForm() {
  const user = await requireUser();
  const form = await insertForm(user.id, {
    title: "Untitled form",
    description: "",
    fields: [blankField("short_text")],
  });
  redirect(`/dashboard/forms/${form.id}`);
}

export type PromptState = { error?: string; prompt?: string } | undefined;

export async function createFormFromPrompt(_prev: PromptState, formData: FormData): Promise<PromptState> {
  const user = await requireUser();
  const prompt = String(formData.get("prompt") ?? "").trim();
  if (prompt.length < 5) return { error: "Describe the form you want in a sentence or two.", prompt };
  if (prompt.length > 4000) return { error: "Prompt is too long (max 4000 characters).", prompt };

  let content: FormContent;
  try {
    content = await withAiQuota(user.id, () => generateForm(prompt));
  } catch (err) {
    if (err instanceof AiError) return { error: err.message, prompt };
    console.error(err);
    return { error: "Something went wrong while generating the form.", prompt };
  }
  const form = await insertForm(user.id, content);
  redirect(`/dashboard/forms/${form.id}`);
}

const saveSchema = formContentSchema.extend({
  successMessage: z.string().max(1000),
  acceptResponses: z.boolean(),
});

export async function saveForm(id: string, input: z.infer<typeof saveSchema>) {
  await ownForm(id);
  const parsed = saveSchema.safeParse(input);
  if (!parsed.success) return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Invalid form" };
  const ids = new Set(parsed.data.fields.map((f) => f.id));
  if (ids.size !== parsed.data.fields.length) return { ok: false as const, error: "Duplicate field ids" };

  await db.form.update({
    where: { id },
    data: {
      title: parsed.data.title,
      description: parsed.data.description,
      fields: JSON.stringify(parsed.data.fields),
      successMessage: parsed.data.successMessage,
      acceptResponses: parsed.data.acceptResponses,
    },
  });
  revalidatePath(`/dashboard/forms/${id}`);
  return { ok: true as const };
}

export type ReviseResult =
  | { ok: true; content: FormContent; quota: AiQuota }
  | { ok: false; error: string; quota?: AiQuota };

export async function reviseFormWithAI(id: string, current: FormContent, instruction: string): Promise<ReviseResult> {
  const form = await ownForm(id);
  const text = instruction.trim();
  if (!text) return { ok: false, error: "Tell the AI what to change." };
  const parsed = formContentSchema.safeParse(current);
  if (!parsed.success) return { ok: false, error: "Current form is invalid." };
  try {
    const content = await withAiQuota(form.userId, () => generateForm(text.slice(0, 4000), parsed.data));
    return { ok: true, content, quota: await getAiQuota(form.userId) };
  } catch (err) {
    const quota = await getAiQuota(form.userId);
    if (err instanceof AiError) return { ok: false, error: err.message, quota };
    console.error(err);
    return { ok: false, error: "Something went wrong while revising the form.", quota };
  }
}

export async function setPublished(id: string, published: boolean) {
  await ownForm(id);
  await db.form.update({ where: { id }, data: { published } });
  revalidatePath(`/dashboard/forms/${id}`);
  revalidatePath("/dashboard");
}

export async function deleteForm(id: string) {
  await ownForm(id);
  await db.form.delete({ where: { id } });
  revalidatePath("/dashboard");
  redirect("/dashboard");
}

export async function deleteResponse(formId: string, responseId: string) {
  await ownForm(formId);
  await db.response.deleteMany({ where: { id: responseId, formId } });
  revalidatePath(`/dashboard/forms/${formId}/responses`);
}
