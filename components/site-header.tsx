"use client";

import {
  Brain,
  ClipboardList,
  LayoutDashboard,
  Mail,
  Moon,
  Package,
  Settings2,
  SidebarIcon,
  Sun,
  Users,
} from "lucide-react";
import { useTheme } from "next-themes";
import { usePathname } from "next/navigation";

import { SearchForm } from "@/components/search-form";
import { HeaderBreadcrumb } from "@/components/header-breadcrumb";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { useSidebar } from "@/components/ui/sidebar";

const pageConfig: Record<string, { icon: React.ElementType; label: string }> = {
  "/": { icon: LayoutDashboard, label: "Dashboard" },
  "/materials": { icon: Package, label: "Materials" },
  "/materials/categories": { icon: Package, label: "Categories" },
  "/materials/add-material": { icon: Package, label: "Add Material" },
  "/suppliers": { icon: Users, label: "Suppliers" },
  "/suppliers/add-supplier": { icon: Users, label: "Add Supplier" },
  "/suppliers/contacts": { icon: Users, label: "Contacts" },
  "/purchase-order": { icon: ClipboardList, label: "Purchase Order" },
  "/purchase-order/create-order": { icon: ClipboardList, label: "Create Order" },
  "/purchase-order/pending": { icon: ClipboardList, label: "Pending Orders" },
  "/purchase-order/completed": { icon: ClipboardList, label: "Completed Orders" },
  "/purchase-order/grn": { icon: ClipboardList, label: "Goods Receiving (GRN)" },
  "/purchase-order/grn-list": { icon: ClipboardList, label: "GRN Listing" },
  "/emails": { icon: Mail, label: "Emails" },
  "/emails/inbox": { icon: Mail, label: "Inbox" },
  "/emails/sent": { icon: Mail, label: "Sent" },
  "/emails/templates": { icon: Mail, label: "Templates" },
  "/agent-skills": { icon: Brain, label: "Agent Skills" },
  "/agent-skills/configure": { icon: Brain, label: "Configure Skills" },
  "/agent-skills/prompts": { icon: Brain, label: "Prompt Templates" },
  "/agent-skills/test": { icon: Brain, label: "Test Skills" },
  "/agent-chat": { icon: Brain, label: "Purchaser Agent Chat" },
  "/settings": { icon: Settings2, label: "Settings" },
  "/settings/general": { icon: Settings2, label: "General" },
  "/settings/team": { icon: Settings2, label: "Team" },
  "/settings/billing": { icon: Settings2, label: "Billing" },
  "/settings/limits": { icon: Settings2, label: "Limits" },
};

export function SiteHeader() {
  const { state, toggleSidebar } = useSidebar();
  const { theme, setTheme } = useTheme();
  const pathname = usePathname();

  const config = pageConfig[pathname] || { icon: LayoutDashboard, label: "Dashboard" };
  const Icon = config.icon;

  return (
    <header
      className={cn(
        "fixed top-2 right-2 z-50 h-14 transition-[width] duration-300 ease-in-out rounded-t-lg border",
        state === "expanded"
          ? "w-[calc(100vw-var(--sidebar-width)-8px)]"
          : "w-[calc(100vw-16px)]",
      )}
    >
      <div className="flex h-6 w-full items-center justify-center gap-2 px-4 bg-sidebar border-b rounded-t-lg">
        <HeaderBreadcrumb />
      </div>
      <div className="bg-background text-sm flex flex-row justify-between px-6 h-8 ">
        <div className="flex flex-row items-center gap-2">
          <Icon size={12} />
          {config.label}
        </div>
        <div className="flex flex-row items-center gap-2">
          <Button
            size="icon"
            variant="ghost"
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            className="transition-all duration-300"
          >
            <Sun className="h-4 w-4 rotate-0 scale-100 transition-all duration-300 dark:-rotate-90 dark:scale-0" />
            <Moon className="absolute h-4 w-4 rotate-90 scale-0 transition-all duration-300 dark:rotate-0 dark:scale-100" />
          </Button>
          <Separator orientation="vertical" className="my-2" />
          <Button
            className="h-8 w-8"
            variant="ghost"
            size="icon"
            onClick={toggleSidebar}
          >
            <SidebarIcon />
          </Button>
        </div>
      </div>
    </header>
  );
}
