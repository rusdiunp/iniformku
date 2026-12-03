import { notFound } from "next/navigation";
import { aiEnabled } from "@/lib/ai";
import { getAiQuota } from "@/lib/ai-quota";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { parseFields } from "@/lib/forms";
import { appUrl } from "@/lib/host";
import { FormBuilder } from "./form-builder";

export default async function EditFormPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const form = await db.form.findFirst({
    where: { id, userId: user.id },
    include: { _count: { select: { responses: true } } },
  });
  if (!form) notFound();

  return (
    <FormBuilder
      form={{
        id: form.id,
        slug: form.slug,
        title: form.title,
        description: form.description,
        fields: parseFields(form.fields),
        successMessage: form.successMessage,
        published: form.published,
        acceptResponses: form.acceptResponses,
      }}
      publicUrl={`${appUrl()}/f/${form.slug}`}
      responseCount={form._count.responses}
      aiEnabled={aiEnabled()}
      aiQuota={await getAiQuota(user.id)}
    />
  );
}
