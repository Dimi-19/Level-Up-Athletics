import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";

const WHOOP_TOKEN_URL = "https://api.prod.whoop.com/oauth/oauth2/token";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const state = request.nextUrl.searchParams.get("state");
  const oauthError = request.nextUrl.searchParams.get("error");

  const cookieStore = await cookies();
  const expectedState = cookieStore.get("whoop_oauth_state")?.value;
  cookieStore.delete("whoop_oauth_state");

  const fail = (message: string) =>
    NextResponse.redirect(new URL(`/settings?error=${encodeURIComponent(message)}`, request.url));

  if (oauthError) return fail(`WHOOP declined the connection: ${oauthError}`);
  if (!code || !state) return fail("WHOOP didn't return the expected authorization code.");
  if (!expectedState || state !== expectedState) return fail("The WHOOP connection request expired or was invalid — try again.");

  const clientId = process.env.WHOOP_CLIENT_ID;
  const clientSecret = process.env.WHOOP_CLIENT_SECRET;
  const redirectUri = process.env.WHOOP_REDIRECT_URI;
  if (!clientId || !clientSecret || !redirectUri) {
    return fail("WHOOP isn't fully configured on the server.");
  }

  let tokenResponse: Response;
  try {
    tokenResponse = await fetch(WHOOP_TOKEN_URL, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: redirectUri,
        client_id: clientId,
        client_secret: clientSecret,
      }),
    });
  } catch {
    return fail("Couldn't reach WHOOP to finish connecting.");
  }

  if (!tokenResponse.ok) {
    const body = await tokenResponse.text().catch(() => "");
    return fail(`WHOOP rejected the connection (${tokenResponse.status}): ${body.slice(0, 200)}`);
  }

  const tokens = await tokenResponse.json();
  const accessToken: string | undefined = tokens.access_token;
  const refreshToken: string | undefined = tokens.refresh_token;
  const expiresIn: number = tokens.expires_in ?? 3600;

  if (!accessToken || !refreshToken) {
    return fail("WHOOP's response didn't include the expected tokens.");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return fail("You're signed out — log back in and try connecting WHOOP again.");

  const expiresAt = new Date(Date.now() + expiresIn * 1000).toISOString();

  const { error } = await supabase.from("whoop_connections").upsert(
    {
      user_id: user.id,
      access_token: accessToken,
      refresh_token: refreshToken,
      expires_at: expiresAt,
    },
    { onConflict: "user_id" },
  );

  if (error) return fail(error.message);

  return NextResponse.redirect(new URL("/settings?notice=WHOOP connected", request.url));
}
