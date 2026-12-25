import { cookies } from "next/headers";

export interface MsTokens {
  access_token: string;
  refresh_token?: string;
  expires_at: number;
}

const COOKIE_NAME = "ms_tokens";

export async function getMsTokens(): Promise<MsTokens | null> {
  const store = await cookies();
  const raw = store.get(COOKIE_NAME)?.value;
  if (!raw) return null;
  try {
    return JSON.parse(Buffer.from(raw, "base64url").toString("utf8")) as MsTokens;
  } catch {
    return null;
  }
}

export async function setMsTokens(tokens: MsTokens) {
  const store = await cookies();
  const encoded = Buffer.from(JSON.stringify(tokens), "utf8").toString("base64url");
  store.set(COOKIE_NAME, encoded, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 14,
  });
}