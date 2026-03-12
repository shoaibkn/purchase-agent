"use client";
import { AppSidebar } from "@/components/app-sidebar";
import { SiteHeader } from "@/components/site-header";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  SidebarInset,
  SidebarProvider,
  useSidebar,
} from "@/components/ui/sidebar";

function PageContent() {
  const { state } = useSidebar();

  return (
    <>
      <SiteHeader />
      <div className="flex flex-1">
        <AppSidebar />
        <SidebarInset
          className={`h-[calc(100vh-73px)] fixed w-[calc(100vw-var(--sidebar-width)-8px)] rounded-b-lg bottom-2 right-2 border transition-[width] duration-300 ease-in-out
            ${state === "expanded" ? "" : "w-[calc(100vw-16px)]"}
            `}
        >
          <ScrollArea className="h-[calc(100vh-73px)] p-2 rounded-lg">
            <div className="grid auto-rows-min gap-4 md:grid-cols-3">
              <div className="aspect-video rounded-xl bg-muted/50" />
              <div className="aspect-video rounded-xl bg-muted/50" />
              <div className="aspect-video rounded-xl bg-muted/50" />
              <div className="aspect-video rounded-xl bg-muted/50" />
              <div className="aspect-video rounded-xl bg-muted/50" />
              <div className="aspect-video rounded-xl bg-muted/50" />
              <div className="aspect-video rounded-xl bg-muted/50" />
              <div className="aspect-video rounded-xl bg-muted/50" />
              <div className="aspect-video rounded-xl bg-muted/50" />
              <div className="aspect-video rounded-xl bg-muted/50" />
              <div className="aspect-video rounded-xl bg-muted/50" />
              <div className="aspect-video rounded-xl bg-muted/50" />
              <div className="aspect-video rounded-xl bg-muted/50" />
              <div className="aspect-video rounded-xl bg-muted/50" />
            </div>
          </ScrollArea>
        </SidebarInset>
      </div>
    </>
  );
}

export default function Page() {
  return (
    <div className="[--header-height:calc(--spacing(14))]">
      <SidebarProvider className="flex flex-col w-full">
        <PageContent />
      </SidebarProvider>
    </div>
  );
}
