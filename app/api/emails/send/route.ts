import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { actorProfiles, getAllowedFromAddresses } from "@/lib/email";
import { emailSendSchema } from "@/lib/validators";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = emailSendSchema.safeParse(body);

    if (!parsed.success) {
      // console.error("Unable to parse email send request", parsed.error);
      return NextResponse.json(
        { error: parsed.error.flatten() },
        { status: 400 },
      );
    }
    console.log("Parsed:", parsed);
    const payload = parsed.data;
    const fromProfile = actorProfiles[payload.fromActorType];
    const allowedFromAddresses = getAllowedFromAddresses(payload.fromActorType);
    console.log(
      "Allowed From Addresses:",
      allowedFromAddresses,
      "Payload From Address:",
      payload.fromAddress,
    );
    if (!allowedFromAddresses.includes(payload.fromAddress)) {
      return NextResponse.json(
        { error: "Invalid From address for sender role" },
        { status: 400 },
      );
    }

    const primaryRecipient = payload.recipients[0];
    const sentAt = new Date();

    console.log(
      payload,
      // await prisma.emailThread.findUnique({ where: { id: payload.threadId } }),
    );

    const thread = payload.threadId
      ? await prisma.emailThread.findUnique({ where: { id: payload.threadId } })
      : await prisma.emailThread.create({
          data: {
            subject: payload.subject,
            lastMessageAt: sentAt,
          },
        });

    console.log("42:" + thread);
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

    console.log("Email sent:", {
      messageId: message.id,
      fromActorType: message.fromActorType,
      threadId: thread.id,
      threadPurchaseOrderId: thread.purchaseOrderId,
    });

    if (message.fromActorType === "SUPPLIER") {
      console.log("[AGENT-TRIGGER] Supplier email detected", {
        fromActorType: message.fromActorType,
        threadPurchaseOrderId: thread.purchaseOrderId,
        threadId: thread.id,
      });

      if (!thread.purchaseOrderId) {
        console.log("[AGENT-TRIGGER] WARNING: Thread has no purchaseOrderId. Checking if thread is linked to any PO...");

        const threadWithPo = await prisma.emailThread.findUnique({
          where: { id: thread.id },
          include: { purchaseOrder: true },
        });
        console.log("[AGENT-TRIGGER] Thread data:", threadWithPo);
      }

      if (thread.purchaseOrderId) {
        const baseUrl = process.env.NEXT_PUBLIC_APP_URL || `https://${request.headers.get("host")}`;
        console.log("[AGENT-TRIGGER] Triggering agent for supplier reply...", {
          purchaseOrderId: thread.purchaseOrderId,
          threadId: thread.id,
          url: `${baseUrl}/api/agent/process-supplier-reply`,
        });

        fetch(`${baseUrl}/api/agent/process-supplier-reply`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            purchaseOrderId: thread.purchaseOrderId,
            threadId: thread.id,
          }),
        })
          .then((res) => {
            console.log("[AGENT-TRIGGER] Agent trigger response status:", res.status);
            if (!res.ok) {
              res.text().then((text) => console.error("[AGENT-TRIGGER] Agent trigger failed:", text));
            }
          })
          .catch((err) => console.error("[AGENT-TRIGGER] Failed to trigger agent for supplier reply:", err));
      } else {
        console.log("[AGENT-TRIGGER] SKIPPED: No purchaseOrderId linked to thread");
      }
    }

    return NextResponse.json({ threadId: thread.id, message }, { status: 201 });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Failed to send email", errorMessage: error },
      { status: 500 },
    );
  }
}
