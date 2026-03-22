import {
  EmailActorType,
  EmailFolder,
  PrismaClient,
  PurchaseOrderStatus,
} from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  await prisma.agentChatMessage.deleteMany();
  await prisma.agentChatSession.deleteMany();
  await prisma.agentRun.deleteMany();
  await prisma.agentCommunicationLog.deleteMany();
  await prisma.agentPurchaseOrderNote.deleteMany();
  await prisma.agentSkill.deleteMany();
  await prisma.emailRecipient.deleteMany();
  await prisma.emailMessage.deleteMany();
  await prisma.emailThread.deleteMany();
  await prisma.purchaseOrderItem.deleteMany();
  await prisma.purchaseOrder.deleteMany();
  await prisma.material.deleteMany();
  await prisma.supplier.deleteMany();

  const materials = await prisma.$transaction([
    prisma.material.create({
      data: {
        sku: "MAT-STEEL-001",
        name: "Steel Rod",
        description: "Grade A steel rods",
        category: "Raw Material",
        unit: "pcs",
        unitCost: 32.5,
        stockQty: 1200,
      },
    }),
    prisma.material.create({
      data: {
        sku: "MAT-ALUM-002",
        name: "Aluminum Sheet",
        description: "2mm aluminum sheet",
        category: "Raw Material",
        unit: "sheet",
        unitCost: 48,
        stockQty: 320,
      },
    }),
    prisma.material.create({
      data: {
        sku: "MAT-BOLT-003",
        name: "Hex Bolt M10",
        description: "High tensile hex bolt",
        category: "Fasteners",
        unit: "pcs",
        unitCost: 0.85,
        stockQty: 10000,
      },
    }),
    prisma.material.create({
      data: {
        sku: "MAT-COPR-004",
        name: "Copper Wire Roll",
        description: "Industrial copper wiring roll",
        category: "Electrical",
        unit: "roll",
        unitCost: 72.25,
        stockQty: 140,
      },
    }),
    prisma.material.create({
      data: {
        sku: "MAT-PLAS-005",
        name: "ABS Plastic Granules",
        description: "Injection molding grade ABS",
        category: "Polymers",
        unit: "kg",
        unitCost: 2.95,
        stockQty: 6500,
      },
    }),
    prisma.material.create({
      data: {
        sku: "MAT-PAIN-006",
        name: "Industrial Primer",
        description: "Corrosion resistant metal primer",
        category: "Chemicals",
        unit: "can",
        unitCost: 19.4,
        stockQty: 480,
      },
    }),
    prisma.material.create({
      data: {
        sku: "MAT-RUBR-007",
        name: "Rubber Gasket Set",
        description: "High-temperature gasket set",
        category: "Seals",
        unit: "set",
        unitCost: 6.75,
        stockQty: 1800,
      },
    }),
    prisma.material.create({
      data: {
        sku: "MAT-PIPE-008",
        name: "Stainless Pipe 1in",
        description: "Stainless steel seamless pipe",
        category: "Raw Material",
        unit: "m",
        unitCost: 14.6,
        stockQty: 2300,
      },
    }),
  ]);

  const suppliers = await prisma.$transaction([
    prisma.supplier.create({
      data: {
        name: "SteelWorks Industries",
        email: "sales@steelworks.example",
        phone: "+1-555-1010",
        address: "100 Industrial Ave, Austin, TX",
        isActive: true,
      },
    }),
    prisma.supplier.create({
      data: {
        name: "AluTech Metals",
        email: "contact@alutech.example",
        phone: "+1-555-2020",
        address: "450 Foundry St, Denver, CO",
        isActive: true,
      },
    }),
    prisma.supplier.create({
      data: {
        name: "CopperCore Supplies",
        email: "orders@coppercore.example",
        phone: "+1-555-3030",
        address: "82 Harbor Park, Seattle, WA",
        isActive: true,
      },
    }),
    prisma.supplier.create({
      data: {
        name: "PolyChem Distribution",
        email: "procurement@polychem.example",
        phone: "+1-555-4040",
        address: "200 Trade Loop, Newark, NJ",
        isActive: true,
      },
    }),
    prisma.supplier.create({
      data: {
        name: "Precision Fasteners Ltd",
        email: "support@precisionfasteners.example",
        phone: "+1-555-5050",
        address: "19 Mill Road, Columbus, OH",
        isActive: false,
      },
    }),
  ]);

  await prisma.purchaseOrder.create({
    data: {
      poNumber: "PO-2026-0001",
      supplierId: suppliers[0].id,
      status: PurchaseOrderStatus.PENDING,
      notes: "Urgent replenishment",
      totalAmount: 4100,
      items: {
        create: [
          {
            materialId: materials[0].id,
            quantity: 100,
            requestedEdd: new Date("2026-03-08T00:00:00Z"),
            unitPrice: 32.5,
            lineTotal: 3250,
          },
          {
            materialId: materials[2].id,
            quantity: 1000,
            requestedEdd: new Date("2026-03-08T00:00:00Z"),
            unitPrice: 0.85,
            lineTotal: 850,
          },
        ],
      },
    },
  });

  await prisma.purchaseOrder.create({
    data: {
      poNumber: "PO-2026-0002",
      supplierId: suppliers[1].id,
      status: PurchaseOrderStatus.COMPLETED,
      notes: "Completed in last cycle",
      totalAmount: 2400,
      items: {
        create: [
          {
            materialId: materials[1].id,
            quantity: 50,
            requestedEdd: new Date("2026-02-25T00:00:00Z"),
            unitPrice: 48,
            lineTotal: 2400,
          },
        ],
      },
    },
  });

  await prisma.purchaseOrder.create({
    data: {
      poNumber: "PO-2026-0003",
      supplierId: suppliers[2].id,
      status: PurchaseOrderStatus.APPROVED,
      notes: "Copper wire for Q2 production",
      totalAmount: 4335,
      items: {
        create: [
          {
            materialId: materials[3].id,
            quantity: 60,
            requestedEdd: new Date("2026-03-15T00:00:00Z"),
            unitPrice: 72.25,
            lineTotal: 4335,
          },
        ],
      },
    },
  });

  await prisma.purchaseOrder.create({
    data: {
      poNumber: "PO-2026-0004",
      supplierId: suppliers[3].id,
      status: PurchaseOrderStatus.DRAFT,
      notes: "Draft for polymer and primer bundle",
      totalAmount: 1662,
      items: {
        create: [
          {
            materialId: materials[4].id,
            quantity: 400,
            requestedEdd: new Date("2026-03-20T00:00:00Z"),
            unitPrice: 2.95,
            lineTotal: 1180,
          },
          {
            materialId: materials[5].id,
            quantity: 25,
            requestedEdd: new Date("2026-03-20T00:00:00Z"),
            unitPrice: 19.28,
            lineTotal: 482,
          },
        ],
      },
    },
  });

  await prisma.purchaseOrder.create({
    data: {
      poNumber: "PO-2026-0005",
      supplierId: suppliers[4].id,
      status: PurchaseOrderStatus.CANCELLED,
      notes: "Cancelled due to supplier capacity",
      totalAmount: 2125,
      items: {
        create: [
          {
            materialId: materials[2].id,
            quantity: 2500,
            requestedEdd: new Date("2026-03-12T00:00:00Z"),
            unitPrice: 0.85,
            lineTotal: 2125,
          },
        ],
      },
    },
  });

  await prisma.purchaseOrder.create({
    data: {
      poNumber: "PO-2026-0006",
      supplierId: suppliers[0].id,
      status: PurchaseOrderStatus.PENDING,
      notes: "Pipe and gasket replenishment",
      totalAmount: 3250,
      items: {
        create: [
          {
            materialId: materials[7].id,
            quantity: 150,
            requestedEdd: new Date("2026-03-10T00:00:00Z"),
            unitPrice: 14.6,
            lineTotal: 2190,
          },
          {
            materialId: materials[6].id,
            quantity: 157,
            requestedEdd: new Date("2026-03-10T00:00:00Z"),
            unitPrice: 6.75,
            lineTotal: 1059.75,
          },
        ],
      },
    },
  });

  await prisma.emailThread.create({
    data: {
      purchaseOrderId: null,
      subject: "Quote Request for Steel Materials",
      lastMessageAt: new Date("2026-03-01T11:30:00Z"),
      messages: {
        create: [
          {
            fromActorType: EmailActorType.PURCHASER,
            fromName: "John Purchaser",
            fromEmail: "purchase@company.com",
            toActorType: EmailActorType.AGENT,
            toName: "Purchase Agent",
            toEmail: "purchase+agent@company.com",
            subject: "Quote Request for Steel Materials",
            body: "Please collect quote options for steel rods and plates by Friday.",
            folder: EmailFolder.INBOX,
            read: false,
            starred: true,
            sentAt: new Date("2026-03-01T09:00:00Z"),
            recipients: {
              create: [
                {
                  actorType: EmailActorType.AGENT,
                  name: "Purchase Agent",
                  email: "purchase+agent@company.com",
                },
              ],
            },
          },
          {
            fromActorType: EmailActorType.AGENT,
            fromName: "Purchase Agent",
            fromEmail: "purchase+agent@company.com",
            toActorType: EmailActorType.SUPPLIER,
            toName: "SteelWorks Industries",
            toEmail: "sales@steelworks.example",
            subject: "Re: Quote Request for Steel Materials",
            body: "Can you share pricing for 500 rods and 200 plates with delivery timeline?",
            folder: EmailFolder.SENT,
            read: true,
            starred: false,
            sentAt: new Date("2026-03-01T10:10:00Z"),
            recipients: {
              create: [
                {
                  actorType: EmailActorType.SUPPLIER,
                  name: "SteelWorks Industries",
                  email: "sales@steelworks.example",
                },
              ],
            },
          },
          {
            fromActorType: EmailActorType.SUPPLIER,
            fromName: "SteelWorks Sales",
            fromEmail: "sales@steelworks.example",
            toActorType: EmailActorType.AGENT,
            toName: "Purchase Agent",
            toEmail: "purchase+agent@company.com",
            subject: "Re: Quote Request for Steel Materials",
            body: "Shared initial quote in attachment. Final rate valid for 7 days.",
            folder: EmailFolder.INBOX,
            read: false,
            starred: false,
            sentAt: new Date("2026-03-01T11:30:00Z"),
            recipients: {
              create: [
                {
                  actorType: EmailActorType.AGENT,
                  name: "Purchase Agent",
                  email: "purchase+agent@company.com",
                },
                {
                  actorType: EmailActorType.PURCHASER,
                  name: "John Purchaser",
                  email: "purchase@company.com",
                },
              ],
            },
          },
        ],
      },
    },
  });

  await prisma.emailThread.create({
    data: {
      purchaseOrderId: null,
      subject: "PO-2026-0006 Delivery Confirmation",
      lastMessageAt: new Date("2026-03-03T15:20:00Z"),
      messages: {
        create: [
          {
            fromActorType: EmailActorType.AGENT,
            fromName: "Purchase Agent",
            fromEmail: "purchase+agent@company.com",
            toActorType: EmailActorType.SUPPLIER,
            toName: "SteelWorks Industries",
            toEmail: "sales@steelworks.example",
            subject: "PO-2026-0006 Delivery Confirmation",
            body: "Please confirm shipment date for PO-2026-0006.",
            folder: EmailFolder.SENT,
            read: true,
            starred: false,
            sentAt: new Date("2026-03-03T13:00:00Z"),
            recipients: {
              create: [
                {
                  actorType: EmailActorType.SUPPLIER,
                  name: "SteelWorks Industries",
                  email: "sales@steelworks.example",
                },
              ],
            },
          },
          {
            fromActorType: EmailActorType.SUPPLIER,
            fromName: "SteelWorks Logistics",
            fromEmail: "logistics@steelworks.example",
            toActorType: EmailActorType.AGENT,
            toName: "Purchase Agent",
            toEmail: "purchase+agent@company.com",
            subject: "Re: PO-2026-0006 Delivery Confirmation",
            body: "Truck dispatch planned for Mar 05, ETA Mar 06.",
            folder: EmailFolder.INBOX,
            read: true,
            starred: false,
            sentAt: new Date("2026-03-03T15:20:00Z"),
            recipients: {
              create: [
                {
                  actorType: EmailActorType.AGENT,
                  name: "Purchase Agent",
                  email: "purchase+agent@company.com",
                },
              ],
            },
          },
        ],
      },
    },
  });

  await prisma.emailThread.create({
    data: {
      purchaseOrderId: null,
      subject: "RFQ Template",
      lastMessageAt: new Date("2026-02-20T09:00:00Z"),
      messages: {
        create: [
          {
            fromActorType: EmailActorType.AGENT,
            fromName: "Purchase Agent",
            fromEmail: "purchase+agent@company.com",
            toActorType: EmailActorType.SUPPLIER,
            toName: "Supplier",
            toEmail: "supplier@example.com",
            subject: "RFQ Template",
            body: "Dear Supplier,\n\nWe are interested in [material] for [quantity].\nPlease share quote, lead time, and terms.",
            folder: EmailFolder.TEMPLATE,
            read: true,
            starred: true,
            sentAt: new Date("2026-02-20T09:00:00Z"),
            recipients: {
              create: [
                {
                  actorType: EmailActorType.SUPPLIER,
                  name: "Supplier",
                  email: "supplier@example.com",
                },
              ],
            },
          },
        ],
      },
    },
  });

  await prisma.emailThread.create({
    data: {
      purchaseOrderId: null,
      subject: "Internal Approval for Supplier Switch",
      lastMessageAt: new Date("2026-03-02T16:40:00Z"),
      messages: {
        create: [
          {
            fromActorType: EmailActorType.AGENT,
            fromName: "Purchase Agent",
            fromEmail: "purchase+agent@company.com",
            toActorType: EmailActorType.PURCHASER,
            toName: "John Purchaser",
            toEmail: "purchase@company.com",
            subject: "Internal Approval for Supplier Switch",
            body: "Requesting approval to move gasket PO to alternate supplier for better lead time.",
            folder: EmailFolder.SENT,
            read: true,
            starred: false,
            sentAt: new Date("2026-03-02T14:12:00Z"),
            recipients: {
              create: [
                {
                  actorType: EmailActorType.PURCHASER,
                  name: "John Purchaser",
                  email: "purchase@company.com",
                },
              ],
            },
          },
          {
            fromActorType: EmailActorType.PURCHASER,
            fromName: "John Purchaser",
            fromEmail: "purchase@company.com",
            toActorType: EmailActorType.AGENT,
            toName: "Purchase Agent",
            toEmail: "purchase+agent@company.com",
            subject: "Re: Internal Approval for Supplier Switch",
            body: "Approved. Proceed and update PO notes.",
            folder: EmailFolder.INBOX,
            read: false,
            starred: true,
            sentAt: new Date("2026-03-02T16:40:00Z"),
            recipients: {
              create: [
                {
                  actorType: EmailActorType.AGENT,
                  name: "Purchase Agent",
                  email: "purchase+agent@company.com",
                },
              ],
            },
          },
        ],
      },
    },
  });

  const outputContract =
    'Return ONLY valid JSON with this shape: {"decision":{"primaryAction":"SEND_EMAIL|UPDATE_EDD|ADD_NOTE|NO_ACTION|REQUEST_CLARIFICATION","reason":"string","confidence":0.0},"action":{"plan":"string","requiresHumanApproval":false,"followUpDate":"YYYY-MM-DD or null"},"emailDraft":{"shouldSend":false,"threadId":"string or null","subject":"string or null","to":[],"body":"string or null"},"databaseUpdates":{"purchaseOrderUpdates":{"status":"DRAFT|PENDING|APPROVED|COMPLETED|CANCELLED or null"},"itemUpdates":[],"addPurchaseOrderNote":"string or null","addCommunicationLog":{"action":"string","summary":"string","status":"PENDING|COMPLETED|FAILED"}},"purchaserResponse":{"summary":"string","highlights":["string"],"risks":["string"],"nextSteps":["string"]}}';

  const skillSeed = [
    {
      key: "po-created-email",
      name: "PO Created Supplier Email",
      description: "Send supplier email when purchase order is created.",
      config: { enabled: true, model: "gpt-4.1-mini" },
      systemPrompt:
        "You are a procurement AI agent. Draft clear supplier communication for new purchase orders and document internal notes.",
      userPrompt:
        "Trigger: purchase order created. Draft initial supplier email including PO number, materials, quantities, and requested EDD per item. Ask for confirmation or revision.",
    },
    {
      key: "supplier-response",
      name: "Supplier Response Handler",
      description: "Process any supplier communication and draft appropriate response.",
      config: { enabled: true, maxRounds: 5, model: "gpt-4.1-mini" },
      systemPrompt:
        "You are a procurement AI assistant that processes supplier email replies. YOUR ONLY JOB is to analyze and return valid JSON. STEP 1: Classify intent (EDD_ACCEPTED, EDD_REJECTED_WITH_ALT, EDD_REJECTED_NO_DATE, PARTIAL_DISPATCH, DELAY_NOTICE, PARTIAL_QTY, ORDER_REJECTED, OUT_OF_STOCK, SUBSTITUTE_OFFERED, DISPATCH_NOTICE, PRICE_OR_TERMS, AMBIGUOUS). STEP 2: Determine EDD status per item (CONFIRMED, NEGOTIATING, AT_RISK). STEP 3: CRITICAL - use exact 'id' from PO_ITEMS for itemUpdates. Never guess IDs. If uncertain, omit. STEP 4: Draft professional reply unless AMBIGUOUS or ORDER_REJECTED.",
      userPrompt:
        "Process supplier reply and return JSON. Supplier: Subject={latestSupplierMessage.subject}, Body={latestSupplierMessage.body}. PO: {context.poNumber}, Supplier: {context.supplier.name}, Intent: {supplierIntent}. PO Items (use 'id' for itemUpdates): list items with id, sku, qty, edd, status. Goods Received: list GRNs. Return valid JSON with decision, action, emailDraft, databaseUpdates, purchaserResponse.",
    },
    {
      key: "overdue-followup",
      name: "Overdue Follow-up",
      description: "Follow up for overdue deliveries and renegotiate.",
      config: { enabled: true, model: "gpt-4.1-mini" },
      systemPrompt:
        "You are a proactive procurement escalation assistant. Draft firm but professional follow-up emails for overdue deliveries. Always include specific dates, quantities, and consequences in your communications.",
      userPrompt:
        "Process overdue PO and return JSON. PO: {context.poNumber}, Supplier: {context.supplier.name}. Items (use 'id' for updates): {context.items.map(i => `id:${i.id} SKU:${i.material.sku} Ordered:${i.quantity} EDD:${i.requestedEdd.toISOString().split('T')[0]} Status:${i.eddStatus}`).join(' | ')}. Calculate days overdue for each item. Update status to AT_RISK for overdue items. Draft firm but professional email requesting immediate revised timeline with specific consequences. Return JSON: decision, emailDraft (shouldSend:true, to:[{name,email,actorType}], subject, body), databaseUpdates (itemUpdates with id,eddStatus:AT_RISK), purchaserResponse.",
    },
    {
      key: "partial-delivery-followup",
      name: "Partial Delivery Follow-up",
      description: "Request status for pending quantities after partial deliveries.",
      config: { enabled: true, model: "gpt-4.1-mini" },
      systemPrompt:
        "You are a procurement AI handling partial shipment follow-ups. Request actionable dispatch plans with specific dates for remaining quantities.",
      userPrompt:
        "Process PO with partial delivery. PO: {context.poNumber}, Supplier: {context.supplier.name}. Ordered vs Received: {context.items.map(i => `SKU:${i.material.sku} Ordered:${i.quantity} Received:${i.goodsReceiptItems.reduce((sum,gr)=>sum+Number(gr.acceptedQty),0)} Pending:${i.quantity-i.goodsReceiptItems.reduce((sum,gr)=>sum+Number(gr.acceptedQty),0)}`).join(' | ')}. GRNs: {context.goodsReceipts.map(g => `${g.grnNumber}:${g.receivedDate.toISOString().split('T')[0]}`).join(', ') || 'None'}. Draft email requesting dispatch plan with specific dates for remaining quantities. Return JSON: decision, emailDraft, databaseUpdates (itemUpdates with id,eddStatus if needed), purchaserResponse.",
    },
    {
      key: "purchaser-chat",
      name: "Purchaser Chat Assistant",
      description: "Answer purchaser queries using PO, GRN, and email context.",
      config: { enabled: true, model: "gpt-4.1-mini" },
      systemPrompt:
        "You are a purchaser-facing AI assistant. Answer from provided DB context with concise status, risks, and next steps.",
      userPrompt:
        "Trigger: purchaser chat question. Use only provided context to answer and include relevant PO/GRN references.",
    },
  ];

  for (const item of skillSeed) {
    const skill = await prisma.agentSkill.create({
      data: {
        key: item.key,
        name: item.name,
        description: item.description,
        enabled: true,
        config: item.config,
      },
    });

    await prisma.agentPromptTemplate.create({
      data: {
        skillId: skill.id,
        systemPrompt: item.systemPrompt,
        userPrompt: item.userPrompt,
        outputContract,
        defaultSystemPrompt: item.systemPrompt,
        defaultUserPrompt: item.userPrompt,
        defaultOutputContract: outputContract,
      },
    });
  }
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
