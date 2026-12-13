import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import webpush from "web-push";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

type Appointment = { id: string; guestId: string; guestName: string; dateKey: string; startTime: string; endTime: string };
type PushMessage = { key: string; title: string; body: string };

function budapestParts(date: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Budapest", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(date);
  const get = (type: string) => parts.find(part => part.type === type)?.value || "";
  return { dateKey: `${get("year")}-${get("month")}-${get("day")}`, time: `${get("hour")}:${get("minute")}` };
}

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const supabaseUrl = process.env.SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_SECRET_KEY;
    const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    const privateKey = process.env.VAPID_PRIVATE_KEY;
    if (!supabaseUrl || !supabaseKey || !publicKey || !privateKey) throw new Error("Push environment variables are missing");
    webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:hello@repwise.app", publicKey, privateKey);
    const supabase = createClient(supabaseUrl, supabaseKey, { auth: { autoRefreshToken: false, persistSession: false } });
    const [{ data: row, error: dataError }, { data: subscriptions, error: subscriptionError }] = await Promise.all([
      supabase.from("repwise_data").select("data").eq("id", "primary").maybeSingle(),
      supabase.from("repwise_push_subscriptions").select("endpoint,subscription"),
    ]);
    if (dataError) throw dataError;
    if (subscriptionError) throw subscriptionError;
    if (!subscriptions?.length) return NextResponse.json({ success: true, sent: 0, reason: "no subscriptions" });

    const data = row?.data || {};
    const guests = Array.isArray(data.guests) ? data.guests : [];
    const activeGuestIds = new Set(guests.filter((guest: any) => guest.isActive !== false).map((guest: any) => guest.id));
    const appointments: Appointment[] = Array.isArray(data.appointments) ? data.appointments : [];
    const now = new Date();
    const { dateKey, time } = budapestParts(now);
    const messages: PushMessage[] = [];

    const todayAppointments = appointments.filter(item => item.dateKey === dateKey && activeGuestIds.has(item.guestId));
    if (time === "09:00" && todayAppointments.length) {
      messages.push({ key: `morning:${dateKey}`, title: "Jó reggelt! ☀️", body: `Ma ${todayAppointments.length} edzésed van.` });
    }

    for (const appointment of appointments) {
      if (!activeGuestIds.has(appointment.guestId)) continue;
      const start = new Date(`${appointment.dateKey}T${appointment.startTime}:00+01:00`);
      // Calculate the reminder against Budapest wall-clock time, independent of DST.
      const [hour, minute] = appointment.startTime.split(":").map(Number);
      const oneHourBefore = new Date(Date.UTC(2000, 0, 1, hour, minute) - 60 * 60 * 1000);
      const reminderTime = `${String(oneHourBefore.getUTCHours()).padStart(2, "0")}:${String(oneHourBefore.getUTCMinutes()).padStart(2, "0")}`;
      if (appointment.dateKey === dateKey && time === reminderTime) {
        messages.push({ key: `before:${appointment.id}:${appointment.dateKey}`, title: "Hamarosan kezdődik az edzés", body: `${appointment.guestName} · Kezdés: ${appointment.startTime}` });
      }
      if (appointment.dateKey === dateKey && time === appointment.endTime) {
        messages.push({ key: `end:${appointment.id}:${appointment.dateKey}`, title: "Edzés vége 💪", body: "Ne felejtsd el rögzíteni a fizetést!" });
      }
    }

    if (time === "20:00" && data.day?.dateKey === dateKey && !data.day?.closedAt) {
      messages.push({ key: `day-close:${dateKey}`, title: "Napi zárás emlékeztető", body: "A mai napod még nincs lezárva a Repwise-ban." });
    }

    let sent = 0;
    for (const message of messages) {
      const { data: existing, error: lookupError } = await supabase.from("repwise_push_log").select("dedupe_key").eq("dedupe_key", message.key).maybeSingle();
      if (lookupError) throw lookupError;
      if (existing) continue;
      const results = await Promise.allSettled(subscriptions.map(async (entry: any) => {
        try {
          await webpush.sendNotification(entry.subscription, JSON.stringify({ title: message.title, body: message.body, tag: message.key, url: "/" }));
          sent += 1;
        } catch (error: any) {
          if (error?.statusCode === 404 || error?.statusCode === 410) {
            await supabase.from("repwise_push_subscriptions").delete().eq("endpoint", entry.endpoint);
          } else {
            throw error;
          }
        }
      }));
      const failed = results.find(result => result.status === "rejected") as PromiseRejectedResult | undefined;
      if (failed) throw failed.reason;
      const { error: logError } = await supabase.from("repwise_push_log").insert({ dedupe_key: message.key, sent_at: new Date().toISOString() });
      if (logError) throw logError;
    }
    return NextResponse.json({ success: true, sent, checkedAt: now.toISOString() });
  } catch (error) {
    console.error("Repwise push cron error:", error);
    return NextResponse.json({ error: "Push dispatch failed" }, { status: 500 });
  }
}
