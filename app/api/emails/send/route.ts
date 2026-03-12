import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { actorProfiles, getAllowedFromAddresses } from "@/lib/email";
import { emailSendSchema } from "@/lib/validators";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = emailSendSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const payload = parsed.data;
    const fromProfile = actorProfiles[payload.fromActorType];
    const allowedFromAddresses = getAllowedFromAddresses(payload.fromActorType);

    if (!allowedFromAddresses.includes(payload.fromAddress)) {
      return NextResponse.json({ error: "Invalid From address for sender role" }, { status: 400 });
    }

    const primaryRecipient = payload.recipients[0];
    const sentAt = new Date();

    const thread = payload.threadId
      ? await prisma.emailThread.findUnique({ where: { id: payload.threadId } })
      : await prisma.emailThread.create({
          data: {
            subject: payload.subject,
            lastMessageAt: sentAt,
          },
        });

    if (!thread) {
      return NextResponse.json({ error: "Thread not found" }, { status: 404 });
    }

    const message = await prisma.emailMessage.create({
      data: {
        threadId: thread.id,
        parentMessageId: payload.parentMessageId,
        fromActorType: payload.fromActorType,
        fromName: fromProfile.name,
        fromEmail: payload.fromAddress,
        toActorType: primaryRecipient.actorType,
        toName: primaryRecipient.name,
        toEmail: primaryRecipient.email,
        subject: payload.subject,
        body: payload.body,
        folder: payload.folder ?? "SENT",
        read: false,
        starred: false,
        important: false,
        sentAt,
        recipients: {
          create: payload.recipients.map((recipient) => ({
            actorType: recipient.actorType,
            name: recipient.name,
            email: recipient.email,
          })),
        },
      },
      include: {
        recipients: true,
      },
    });

    await prisma.emailThread.update({
      where: { id: thread.id },
      data: {
        subject: payload.subject,
        lastMessageAt: sentAt,
      },
    });

    return NextResponse.json({ threadId: thread.id, message }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to send email" }, { status: 500 });
  }
}
