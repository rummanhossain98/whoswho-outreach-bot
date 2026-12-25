import { NextRequest, NextResponse } from "next/server";
import { getMsTokens } from "@/lib/session";

export async function POST(req: NextRequest) {
  const tokens = await getMsTokens();
  if (!tokens?.access_token) {
    return NextResponse.json({ ok: false, error: "Outlook not connected" }, { status: 401 });
  }

  const { to, subject, message } = await req.json();
  if (!to || !message) {
    return NextResponse.json({ ok: false, error: "Missing email or message" }, { status: 400 });
  }

  const res = await fetch("https://graph.microsoft.com/v1.0/me/sendMail", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${tokens.access_token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      message: {
        subject: subject || "Update",
        body: { contentType: "Text", content: message },
        toRecipients: [{ emailAddress: { address: to } }],
      },
      saveToSentItems: true,
    }),
  });

  if (res.status !== 202) {
    const errText = await res.text();
    return NextResponse.json({ ok: false, error: errText }, { status: res.status });
  }

  return NextResponse.json({ ok: true });
}