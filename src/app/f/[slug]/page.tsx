import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { parseFields } from "@/lib/forms";
import { isMainHost, normalizeHost } from "@/lib/host";
import { FormRenderer } from "@/components/form-renderer";

export const dynamic = "force-dynamic";

async function loadForm(slug: string) {
  const form = await db.form.findUnique({ where: { slug } });
  if (!form) return null;

  // On a custom domain, only serve forms owned by that domain's owner.
  const host = normalizeHost((await headers()).get("host"));
  if (!isMainHost(host)) {
    const domain = await db.domain.findUnique({ where: { hostname: host } });
    if (!domain?.verified || domain.userId !== form.userId) return null;
  }
  return form;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const form = await loadForm((await params).slug);
  if (!form?.published) return { title: "Form not found" };
  return { title: form.title, description: form.description.slice(0, 200) };
}

export default async function PublicFormPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const form = await loadForm(slug);
  if (!form) notFound();

  let ownerPreview = false;
  if (!form.published) {
    const user = await getCurrentUser();
    if (user?.id !== form.userId) notFound();
    ownerPreview = true;
  }

  return (
    <main className="min-h-screen bg-brand-50/60 px-4 py-10">
      <div className="mx-auto max-w-2xl">
        {ownerPreview && (
          <p className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
            This form is a draft. Only you can see it — publish it to collect responses.
          </p>
        )}
        <FormRenderer
          slug={form.slug}
          title={form.title}
          description={form.description}
          fields={parseFields(form.fields)}
          successMessage={form.successMessage}
          preview={ownerPreview}
          closed={!form.acceptResponses}
        />
        <p className="mt-8 text-center text-xs text-slate-400">Made with Iniformku</p>
      </div>
    </main>
  );
}
