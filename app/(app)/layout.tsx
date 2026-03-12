"use client";
import { AppSidebar } from "@/components/app-sidebar";
import { SiteHeader } from "@/components/site-header";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  SidebarInset,
  SidebarProvider,
  useSidebar,
} from "@/components/ui/sidebar";

function LayoutContent({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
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
            {children}
          </ScrollArea>
        </SidebarInset>
      </div>
    </>
  );
}

export default function AppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="[--header-height:calc(--spacing(14))]">
      <SidebarProvider className="flex flex-col w-full">
        <LayoutContent>{children}</LayoutContent>
      </SidebarProvider>
    </div>
  );
}
