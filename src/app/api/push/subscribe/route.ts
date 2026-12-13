import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const subscription = body?.subscription;
    if (!subscription?.endpoint || !subscription?.keys?.p256dh || !subscription?.keys?.auth) {
      return NextResponse.json({ error: "Érvénytelen push feliratkozás." }, { status: 400 });
    }
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SECRET_KEY;
    if (!url || !key) throw new Error("Supabase server configuration is missing");
    const supabase = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
    const { error } = await supabase.from("repwise_push_subscriptions").upsert(
      { endpoint: subscription.endpoint, subscription, updated_at: new Date().toISOString() },
      { onConflict: "endpoint" }
    );
    if (error) throw error;
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Repwise push subscription error:", error);
    return NextResponse.json({ error: "Az értesítések aktiválása nem sikerült." }, { status: 503 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const body = await request.json();
    if (typeof body?.endpoint !== "string") return NextResponse.json({ error: "Hiányzó endpoint." }, { status: 400 });
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SECRET_KEY;
    if (!url || !key) throw new Error("Supabase server configuration is missing");
    const supabase = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
    const { error } = await supabase.from("repwise_push_subscriptions").delete().eq("endpoint", body.endpoint);
    if (error) throw error;
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Repwise push unsubscribe error:", error);
    return NextResponse.json({ error: "A feliratkozás törlése nem sikerült." }, { status: 503 });
  }
}
