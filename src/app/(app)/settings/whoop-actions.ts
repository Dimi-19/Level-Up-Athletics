"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";

const WHOOP_AUTHORIZE_URL = "https://api.prod.whoop.com/oauth/oauth2/auth";
const SCOPES = "read:recovery read:sleep read:workout read:profile read:cycles offline";

function fail(message: string): never {
  redirect(`/settings?error=${encodeURIComponent(message)}`);
}

export async function connectWhoop() {
  const clientId = process.env.WHOOP_CLIENT_ID;
  if (!clientId) {
    fail("WHOOP isn't set up yet — add WHOOP_CLIENT_ID and WHOOP_CLIENT_SECRET to your environment variables.");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const state = crypto.randomUUID();
  const cookieStore = await cookies();
  cookieStore.set("whoop_oauth_state", state, { httpOnly: true, maxAge: 600, path: "/" });

  const redirectUri = process.env.WHOOP_REDIRECT_URI;
  if (!redirectUri) {
    fail("WHOOP_REDIRECT_URI is not set — it must exactly match the redirect URL registered in your WHOOP developer app.");
  }

  const url = new URL(WHOOP_AUTHORIZE_URL);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("scope", SCOPES);
  url.searchParams.set("state", state);

  redirect(url.toString());
}

export async function disconnectWhoop() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { error } = await supabase.from("whoop_connections").delete().eq("user_id", user.id);
  if (error) fail(error.message);
  revalidatePath("/settings");
}
