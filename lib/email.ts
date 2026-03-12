export type EmailActorType = "SUPPLIER" | "AGENT" | "PURCHASER";

export const actorProfiles: Record<EmailActorType, { name: string; email: string }> = {
  AGENT: {
    name: "Purchase Agent",
    email: "purchase+agent@company.com",
  },
  PURCHASER: {
    name: "John Purchaser",
    email: "purchase@company.com",
  },
  SUPPLIER: {
    name: "Supplier Contact",
    email: "supplier@example.com",
  },
};

export const sharedPurchaseAddresses = [
  "purchase@company.com",
  "purchase+agent@company.com",
] as const;

export function getAllowedFromAddresses(actorType: EmailActorType) {
  if (actorType === "SUPPLIER") {
    return ["supplier@example.com"];
  }

  return [...sharedPurchaseAddresses];
}

export function folderToDbFolder(folder: "inbox" | "sent" | "template" | "draft") {
  if (folder === "template") return "TEMPLATE" as const;
  if (folder === "draft") return "DRAFT" as const;
  if (folder === "sent") return "SENT" as const;
  return "INBOX" as const;
}
