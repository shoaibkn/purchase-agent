import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { actorProfiles, sharedPurchaseAddresses } from "@/lib/email";

type Contact = {
  actorType: "SUPPLIER" | "AGENT" | "PURCHASER";
  name: string;
  email: string;
};

function dedupeContacts(contacts: Contact[]) {
  const map = new Map<string, Contact>();

  for (const contact of contacts) {
    map.set(`${contact.actorType}:${contact.email.toLowerCase()}`, contact);
  }

  return Array.from(map.values());
}

export async function GET() {
  const suppliers = await prisma.supplier.findMany({
    select: {
      name: true,
      email: true,
    },
    where: {
      isActive: true,
    },
    orderBy: { name: "asc" },
  });

  const priorRecipients = await prisma.emailRecipient.findMany({
    select: {
      actorType: true,
      name: true,
      email: true,
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  const internalContacts: Contact[] = [
    {
      actorType: "PURCHASER",
      name: actorProfiles.PURCHASER.name,
      email: sharedPurchaseAddresses[0],
    },
    {
      actorType: "AGENT",
      name: actorProfiles.AGENT.name,
      email: sharedPurchaseAddresses[1],
    },
  ];

  const supplierContacts: Contact[] = suppliers.map((supplier: (typeof suppliers)[number]) => ({
    actorType: "SUPPLIER",
    name: supplier.name,
    email: supplier.email,
  }));

  const historyContacts: Contact[] = priorRecipients.map((recipient: (typeof priorRecipients)[number]) => ({
    actorType: recipient.actorType,
    name: recipient.name,
    email: recipient.email,
  }));

  const contacts = dedupeContacts([...internalContacts, ...supplierContacts, ...historyContacts]);
  return NextResponse.json(contacts);
}
