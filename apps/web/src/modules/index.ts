import type { ModuleDefinition } from "./types";
import { wealthModule } from "./wealth";
import { fitnessModule } from "./fitness";
import { travelModule } from "./travel";
import { habitsModule } from "./habits";
import { goalsModule } from "./goals";

export const modules: ModuleDefinition[] = [
  wealthModule,
  fitnessModule,
  travelModule,
  habitsModule,
  goalsModule,
];

export type { ModuleDefinition, ModuleWidget } from "./types";
