"use client";

import * as TabsPrimitive from "@radix-ui/react-tabs";
import type { ComponentPropsWithoutRef, ElementRef } from "react";
import { forwardRef } from "react";

export const Tabs = TabsPrimitive.Root;

export const TabsList = forwardRef<
  ElementRef<typeof TabsPrimitive.List>,
  ComponentPropsWithoutRef<typeof TabsPrimitive.List>
>(function TabsList({ className = "", ...props }, ref) {
  return (
    <TabsPrimitive.List
      ref={ref}
      className={[
        "inline-flex h-10 items-center gap-1 rounded-[8px] border border-line bg-walnut/50 p-1 text-limestone",
        className,
      ].join(" ")}
      {...props}
    />
  );
});

export const TabsTrigger = forwardRef<
  ElementRef<typeof TabsPrimitive.Trigger>,
  ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger>
>(function TabsTrigger({ className = "", ...props }, ref) {
  return (
    <TabsPrimitive.Trigger
      ref={ref}
      className={[
        "inline-flex items-center justify-center whitespace-nowrap rounded-[6px] px-3 py-1.5 text-sm transition-colors duration-subtle ease-subtle",
        "data-[state=active]:bg-estate data-[state=active]:text-ivory data-[state=active]:border data-[state=active]:border-line",
        "hover:text-ivory focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-brass/60",
        className,
      ].join(" ")}
      {...props}
    />
  );
});

export const TabsContent = forwardRef<
  ElementRef<typeof TabsPrimitive.Content>,
  ComponentPropsWithoutRef<typeof TabsPrimitive.Content>
>(function TabsContent({ className = "", ...props }, ref) {
  return (
    <TabsPrimitive.Content
      ref={ref}
      className={["mt-4 focus-visible:outline-none", className].join(" ")}
      {...props}
    />
  );
});
