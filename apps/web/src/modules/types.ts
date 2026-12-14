import type { ComponentType } from "react";

export type ModuleWidget = {
  id: string;
  title: string;
  component: ComponentType;
};

export type ModuleDefinition = {
  id: "wealth" | "fitness" | "travel" | "habits" | "goals";
  label: string;
  path: string;
  accent: "brass" | "sage" | "blue" | "terracotta" | "champagne";
  navLabel: string;
  page: ComponentType;
  widgets: ModuleWidget[];
};
