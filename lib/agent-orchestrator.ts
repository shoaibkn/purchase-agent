import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getPurchaseOrderContext, runAgentPrompt } from "@/lib/agent";
import { actorProfiles } from "@/lib/email";

const outputSchema = z.object({
  decision: z.object({
    primaryAction: z.enum([
      "SEND_EMAIL",
      "UPDATE_EDD",
      "ADD_NOTE",
      "NO_ACTION",
      "REQUEST_CLARIFICATION",
    ]),
    reason: z.string(),
    confidence: z.number().optional().default(0),
  }),
  action: z.object({
    plan: z.string(),
    requiresHumanApproval: z.boolean().optional().default(false),
    followUpDate: z.string().nullable().optional(),
  }),
  emailDraft: z.object({
    shouldSend: z.boolean().default(false),
    threadId: z.string().nullable().optional(),
    subject: z.string().nullable().optional(),
    to: z
      .array(
        z.object({
          name: z.string(),
          email: z.string(),
          actorType: z.enum(["SUPPLIER", "PURCHASER", "AGENT"]),
        }),
      )
      .default([]),
    body: z.string().nullable().optional(),
  }),
  databaseUpdates: z.object({
    purchaseOrderUpdates: z
      .object({
        status: z.enum(["DRAFT", "PENDING", "APPROVED", "COMPLETED", "CANCELLED"]).nullable().optional(),
      })
      .default({}),
    itemUpdates: z
      .array(
        z.object({
          purchaseOrderItemId: z.string(),
          eddStatus: z.enum(["PENDING", "CONFIRMED", "NEGOTIATING", "AT_RISK", "OVERDUE"]),
          negotiatedEdd: z.string().nullable().optional(),
          note: z.string().optional(),
        }),
      )
      .default([]),
    addPurchaseOrderNote: z.string().nullable().optional(),
    addCommunicationLog: z
      .object({
        action: z.string(),
        summary: z.string(),
        status: z.string(),
      })
      .optional(),
  }),
  purchaserResponse: z
    .object({
      summary: z.string(),
      highlights: z.array(z.string()).default([]),
      risks: z.array(z.string()).default([]),
      nextSteps: z.array(z.string()).default([]),
    })
    .optional(),
});

export const triggerToSkillKey: Record<
  "MANUAL" | "PO_CREATED" | "SUPPLIER_REPLY" | "CHECK_OVERDUE" | "CHECK_PARTIAL",
  string
> = {
  MANUAL: "purchaser-chat",
  PO_CREATED: "po-created-email",
  SUPPLIER_REPLY: "edd-negotiation",
  CHECK_OVERDUE: "overdue-followup",
  CHECK_PARTIAL: "partial-delivery-followup",
};

function extractJson(text: string) {
  const first = text.indexOf("{");
  const last = text.lastIndexOf("}");
  if (first === -1 || last === -1 || last <= first) {
    throw new Error("LLM output does not contain JSON object");
  }

  return text.slice(first, last + 1);
}

function titleCase(input: string) {
  return input
    .split(/[._-]/g)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function inferRecipientName(email: string, context: Awaited<ReturnType<typeof getPurchaseOrderContext>> | null) {
  const normalized = email.toLowerCase();

  if (context?.supplier.email.toLowerCase() === normalized) {
    return context.supplier.name;
  }

  if (actorProfiles.AGENT.email.toLowerCase() === normalized) {
    return actorProfiles.AGENT.name;
  }

  if (actorProfiles.PURCHASER.email.toLowerCase() === normalized) {
    return actorProfiles.PURCHASER.name;
  }

  const local = normalized.split("@")[0] ?? normalized;
  return titleCase(local);
}

function inferRecipientActorType(
  email: string,
  context: Awaited<ReturnType<typeof getPurchaseOrderContext>> | null,
) {
  const normalized = email.toLowerCase();

  if (context?.supplier.email.toLowerCase() === normalized) {
    return "SUPPLIER" as const;
  }

  if (actorProfiles.AGENT.email.toLowerCase() === normalized) {
    return "AGENT" as const;
  }

  if (actorProfiles.PURCHASER.email.toLowerCase() === normalized) {
    return "PURCHASER" as const;
  }

  return "SUPPLIER" as const;
}

function normalizeLlmPayload(
  raw: unknown,
  context: Awaited<ReturnType<typeof getPurchaseOrderContext>> | null,
) {
  if (!raw || typeof raw !== "object") return raw;

  const obj = raw as Record<string, unknown>;
  const emailDraft =
    obj.emailDraft && typeof obj.emailDraft === "object"
      ? ({ ...(obj.emailDraft as Record<string, unknown>) } as Record<string, unknown>)
      : null;

  if (!emailDraft) {
    return obj;
  }

  const to = emailDraft.to;
  if (Array.isArray(to)) {
    const normalizedTo = to
      .map((recipient) => {
        if (typeof recipient === "string") {
          return {
            name: inferRecipientName(recipient, context),
            email: recipient,
            actorType: inferRecipientActorType(recipient, context),
          };
        }

        if (!recipient || typeof recipient !== "object") {
          return null;
        }

        const recipientObj = recipient as {
          name?: unknown;
          email?: unknown;
          actorType?: unknown;
        };

        if (typeof recipientObj.email !== "string") {
          return null;
        }

        const name =
          typeof recipientObj.name === "string" && recipientObj.name.trim()
            ? recipientObj.name
            : inferRecipientName(recipientObj.email, context);

        const actorType =
          recipientObj.actorType === "SUPPLIER" ||
          recipientObj.actorType === "PURCHASER" ||
          recipientObj.actorType === "AGENT"
            ? recipientObj.actorType
            : inferRecipientActorType(recipientObj.email, context);

        return {
          name,
          email: recipientObj.email,
          actorType,
        };
      })
      .filter((recipient): recipient is { name: string; email: string; actorType: "SUPPLIER" | "PURCHASER" | "AGENT" } => {
        return Boolean(recipient);
      });

    emailDraft.to = normalizedTo;
  }

  return {
    ...obj,
    emailDraft,
  };
}

async function repairLlmOutput(args: {
  rawText: string;
  outputContract: string;
}) {
  const repaired = await runAgentPrompt({
    system:
      "You are a strict JSON repair assistant. Convert the provided model output to valid JSON that exactly follows the given contract. Do not add markdown or commentary.",
    user: JSON.stringify(
      {
        outputContract: args.outputContract,
        rawOutput: args.rawText,
      },
      null,
      2,
    ),
  });

  return repaired.text;
}

async function sendDraftEmail(params: {
  purchaseOrderId?: string;
  threadId?: string | null;
  subject?: string | null;
  body?: string | null;
  to: Array<{ name: string; email: string; actorType: "SUPPLIER" | "PURCHASER" | "AGENT" }>;
}) {
  if (!params.subject || !params.body || params.to.length === 0) {
    return null;
  }

  const sentAt = new Date();
  const thread = params.threadId
    ? await prisma.emailThread.findUnique({ where: { id: params.threadId } })
    : await prisma.emailThread.create({
        data: {
          purchaseOrderId: params.purchaseOrderId,
          subject: params.subject,
          lastMessageAt: sentAt,
        },
      });

  if (!thread) {
    return null;
  }

  const primaryRecipient = params.to[0];
  const message = await prisma.emailMessage.create({
    data: {
      threadId: thread.id,
      fromActorType: "AGENT",
      fromName: "Purchase Agent",
      fromEmail: "purchase+agent@company.com",
      toActorType: primaryRecipient.actorType,
      toName: primaryRecipient.name,
      toEmail: primaryRecipient.email,
      subject: params.subject,
      body: params.body,
      folder: "SENT",
      sentAt,
      recipients: {
        create: params.to.map((recipient) => ({
          actorType: recipient.actorType,
          name: recipient.name,
          email: recipient.email,
        })),
      },
    },
  });

  await prisma.emailThread.update({
    where: { id: thread.id },
    data: {
      subject: params.subject,
      lastMessageAt: sentAt,
      purchaseOrderId: params.purchaseOrderId,
    },
  });

  return { threadId: thread.id, messageId: message.id };
}

export async function executeAgentRun(params: {
  runId: string;
  trigger: "MANUAL" | "PO_CREATED" | "SUPPLIER_REPLY" | "CHECK_OVERDUE" | "CHECK_PARTIAL";
  purchaseOrderId?: string;
  instruction?: string;
}) {
  try {
    const skillKey = triggerToSkillKey[params.trigger];
    const promptTemplate = await prisma.agentPromptTemplate.findFirst({
      where: {
        skill: {
          key: skillKey,
        },
      },
      include: {
        skill: true,
      },
    });

    const context = params.purchaseOrderId ? await getPurchaseOrderContext(params.purchaseOrderId) : null;

    const llmOutput = await runAgentPrompt({
      system:
        promptTemplate?.systemPrompt ||
        "You are a procurement AI agent. Use context and return valid JSON only.",
      user: JSON.stringify(
        {
          skill: promptTemplate
            ? {
                key: promptTemplate.skill.key,
                name: promptTemplate.skill.name,
                userPrompt: promptTemplate.userPrompt,
                outputContract: promptTemplate.outputContract,
              }
            : null,
          instruction:
            params.instruction ||
            promptTemplate?.userPrompt ||
            "Analyze context and recommend next procurement action.",
          context,
        },
        null,
        2,
      ),
    });

    let parsed: z.infer<typeof outputSchema>;
    let repairedRawText: string | null = null;
    try {
      const normalized = normalizeLlmPayload(JSON.parse(extractJson(llmOutput.text)), context);
      parsed = outputSchema.parse(normalized);
    } catch {
      try {
        repairedRawText = await repairLlmOutput({
          rawText: llmOutput.text,
          outputContract:
            promptTemplate?.outputContract ||
            "Return valid JSON with decision, action, emailDraft, databaseUpdates, purchaserResponse.",
        });

        const normalized = normalizeLlmPayload(JSON.parse(extractJson(repairedRawText)), context);
        parsed = outputSchema.parse(normalized);
      } catch {
        await prisma.agentRun.update({
          where: { id: params.runId },
          data: {
            status: "FAILED",
            error: "Unable to parse structured JSON output from LLM",
            output: {
              model: llmOutput.model,
              rawText: llmOutput.text,
              repairedRawText,
            },
          },
        });
        throw new Error("Unable to parse structured JSON output from LLM");
      }
    }

    let emailLink: { threadId: string; messageId: string } | null = null;

    if (parsed.emailDraft.shouldSend) {
      emailLink = await sendDraftEmail({
        purchaseOrderId: params.purchaseOrderId,
        threadId: parsed.emailDraft.threadId,
        subject: parsed.emailDraft.subject,
        body: parsed.emailDraft.body,
        to: parsed.emailDraft.to,
      });
    }

    if (params.purchaseOrderId) {
      if (parsed.databaseUpdates.purchaseOrderUpdates.status) {
        await prisma.purchaseOrder.update({
          where: { id: params.purchaseOrderId },
          data: {
            status: parsed.databaseUpdates.purchaseOrderUpdates.status,
          },
        });
      }

      for (const item of parsed.databaseUpdates.itemUpdates) {
        await prisma.purchaseOrderItem.update({
          where: { id: item.purchaseOrderItemId },
          data: {
            eddStatus: item.eddStatus,
            negotiatedEdd: item.negotiatedEdd ? new Date(item.negotiatedEdd) : null,
          },
        });

        if (item.note) {
          await prisma.agentPurchaseOrderNote.create({
            data: {
              purchaseOrderId: params.purchaseOrderId,
              source: "AGENT",
              note: item.note,
            },
          });
        }
      }

      if (parsed.databaseUpdates.addPurchaseOrderNote) {
        await prisma.agentPurchaseOrderNote.create({
          data: {
            purchaseOrderId: params.purchaseOrderId,
            source: "AGENT",
            note: parsed.databaseUpdates.addPurchaseOrderNote,
          },
        });
      }

      const log = parsed.databaseUpdates.addCommunicationLog;
      if (log) {
        await prisma.agentCommunicationLog.create({
          data: {
            purchaseOrderId: params.purchaseOrderId,
            emailThreadId: emailLink?.threadId,
            actor: "AGENT",
            action: log.action,
            summary: log.summary,
            status: log.status,
            metadata: {
              runId: params.runId,
              trigger: params.trigger,
              emailMessageId: emailLink?.messageId ?? null,
            },
          },
        });
      }
    }

    const updated = await prisma.agentRun.update({
      where: { id: params.runId },
      data: {
        status: "COMPLETED",
        output: {
          model: llmOutput.model,
          parsed,
          rawText: llmOutput.text,
          repairedRawText,
        },
      },
    });

    return { run: updated, parsed, emailLink };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Agent run failed";

    await prisma.agentRun.update({
      where: { id: params.runId },
      data: {
        status: "FAILED",
        error: message,
      },
    });

    throw error;
  }
}
