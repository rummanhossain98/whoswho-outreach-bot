import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  const { phoneE164, name, message } = await req.json();
  if (!phoneE164) {
    return NextResponse.json({ ok: false, error: "Invalid or missing phone" }, { status: 400 });
  }

  const phoneNumberId = process.env.WA_PHONE_NUMBER_ID;
  const token = process.env.WA_ACCESS_TOKEN;
  const templateName = process.env.WA_TEMPLATE_NAME || "outreach_template";
  const lang = process.env.WA_TEMPLATE_LANG || "en";

  if (!phoneNumberId || !token) {
    return NextResponse.json({ ok: false, error: "WhatsApp API env vars missing" }, { status: 500 });
  }

  const res = await fetch(`https://graph.facebook.com/v22.0/${phoneNumberId}/messages`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to: String(phoneE164).replace(/^\+/, ""),
      type: "template",
      template: {
        name: templateName,
        language: { code: lang },
        components: [
          {
            type: "body",
            parameters: [
              { type: "text", text: name || "there" },
              { type: "text", text: message || "" },
            ],
          },
        ],
      },
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    return NextResponse.json(
      { ok: false, error: data?.error?.message || "WhatsApp send failed" },
      { status: res.status }
    );
  }

  return NextResponse.json({ ok: true, id: data?.messages?.[0]?.id });
}