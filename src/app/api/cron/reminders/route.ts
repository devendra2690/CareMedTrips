import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { sendNotification } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { isDatabaseUnavailableError } from "@/lib/queries/portal";

function isAuthorizedCron(request: Request): boolean {
  const configuredSecret = process.env.CRON_SECRET?.trim();
  if (!configuredSecret) return false;

  const authHeader = request.headers.get("authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) return false;

  const provided = authHeader.slice("Bearer ".length).trim();
  const a = Buffer.from(provided);
  const b = Buffer.from(configuredSecret);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

async function runRemindersCron(request: Request) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized" },
      { status: 401 },
    );
  }

  const now = new Date();
  let processed = 0;
  let sent = 0;
  let failed = 0;

  try {
    const dueReminders = await prisma.followUpReminder.findMany({
      where: {
        status: "PENDING",
        remindAtUtc: { lte: now },
      },
      orderBy: { remindAtUtc: "asc" },
      take: 100,
      select: {
        id: true,
        channel: true,
        recipientRole: true,
        remindAtUtc: true,
        appointment: {
          select: {
            id: true,
            appointmentType: true,
            scheduledStartUtc: true,
            meetingUrl: true,
            patient: {
              select: {
                id: true,
                fullName: true,
                email: true,
                phoneE164: true,
              },
            },
            doctor: {
              select: {
                fullName: true,
              },
            },
          },
        },
      },
    });

    for (const reminder of dueReminders) {
      processed += 1;
      try {
        const channel = reminder.channel === "email" ? "email" : "whatsapp";
        await sendNotification({
          recipientUserId: reminder.appointment.patient.id,
          recipientEmail: reminder.appointment.patient.email,
          recipientPhoneE164: reminder.appointment.patient.phoneE164,
          channel,
          templateName: "FOLLOW_UP_REMINDER",
          payload: {
            reminderId: reminder.id,
            appointmentId: reminder.appointment.id,
            appointmentType: reminder.appointment.appointmentType,
            patientName: reminder.appointment.patient.fullName,
            doctorName: reminder.appointment.doctor.fullName,
            scheduledStartUtc: reminder.appointment.scheduledStartUtc.toISOString(),
            meetingUrl: reminder.appointment.meetingUrl,
          },
        });

        await prisma.followUpReminder.update({
          where: { id: reminder.id },
          data: {
            status: "SENT",
            sentAt: new Date(),
          },
        });
        sent += 1;
      } catch (err) {
        failed += 1;
        console.error(`Failed processing reminder ${reminder.id}:`, err);
        await prisma.followUpReminder.update({
          where: { id: reminder.id },
          data: { status: "FAILED" },
        });
      }
    }

    return NextResponse.json({
      ok: true,
      processed,
      sent,
      failed,
    });
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return NextResponse.json(
        { ok: false, error: "Database is not connected yet." },
        { status: 503 },
      );
    }
    console.error("Cron /api/cron/reminders failed:", error);
    return NextResponse.json(
      { ok: false, error: "Failed to process reminders" },
      { status: 500 },
    );
  }
}

export async function GET(request: Request) {
  return runRemindersCron(request);
}

export async function POST(request: Request) {
  return runRemindersCron(request);
}
