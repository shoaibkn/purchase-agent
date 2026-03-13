import { z } from "zod";

export const materialSchema = z.object({
  sku: z.string().trim().min(1),
  name: z.string().trim().min(1),
  description: z.string().trim().optional().nullable(),
  category: z.string().trim().min(1),
  unit: z.string().trim().min(1),
  unitCost: z.coerce.number().positive(),
  stockQty: z.coerce.number().int().min(0),
});

export const supplierSchema = z.object({
  name: z.string().trim().min(1),
  email: z.email(),
  phone: z.string().trim().optional().nullable(),
  address: z.string().trim().optional().nullable(),
  isActive: z.coerce.boolean().optional().default(true),
});

export const purchaseOrderItemSchema = z.object({
  materialId: z.string().trim().min(1),
  quantity: z.coerce.number().int().min(1),
  unitPrice: z.coerce.number().positive(),
  requestedEdd: z.coerce.date(),
});

export const purchaseOrderSchema = z.object({
  poNumber: z.string().trim().min(1),
  supplierId: z.string().trim().min(1),
  status: z.enum(["DRAFT", "PENDING", "APPROVED", "COMPLETED", "CANCELLED"]).optional(),
  orderDate: z.coerce.date().optional(),
  expectedDate: z.coerce.date().optional().nullable(),
  notes: z.string().trim().optional().nullable(),
  items: z.array(purchaseOrderItemSchema).min(1),
});

export const purchaseOrderStatusSchema = z.enum([
  "DRAFT",
  "PENDING",
  "APPROVED",
  "COMPLETED",
  "CANCELLED",
]);

export const emailActorTypeSchema = z.enum(["SUPPLIER", "AGENT", "PURCHASER"]);

export const emailFolderSchema = z.enum(["inbox", "sent", "template", "draft"]);

export const emailSendSchema = z.object({
  fromActorType: emailActorTypeSchema,
  fromAddress: z.email(),
  toActorType: emailActorTypeSchema.optional(),
  toName: z.string().trim().min(1).optional(),
  toEmail: z.email().optional(),
  recipients: z
    .array(
      z.object({
        actorType: emailActorTypeSchema,
        name: z.string().trim().min(1),
        email: z.email(),
      }),
    )
    .min(1),
  subject: z.string().trim().min(1),
  body: z.string().trim().min(1),
  threadId: z.string().trim().optional(),
  parentMessageId: z.string().trim().optional(),
  folder: z.enum(["INBOX", "SENT", "TEMPLATE", "DRAFT"]).optional(),
});

export const emailMessageUpdateSchema = z.object({
  read: z.boolean().optional(),
  starred: z.boolean().optional(),
  important: z.boolean().optional(),
});

export const grnItemSchema = z.object({
  purchaseOrderItemId: z.string().trim().min(1),
  materialId: z.string().trim().min(1),
  receivedQty: z.coerce.number().int().min(1),
  acceptedQty: z.coerce.number().int().min(0),
  rejectedQty: z.coerce.number().int().min(0).default(0),
  remarks: z.string().trim().optional().nullable(),
});

export const createGrnSchema = z.object({
  purchaseOrderId: z.string().trim().min(1),
  receivedDate: z.coerce.date(),
  receivedBy: z.string().trim().min(1),
  referenceNo: z.string().trim().optional().nullable(),
  notes: z.string().trim().optional().nullable(),
  items: z.array(grnItemSchema).min(1),
});
