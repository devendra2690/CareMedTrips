import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export type NotificationChannel = "email" | "whatsapp";

export interface SendNotificationInput {
  recipientUserId?: string | null;
  recipientEmail?: string | null;
  recipientPhoneE164?: string | null;
  channel: NotificationChannel;
  templateName: string;
  payload?: Record<string, unknown>;
}

export async function sendNotification({
  recipientUserId,
  recipientEmail,
  recipientPhoneE164,
  channel,
  templateName,
  payload = {},
}: SendNotificationInput) {
  const hasRealProvider =
    (channel === "email" && Boolean(process.env.RESEND_API_KEY?.trim())) ||
    (channel === "whatsapp" && Boolean(process.env.WHATSAPP_API_TOKEN?.trim()));

  if (!hasRealProvider) {
    console.info(
      JSON.stringify({
        event: "notification.dev_preview",
        channel,
        templateName,
        recipientEmail: recipientEmail ?? null,
        recipientPhoneE164: recipientPhoneE164 ?? null,
        payload,
      }),
    );
  }

  return prisma.notification.create({
    data: {
      recipientUserId: recipientUserId ?? null,
      recipientEmail: recipientEmail ?? null,
      recipientPhoneE164: recipientPhoneE164 ?? null,
      channel,
      templateName,
      payloadJson: payload as Prisma.InputJsonValue,
      status: "SENT",
      sentAt: new Date(),
    },
    select: {
      id: true,
      channel: true,
      templateName: true,
      status: true,
      sentAt: true,
    },
  });
}
