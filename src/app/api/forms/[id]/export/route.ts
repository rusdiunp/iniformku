import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatAnswer, parseFields, type AnswerValue } from "@/lib/forms";

function csvCell(s: string) {
  // Prevent spreadsheet formula injection, then quote.
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const form = await db.form.findFirst({ where: { id, userId: user.id } });
  if (!form) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const fields = parseFields(form.fields);
  const responses = await db.response.findMany({ where: { formId: id }, orderBy: { createdAt: "asc" } });

  const rows = [
    ["Submitted at", ...fields.map((f) => f.label)],
    ...responses.map((r) => {
      const data = JSON.parse(r.data) as Record<string, AnswerValue>;
      return [r.createdAt.toISOString(), ...fields.map((f) => formatAnswer(data[f.id]))];
    }),
  ];
  const csv = "﻿" + rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
  const filename = `${form.title.replace(/[^\w-]+/g, "_").slice(0, 50) || "responses"}.csv`;

  return new NextResponse(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${filename}"`,
    },
  });
}
