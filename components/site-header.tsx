"use client";

import { Cuboid, LayoutDashboard, SidebarIcon } from "lucide-react";
import { dashboardIcon } from "@/components/icons/dashboard";

import { SearchForm } from "@/components/search-form";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { useSidebar } from "@/components/ui/sidebar";

export function SiteHeader() {
  const { state, toggleSidebar } = useSidebar();

  return (
    <header
      className={cn(
        "fixed top-2 right-2 z-50 h-14 transition-[width] duration-300 ease-in-out rounded-t-lg border",
        state === "expanded"
          ? "w-[calc(100vw-var(--sidebar-width)-8px)]"
          : "w-[calc(100vw-16px)]",
      )}
    >
      <div className="flex h-6 w-full items-center justify-center gap-2 px-4 bg-sidebar border-b rounded-t-2xl">
        <Breadcrumb className="hidden sm:block">
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink href="#">Build Your Application</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>Data Fetching</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
        {/*<SearchForm className="w-full sm:ml-auto sm:w-auto" />*/}
      </div>
      <div className="bg-background text-sm flex flex-row justify-between px-6 h-8 ">
        <div className="flex flex-row items-center gap-2">
          <LayoutDashboard size={12} />
          Dashboard
        </div>
        <div className="flex flex-row items-center gap-2">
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
