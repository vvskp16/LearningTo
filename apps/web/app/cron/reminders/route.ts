import { runReminders } from "@/lib/reminders/send";

// Vercel runs this once a day (vercel.json "crons"), with CRON_SECRET as a bearer token.
// Design-system "Bringing learners back": at most one reminder a day, only when a check is ready.
export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Not found", { status: 404 });
  }
  const api = process.env.LEARNINGTO_API_ORIGIN;
  const shared = process.env.LEARNINGTO_REMINDER_SECRET;
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!api || !shared || !publicKey || !privateKey) {
    return Response.json({ skipped: "Reminders aren't set up yet." });
  }
  const subject = process.env.VAPID_SUBJECT ?? "https://learningto.vercel.app";
  const result = await runReminders({ api, secret: shared, vapid: { publicKey, privateKey, subject } });
  return Response.json(result);
}
