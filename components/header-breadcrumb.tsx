"use client";

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { usePathname } from "next/navigation";

const pathLabels: Record<string, string> = {
  "": "Home",
  "materials": "Materials",
  "suppliers": "Suppliers",
  "purchase-order": "Purchase Order",
  "emails": "Emails",
  "agent-skills": "Agent Skills",
  "agent-chat": "Agent Chat",
  "settings": "Settings",
  "categories": "Categories",
  "add-material": "Add Material",
  "add-supplier": "Add Supplier",
  "contacts": "Contacts",
  "create-order": "Create Order",
  "pending": "Pending",
  "completed": "Completed",
  "grn": "Goods Receiving",
  "grn-list": "GRN Listing",
  "inbox": "Inbox",
  "sent": "Sent",
  "templates": "Templates",
  "configure": "Configure",
  "prompts": "Prompt Templates",
  "test": "Test",
  "chat": "Chat",
  "general": "General",
  "team": "Team",
  "billing": "Billing",
  "limits": "Limits",
};

export function HeaderBreadcrumb() {
  const pathname = usePathname();

  const segments = pathname.split("/").filter(Boolean);

  const breadcrumbs = segments.map((segment, index) => ({
    label: pathLabels[segment] || segment,
    href: "/" + segments.slice(0, index + 1).join("/"),
    isLast: index === segments.length - 1,
  }));

  return (
    <Breadcrumb className="hidden sm:block">
      <BreadcrumbList>
        <BreadcrumbItem>
          <BreadcrumbLink href="/">Home</BreadcrumbLink>
        </BreadcrumbItem>
        {breadcrumbs.map((crumb, index) => (
          <span key={crumb.href} className="flex items-center">
            <BreadcrumbSeparator />
            {crumb.isLast ? (
              <BreadcrumbPage>{crumb.label}</BreadcrumbPage>
            ) : (
              <BreadcrumbLink href={crumb.href}>{crumb.label}</BreadcrumbLink>
            )}
          </span>
        ))}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
