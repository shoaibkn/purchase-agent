import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { emailActorTypeSchema, emailFolderSchema } from "@/lib/validators";

function buildMessageFilter(folder: "inbox" | "sent" | "template" | "draft", viewAs: "SUPPLIER" | "AGENT" | "PURCHASER") {
  if (folder === "template") {
    return { folder: "TEMPLATE" as const };
  }

  if (folder === "draft") {
    return {
      folder: "DRAFT" as const,
      fromActorType: viewAs,
    };
  }

  if (folder === "sent") {
    return {
      fromActorType: viewAs,
      NOT: { folder: "TEMPLATE" as const },
    };
  }

  return {
    recipients: { some: { actorType: viewAs } },
    NOT: [{ folder: "TEMPLATE" as const }, { folder: "DRAFT" as const }],
  };
}

export async function GET(request: NextRequest) {
  const folderParam = request.nextUrl.searchParams.get("folder") ?? "inbox";
  const viewAsParam = request.nextUrl.searchParams.get("viewAs") ?? "AGENT";
  const search = request.nextUrl.searchParams.get("search")?.trim();

  const folderParsed = emailFolderSchema.safeParse(folderParam);
  const viewAsParsed = emailActorTypeSchema.safeParse(viewAsParam);

  if (!folderParsed.success || !viewAsParsed.success) {
    return NextResponse.json({ error: "Invalid query params" }, { status: 400 });
  }

  const folder = folderParsed.data;
  const viewAs = viewAsParsed.data;
  const messageFilter = buildMessageFilter(folder, viewAs);

  const threads = await prisma.emailThread.findMany({
    where: {
      ...(search ? { subject: { contains: search, mode: "insensitive" } } : {}),
      messages: {
        some: messageFilter,
      },
    },
    include: {
      messages: {
        where: messageFilter,
        orderBy: { sentAt: "desc" },
        include: {
          recipients: true,
        },
      },
    },
    orderBy: { lastMessageAt: "desc" },
  });

  const serialized = threads.map((thread: (typeof threads)[number]) => {
    const latestMessage = thread.messages[0] ?? null;
    const unreadCount = thread.messages.filter((message: (typeof thread.messages)[number]) => {
      const isRecipient = message.recipients.some(
        (recipient: (typeof message.recipients)[number]) => recipient.actorType === viewAs,
      );
      return isRecipient && !message.read;
    }).length;

    return {
      id: thread.id,
      subject: thread.subject,
      lastMessageAt: thread.lastMessageAt,
      unreadCount,
      latestMessage,
    };
  });

  return NextResponse.json(serialized);
}
