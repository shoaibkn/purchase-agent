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
          purchaseOrderItemId: z.string().optional(),
          materialSku: z.string().optional(),
          eddStatus: z.enum(["PENDING", "CONFIRMED", "NEGOTIATING", "AT_RISK", "OVERDUE"]),
          negotiatedEdd: z.string().nullable().optional(),
          note: z.string().optional(),
        }).refine(
          (data) => data.purchaseOrderItemId || data.materialSku,
          { message: "Either purchaseOrderItemId or materialSku required" }
        ),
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
  SUPPLIER_REPLY: "supplier-response",
  CHECK_OVERDUE: "overdue-followup",
  CHECK_PARTIAL: "partial-delivery-followup",
};

type PurchaseOrderContext = Awaited<ReturnType<typeof getPurchaseOrderContext>>;

type SupplierReplyIntent =
  | "EDD_ACCEPTED"
  | "EDD_REJECTED_WITH_ALT_DATE"
  | "EDD_REJECTED_NO_DATE"
  | "PARTIAL_DISPATCH_UPDATE"
  | "DELAY_NOTICE"
  | "PARTIAL_QTY"
  | "ORDER_REJECTED"
  | "OUT_OF_STOCK"
  | "SUBSTITUTE_OFFERED"
  | "DISPATCH_NOTICE"
  | "PRICE_OR_TERMS"
  | "AMBIGUOUS";

function mapSkusToIds(
  itemUpdates: Array<{
    purchaseOrderItemId?: string;
    materialSku?: string;
    eddStatus?: string;
    negotiatedEdd?: string | null;
    note?: string;
  }>,
  context: NonNullable<PurchaseOrderContext>,
): Array<{
  purchaseOrderItemId: string;
  eddStatus: "PENDING" | "CONFIRMED" | "NEGOTIATING" | "AT_RISK" | "OVERDUE";
  negotiatedEdd: string | null;
  note?: string;
}> {
  const itemMap = new Map<string, NonNullable<PurchaseOrderContext>["items"][number]>();
  for (const item of context.items) {
    itemMap.set(item.material.sku.toLowerCase(), item);
    itemMap.set(item.id, item);
  }

  const results: Array<{
    purchaseOrderItemId: string;
    eddStatus: "PENDING" | "CONFIRMED" | "NEGOTIATING" | "AT_RISK" | "OVERDUE";
    negotiatedEdd: string | null;
    note?: string;
  }> = [];

  for (const update of itemUpdates) {
    let matchedItem: NonNullable<PurchaseOrderContext>["items"][number] | undefined;

    if (update.purchaseOrderItemId) {
      matchedItem = itemMap.get(update.purchaseOrderItemId);
    }

    if (!matchedItem && update.materialSku) {
      matchedItem = itemMap.get(update.materialSku.toLowerCase());
    }

    if (!matchedItem && update.materialSku) {
      matchedItem = context.items.find(
        (item: NonNullable<PurchaseOrderContext>["items"][number]) => 
          item.material.sku.toLowerCase().includes(update.materialSku!.toLowerCase()),
      );
    }

    if (!matchedItem && update.materialSku) {
      const skuMatch = update.materialSku.match(/([A-Z]+-\d+)/i);
      if (skuMatch) {
        matchedItem = context.items.find((item: NonNullable<PurchaseOrderContext>["items"][number]) =>
          item.material.sku.toLowerCase().includes(skuMatch[1].toLowerCase()),
        );
      }
    }

    if (!matchedItem) {
      console.log("[SKU-MAPPING] No match found for item:", update);
      continue;
    }

    console.log("[SKU-MAPPING] Matched:", {
      inputSku: update.materialSku,
      matchedSku: matchedItem.material.sku,
      matchedId: matchedItem.id,
    });

    results.push({
      purchaseOrderItemId: matchedItem.id,
      eddStatus: (update.eddStatus as "PENDING" | "CONFIRMED" | "NEGOTIATING" | "AT_RISK" | "OVERDUE") || "NEGOTIATING",
      negotiatedEdd: update.negotiatedEdd || null,
      note: update.note,
    });
  }

  return results;
}

function extractJson(text: string) {
  const first = text.indexOf("{");
  const last = text.lastIndexOf("}");
  if (first === -1 || last === -1 || last <= first) {
    throw new Error("LLM output does not contain JSON object");
  }

  return text.slice(first, last + 1);
}

function parseIsoDate(input: string | null | undefined) {
  if (!input) return null;
  const parsed = new Date(input);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }
  return parsed;
}

function getLatestSupplierMessage(
  context: PurchaseOrderContext | null,
  threadId?: string,
) {
  if (!context) return null;

  const threads = threadId
    ? context.emailThreads.filter((thread: (typeof context.emailThreads)[number]) => thread.id === threadId)
    : context.emailThreads;

  const supplierMessages = threads
    .flatMap((thread: (typeof threads)[number]) => thread.messages)
    .filter((message: (typeof threads)[number]["messages"][number]) => message.fromActorType === "SUPPLIER")
    .sort(
      (a: (typeof threads)[number]["messages"][number], b: (typeof threads)[number]["messages"][number]) =>
        new Date(b.sentAt).getTime() - new Date(a.sentAt).getTime(),
    );

  return supplierMessages[0] ?? null;
}

function deriveSupplierReplyIntent(messageBody: string) {
  const text = messageBody.toLowerCase();

  if (/only.*(qty|quantity|units)|partial(ly)?.*(ship|dispatch|available)|part(ial)?.*(available|stock)|can( only)?.*(supply|deliver|ship)/i.test(text)) {
    return "PARTIAL_QTY" as const;
  }

  if (/cannot|can't|unable to (supply|fulfill)|not possible|won't|will not|regret to inform|unable to accommodate/i.test(text)) {
    return /alternative|substitute|instead|new date|revise|another date/i.test(text) 
      ? "EDD_REJECTED_WITH_ALT_DATE" as const
      : "ORDER_REJECTED" as const;
  }

  if (/out of stock|unavailable|no stock|stock out|currently out/i.test(text)) {
    return "OUT_OF_STOCK" as const;
  }

  if (/substitute|alternative.*(material|sku|product)|instead of|we can offer|can offer.*instead/i.test(text)) {
    return "SUBSTITUTE_OFFERED" as const;
  }

  if (/delay|postpone|late|defer|unable.*date|push back|behind schedule/i.test(text)) {
    return "DELAY_NOTICE" as const;
  }

  if (/partial|part shipment|partially|remaining|first batch|initial shipment|partially shipped/i.test(text)) {
    return "PARTIAL_DISPATCH_UPDATE" as const;
  }

  const hasDate = /\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}(st|nd|rd|th)?\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/i.test(text);
  if (/not possible|cannot|can't|unable|revise|change date|alternative/i.test(text)) {
    return hasDate ? "EDD_REJECTED_WITH_ALT_DATE" as const : "EDD_REJECTED_NO_DATE" as const;
  }

  if (/confirmed|confirm|accepted|agree|ok|works for us|will deliver|can deliver|proceed with|date works/i.test(text)) {
    return "EDD_ACCEPTED" as const;
  }

  if (/shipped|dispatched|on the way|tracking|in transit|sent via|lefthand|upskill|fedex|dhl|ups/i.test(text)) {
    return "DISPATCH_NOTICE" as const;
  }

  if (/price|cost|discount|terms|payment|moq|minimum order|bulk price/i.test(text)) {
    return "PRICE_OR_TERMS" as const;
  }

  return "AMBIGUOUS" as const;
}

function extractFirstDateFromText(messageBody: string) {
  const isoMatch = messageBody.match(/\b\d{4}-\d{2}-\d{2}\b/);
  if (isoMatch) return isoMatch[0];

  const writtenDateMatch = messageBody.match(/\b\d{1,2}(st|nd|rd|th)?\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\b/i);
  if (writtenDateMatch) {
    const months: Record<string, string> = {
      jan: "01", feb: "02", mar: "03", apr: "04", may: "05", jun: "06",
      jul: "07", aug: "08", sep: "09", oct: "10", nov: "11", dec: "12"
    };
    const day = writtenDateMatch[0].match(/\d{1,2}/)?.[0]?.padStart(2, "0") ?? "01";
    const month = months[writtenDateMatch[0].toLowerCase().match(/[a-z]+/)?.[0] ?? ""] ?? "01";
    const year = new Date().getFullYear().toString();
    return `${year}-${month}-${day}`;
  }

  return null;
}

function getAcceptedQty(line: { goodsReceiptItems: Array<{ acceptedQty: number }> }) {
  return line.goodsReceiptItems.reduce(
    (sum: number, item: (typeof line.goodsReceiptItems)[number]) => sum + item.acceptedQty,
    0,
  );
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
  context?: NonNullable<PurchaseOrderContext>;
  supplierMessage?: string;
}) {
  const repairInstructions = `
You are a strict JSON repair assistant. Convert the provided model output to valid JSON that exactly follows the given contract. 

IMPORTANT INSTRUCTIONS:
1. Do NOT add markdown fences (no \`\`\`)
2. Extract material SKUs mentioned in the text (e.g., MAT-STEEL-001, MAT-ALUM-002) 
3. For itemUpdates, if decision.reason mentions specific SKUs, add materialSku field to map them
4. Use the PO_ITEMS context to match SKUs to valid IDs
5. Every itemUpdate MUST have either purchaseOrderItemId OR materialSku
6. If you cannot determine a valid ID, omit that itemUpdate entirely
7. Do not fabricate IDs - if unsure, leave out the item
`;

  const userPayload: Record<string, unknown> = {
    outputContract: args.outputContract,
    rawOutput: args.rawText,
  };

  if (args.context && args.supplierMessage) {
    userPayload.poItems = args.context.items.map((item: NonNullable<PurchaseOrderContext>["items"][number]) => ({
      id: item.id,
      sku: item.material.sku,
      name: item.material.name,
      quantity: item.quantity,
      requestedEdd: item.requestedEdd,
      eddStatus: item.eddStatus,
    }));
    userPayload.supplierMessage = args.supplierMessage;
  }

  const repaired = await runAgentPrompt({
    system: repairInstructions,
    user: JSON.stringify(userPayload, null, 2),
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

const intentEmailPrompts: Record<SupplierReplyIntent, string> = {
  EDD_ACCEPTED: "Thank the supplier for confirming the delivery dates. Acknowledge receipt and confirm acceptance of the proposed schedule.",
  EDD_REJECTED_WITH_ALT_DATE: "Thank the supplier for the update. Request clarification on the alternative delivery dates and confirm whether these work for their organization.",
  EDD_REJECTED_NO_DATE: "Thank them for the update. Politely request that they propose alternative dates or explain the constraints preventing fulfillment.",
  PARTIAL_DISPATCH_UPDATE: "Request a detailed breakdown of shipped vs pending quantities per item and the revised timeline for remaining items.",
  DELAY_NOTICE: "Acknowledge the delay and express understanding. Request the revised delivery schedule with specific dates and any impact assessment.",
  PARTIAL_QTY: "Thank them for the update. Inquire about the timeline for the remaining quantity, expected availability, and whether partial fulfillment is acceptable.",
  ORDER_REJECTED: "Express disappointment but understanding. Ask for the specific reason for rejection and inquire about alternative arrangements or alternative suppliers if applicable.",
  OUT_OF_STOCK: "Request information on restock timeline, expected availability, and whether alternative product options or substitutes are available.",
  SUBSTITUTE_OFFERED: "Request detailed specifications of the substitute product and evaluate feasibility. Ask about any differences in price, quality, or specifications.",
  DISPATCH_NOTICE: "Acknowledge shipment notification. Confirm receipt process and expected delivery date. Request tracking information if not provided.",
  PRICE_OR_TERMS: "Acknowledge the request. Respond that pricing/terms require internal approval and that the purchasing team will revert within 24-48 hours.",
  AMBIGUOUS: "Request clarification on specific delivery dates, quantities, and any other relevant details to properly update the purchase order.",
};

async function generateFallbackEmail(params: {
  intent: SupplierReplyIntent;
  supplierName: string;
  threadSubject: string;
  context: NonNullable<PurchaseOrderContext>;
}): Promise<{ subject: string; body: string }> {
  const itemsList = params.context.items
    .map((item: NonNullable<PurchaseOrderContext>["items"][number]) => {
      const received = item.goodsReceiptItems.reduce((sum: number, gri: { acceptedQty: number }) => sum + Number(gri.acceptedQty), 0);
      const pending = item.quantity - received;
      return `- ${item.material.sku}: ${item.material.name}, Ordered: ${item.quantity}, Received: ${received}, Pending: ${pending}, Requested EDD: ${item.requestedEdd.toISOString().split("T")[0]}`;
    })
    .join("\n");

  const prompt = `
Generate a professional procurement email response.

Supplier Name: ${params.supplierName}
Subject: ${params.threadSubject}

Purchase Order Items:
${itemsList}

Instruction: ${intentEmailPrompts[params.intent]}

Generate a concise, professional email. Return ONLY valid JSON with "subject" and "body" fields. No markdown, no explanation.
`;

  try {
    const result = await runAgentPrompt({
      system: "You are a professional procurement AI assistant. Generate concise, polite email responses in JSON format only.",
      user: prompt,
    });

    const parsed = JSON.parse(extractJson(result.text));
    return {
      subject: parsed.subject || `Re: ${params.threadSubject}`,
      body: parsed.body || intentEmailPrompts[params.intent],
    };
  } catch {
    return {
      subject: `Re: ${params.threadSubject}`,
      body: intentEmailPrompts[params.intent],
    };
  }
}

export async function executeAgentRun(params: {
  runId: string;
  trigger: "MANUAL" | "PO_CREATED" | "SUPPLIER_REPLY" | "CHECK_OVERDUE" | "CHECK_PARTIAL";
  purchaseOrderId?: string;
  threadId?: string;
  instruction?: string;
}) {
  try {
    console.log("[AGENT-ORCHESTRATOR] Starting agent run", {
      runId: params.runId,
      trigger: params.trigger,
      purchaseOrderId: params.purchaseOrderId,
      threadId: params.threadId,
    });

    const skillKey = triggerToSkillKey[params.trigger];
    console.log("[AGENT-ORCHESTRATOR] Using skill key:", skillKey);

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

    console.log("[AGENT-ORCHESTRATOR] Found prompt template:", promptTemplate ? "yes" : "no", {
      skillName: promptTemplate?.skill.name,
    });

    const context = params.purchaseOrderId ? await getPurchaseOrderContext(params.purchaseOrderId) : null;
    console.log("[AGENT-ORCHESTRATOR] Context loaded:", context ? "yes" : "no", {
      poNumber: context?.poNumber,
      supplier: context?.supplier?.name,
      itemsCount: context?.items?.length,
      threadsCount: context?.emailThreads?.length,
    });

    const latestSupplierMessage =
      params.trigger === "SUPPLIER_REPLY"
        ? getLatestSupplierMessage(context, params.threadId)
        : null;

    console.log("[AGENT-ORCHESTRATOR] Latest supplier message:", latestSupplierMessage ? "found" : "not found", {
      subject: latestSupplierMessage?.subject,
      from: latestSupplierMessage?.fromActorType,
      bodyPreview: latestSupplierMessage?.body?.substring(0, 100),
    });
    const supplierIntent: SupplierReplyIntent | null = latestSupplierMessage
      ? deriveSupplierReplyIntent(latestSupplierMessage.body)
      : null;

    console.log("[AGENT-ORCHESTRATOR] Inferred intent:", supplierIntent);

    console.log("[AGENT-ORCHESTRATOR] Making LLM call...", { model: "gpt-4.1-mini" });
    const llmStartTime = Date.now();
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
          supplierReplyContext:
            params.trigger === "SUPPLIER_REPLY"
              ? {
                  threadId: params.threadId ?? null,
                  latestSupplierMessage: latestSupplierMessage
                    ? {
                        id: latestSupplierMessage.id,
                        subject: latestSupplierMessage.subject,
                        body: latestSupplierMessage.body,
                        sentAt: latestSupplierMessage.sentAt,
                      }
                    : null,
                  inferredIntent: supplierIntent,
                }
              : null,
          context,
        },
        null,
        2,
      ),
    });

    const llmDuration = Date.now() - llmStartTime;
    console.log("[AGENT-ORCHESTRATOR] LLM call completed", {
      durationMs: llmDuration,
      model: llmOutput.model,
      hasText: !!llmOutput.text,
      textLength: llmOutput.text?.length,
      textPreview: llmOutput.text?.substring(0, 200),
    });

    let parsed: z.infer<typeof outputSchema>;
    let repairedRawText: string | null = null;
    try {
      console.log("[AGENT-ORCHESTRATOR] Parsing LLM response...");
      const normalized = normalizeLlmPayload(JSON.parse(extractJson(llmOutput.text)), context);
      parsed = outputSchema.parse(normalized);
      console.log("[AGENT-ORCHESTRATOR] LLM response parsed successfully");

      if (params.trigger === "SUPPLIER_REPLY" && parsed.databaseUpdates.itemUpdates && context) {
        const mappedItems = mapSkusToIds(parsed.databaseUpdates.itemUpdates, context);
        console.log("[AGENT-ORCHESTRATOR] SKU mapping result:", {
          originalCount: parsed.databaseUpdates.itemUpdates.length,
          mappedCount: mappedItems.length,
        });
        parsed = {
          ...parsed,
          databaseUpdates: {
            ...parsed.databaseUpdates,
            itemUpdates: mappedItems,
          },
        };
      }
    } catch (parseError) {
      console.log("[AGENT-ORCHESTRATOR] Primary parse failed, attempting repair...", {
        error: parseError instanceof Error ? parseError.message : "Unknown",
      });
      try {
        repairedRawText = await repairLlmOutput({
          rawText: llmOutput.text,
          outputContract:
            promptTemplate?.outputContract ||
            "Return valid JSON with decision, action, emailDraft, databaseUpdates, purchaserResponse.",
          context: context ?? undefined,
          supplierMessage: latestSupplierMessage?.body,
        });

        const normalized = normalizeLlmPayload(JSON.parse(extractJson(repairedRawText)), context);
        parsed = outputSchema.parse(normalized);
        console.log("[AGENT-ORCHESTRATOR] Repair parse successful");

        if (params.trigger === "SUPPLIER_REPLY" && parsed.databaseUpdates.itemUpdates && context) {
          const mappedItems = mapSkusToIds(parsed.databaseUpdates.itemUpdates, context);
          console.log("[AGENT-ORCHESTRATOR] SKU mapping result (repair):", {
            originalCount: parsed.databaseUpdates.itemUpdates.length,
            mappedCount: mappedItems.length,
          });
          parsed = {
            ...parsed,
            databaseUpdates: {
              ...parsed.databaseUpdates,
              itemUpdates: mappedItems,
            },
          };
        }
      } catch (repairError) {
        console.error("[AGENT-ORCHESTRATOR] Both primary and repair parse failed", {
          error: repairError instanceof Error ? repairError.message : "Unknown",
        });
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

    const emailDraft = {
      ...parsed.emailDraft,
      to: [...parsed.emailDraft.to],
    };

    if (
      params.trigger === "SUPPLIER_REPLY" &&
      latestSupplierMessage &&
      context &&
      supplierIntent &&
      !emailDraft.shouldSend
    ) {
      const supplierRecipient = {
        name: context.supplier.name,
        email: context.supplier.email,
        actorType: "SUPPLIER" as const,
      };

      const fallbackEmail = await generateFallbackEmail({
        intent: supplierIntent,
        supplierName: context.supplier.name,
        threadSubject: latestSupplierMessage.subject,
        context,
      });

      emailDraft.shouldSend = true;
      emailDraft.threadId = params.threadId ?? context.emailThreads[0]?.id ?? null;
      emailDraft.subject = fallbackEmail.subject;
      emailDraft.to = [supplierRecipient];
      emailDraft.body = fallbackEmail.body;
    }

    let emailLink: { threadId: string; messageId: string } | null = null;

    if (emailDraft.shouldSend) {
      emailLink = await sendDraftEmail({
        purchaseOrderId: params.purchaseOrderId,
        threadId: emailDraft.threadId,
        subject: emailDraft.subject,
        body: emailDraft.body,
        to: emailDraft.to,
      });
    }

    if (params.purchaseOrderId) {
      const poLines = (context?.items ?? []) as NonNullable<PurchaseOrderContext>["items"];
      const itemMap = new Map<string, NonNullable<PurchaseOrderContext>["items"][number]>(
        poLines.map((line: NonNullable<PurchaseOrderContext>["items"][number]) => [line.id, line]),
      );

      let itemUpdates = [...parsed.databaseUpdates.itemUpdates];

      const validItemUpdates = itemUpdates.filter(
        (item) => item.purchaseOrderItemId || item.materialSku
      );

      console.log("[AGENT-ORCHESTRATOR] Item updates check:", {
        totalItems: itemUpdates.length,
        validItems: validItemUpdates.length,
        invalidItems: itemUpdates.length - validItemUpdates.length,
        trigger: params.trigger,
        hasSupplierIntent: !!supplierIntent,
      });

      if ((validItemUpdates.length === 0 || itemUpdates.length === 0) && params.trigger === "SUPPLIER_REPLY" && context && supplierIntent) {
        console.log("[AGENT-ORCHESTRATOR] Using intent-based fallback for item updates");
        const fallbackDate =
          supplierIntent === "EDD_REJECTED_WITH_ALT_DATE" && latestSupplierMessage
            ? extractFirstDateFromText(latestSupplierMessage.body)
            : null;

        const fallbackStatus =
          supplierIntent === "EDD_ACCEPTED"
            ? "CONFIRMED"
            : supplierIntent === "EDD_REJECTED_WITH_ALT_DATE" ||
                supplierIntent === "EDD_REJECTED_NO_DATE"
              ? "NEGOTIATING"
              : supplierIntent === "PARTIAL_DISPATCH_UPDATE" || supplierIntent === "DELAY_NOTICE"
                ? "AT_RISK"
                : null;

        if (fallbackStatus) {
          itemUpdates = poLines
            .filter(
              (line: NonNullable<PurchaseOrderContext>["items"][number]) =>
                getAcceptedQty(line) < line.quantity,
            )
            .map((line: NonNullable<PurchaseOrderContext>["items"][number]) => ({
              purchaseOrderItemId: line.id,
              eddStatus: fallbackStatus,
              negotiatedEdd: fallbackDate,
              note: `Auto-derived from supplier reply intent: ${supplierIntent}`,
            }));
        }
      }

      const invalidUpdateNotes: string[] = [];
      const sanitizedUpdates: Array<{
        purchaseOrderItemId: string;
        eddStatus: "PENDING" | "CONFIRMED" | "NEGOTIATING" | "AT_RISK" | "OVERDUE";
        negotiatedEdd: string | null;
        note?: string;
      }> = [];

      for (const item of itemUpdates) {
        if (!item.purchaseOrderItemId) {
          invalidUpdateNotes.push(`Skipped item without ID: ${item.materialSku || "unknown"}`);
          continue;
        }

        const line = itemMap.get(item.purchaseOrderItemId);
          if (!line) {
            invalidUpdateNotes.push(`Skipped unknown line item: ${item.purchaseOrderItemId}`);
            return null;
          }

          const acceptedQty = getAcceptedQty(line);
          if (
            acceptedQty >= line.quantity &&
            (item.eddStatus === "NEGOTIATING" || item.eddStatus === "AT_RISK" || item.eddStatus === "OVERDUE")
          ) {
            invalidUpdateNotes.push(`Skipped status downgrade on fully received line: ${line.id}`);
            return null;
          }

          const parsedDate = parseIsoDate(item.negotiatedEdd ?? null);
          if (item.negotiatedEdd && !parsedDate) {
            invalidUpdateNotes.push(
              `Invalid negotiatedEdd for line ${line.id}: ${item.negotiatedEdd}`,
            );
          }

          sanitizedUpdates.push({
            purchaseOrderItemId: item.purchaseOrderItemId,
            eddStatus: item.eddStatus as "PENDING" | "CONFIRMED" | "NEGOTIATING" | "AT_RISK" | "OVERDUE",
            negotiatedEdd: parsedDate ? parsedDate.toISOString() : null,
            note: item.note,
          });
        }

      if (parsed.databaseUpdates.purchaseOrderUpdates.status) {
        await prisma.purchaseOrder.update({
          where: { id: params.purchaseOrderId },
          data: {
            status: parsed.databaseUpdates.purchaseOrderUpdates.status,
          },
        });
      }

      for (const item of sanitizedUpdates) {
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

      if (invalidUpdateNotes.length > 0) {
        await prisma.agentPurchaseOrderNote.create({
          data: {
            purchaseOrderId: params.purchaseOrderId,
            source: "SYSTEM",
            note: `Agent update validations: ${invalidUpdateNotes.join(" | ")}`,
          },
        });
      }

      const log = parsed.databaseUpdates.addCommunicationLog ?? {
        action: params.trigger === "SUPPLIER_REPLY" ? "SUPPLIER_REPLY_ANALYSIS" : "AGENT_RUN",
        summary: parsed.decision.reason,
        status: "COMPLETED",
      };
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
              inferredIntent: supplierIntent,
              appliedItemUpdates: sanitizedUpdates.length,
              skippedItemUpdates: invalidUpdateNotes.length,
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

    if (latestSupplierMessage) {
      await prisma.emailMessage.update({
        where: { id: latestSupplierMessage.id },
        data: {
          processed: true,
          processedAt: new Date(),
        },
      });
    }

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
