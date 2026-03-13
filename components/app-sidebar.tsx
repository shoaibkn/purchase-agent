"use client";

import * as React from "react";
import {
  ArrowLeft,
  ArrowRight,
  Brain,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Command,
  Contact,
  Frame,
  Inbox,
  LifeBuoy,
  Mail,
  Package,
  Send,
  Settings2,
  Sparkles,
  Users,
} from "lucide-react";

import { NavMain } from "@/components/nav-main";
import { NavProjects } from "@/components/nav-projects";
import { NavSecondary } from "@/components/nav-secondary";
import { NavUser } from "@/components/nav-user";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { Button } from "./ui/button";

const data = {
  user: {
    name: "shadcn",
    email: "m@example.com",
    avatar: "/avatars/shadcn.jpg",
  },
  navMain: [
    {
      title: "Materials",
      url: "/materials",
      icon: Package,
      isActive: true,
      items: [
        {
          title: "All Materials",
          url: "/materials",
        },
        {
          title: "Categories",
          url: "/materials/categories",
        },
        {
          title: "Add Material",
          url: "/materials/add-material",
        },
      ],
    },
    {
      title: "Suppliers",
      url: "/suppliers",
      icon: Users,
      items: [
        {
          title: "All Suppliers",
          url: "/suppliers",
        },
        {
          title: "Add Supplier",
          url: "/suppliers/add-supplier",
        },
        {
          title: "Contacts",
          url: "/suppliers/contacts",
        },
      ],
    },
    {
      title: "Purchase Order",
      url: "/purchase-order",
      icon: ClipboardList,
      items: [
        {
          title: "All Orders",
          url: "/purchase-order",
        },
        {
          title: "Create Order",
          url: "/purchase-order/create-order",
        },
        {
          title: "Pending",
          url: "/purchase-order/pending",
        },
        {
          title: "Completed",
          url: "/purchase-order/completed",
        },
        {
          title: "GRN / Receive Goods",
          url: "/purchase-order/grn",
        },
        {
          title: "GRN Listing",
          url: "/purchase-order/grn-list",
        },
      ],
    },
    {
      title: "Emails",
      url: "/emails",
      icon: Mail,
      items: [
        {
          title: "Inbox",
          url: "/emails/inbox",
        },
        {
          title: "Sent",
          url: "/emails/sent",
        },
        {
          title: "Templates",
          url: "/emails/templates",
        },
      ],
    },
    {
      title: "Agent Skills",
      url: "/agent-skills",
      icon: Brain,
      items: [
        {
          title: "Overview",
          url: "/agent-skills",
        },
        {
          title: "Configure",
          url: "/agent-skills/configure",
        },
        {
          title: "Prompts",
          url: "/agent-skills/prompts",
        },
        {
          title: "Test",
          url: "/agent-skills/test",
        },
        {
          title: "Purchaser Chat",
          url: "/agent-chat",
        },
      ],
    },
    {
      title: "Settings",
      url: "/settings",
      icon: Settings2,
      items: [
        {
          title: "General",
          url: "/settings/general",
        },
        {
          title: "Team",
          url: "/settings/team",
        },
        {
          title: "Billing",
          url: "/settings/billing",
        },
        {
          title: "Limits",
          url: "/settings/limits",
        },
      ],
    },
  ],
  navSecondary: [
    {
      title: "Support",
      url: "#",
      icon: LifeBuoy,
    },
    {
      title: "Feedback",
      url: "#",
      icon: Send,
    },
  ],
  projects: [
    {
      name: "Design Engineering",
      url: "#",
      icon: Frame,
    },
    {
      name: "Sales & Marketing",
      url: "#",
      icon: Contact,
    },
    {
      name: "Travel",
      url: "#",
      icon: Inbox,
    },
  ],
};

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  return (
    <Sidebar
      variant="floating"
      className="top-0 h-[calc(100svh-var(--sidebar-height))]! border-none"
      {...props}
    >
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <div className="flex flex-row align-top">
              <SidebarMenuButton size="lg" asChild>
                <a href="#">
                  <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
                    <Command className="size-4" />
                  </div>
                  <div className="grid flex-1 text-left text-sm leading-tight">
                    <span className="truncate font-medium">Acme Inc</span>
                    <span className="truncate text-xs">Enterprise</span>
                  </div>
                </a>
              </SidebarMenuButton>
              <div className="flex flex-row justify-end">
                <Button size={"icon"} variant={"ghost"}>
                  <ArrowLeft className="" />
                </Button>
                <Button size={"icon"} variant={"ghost"}>
                  <ArrowRight className="" />
                </Button>
              </div>
            </div>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={data.navMain} />
        {/*<NavProjects projects={data.projects} />*/}
        <NavSecondary items={data.navSecondary} className="mt-auto" />
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={data.user} />
      </SidebarFooter>
    </Sidebar>
  );
}
