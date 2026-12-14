import { describe, expect, it } from "vitest";
import {
  createAccountSchema,
  createBodyMetricSchema,
  createCountryVisitSchema,
  createExerciseSchema,
  createGoalSchema,
  createHabitLogSchema,
  createHabitSchema,
  createHoldingSchema,
  createMilestoneSchema,
  createNetWorthSnapshotSchema,
  createPlannedTripSchema,
  createTransactionSchema,
  createTripSchema,
  createWorkoutSchema,
  createWorkoutSetSchema,
  loginSchema,
  registerSchema,
  updateGoalSchema,
  updateMilestoneSchema,
  updateTransactionSchema,
} from "./index.js";

describe("shared schemas", () => {
  it("validates auth register/login payloads", () => {
    expect(registerSchema.parse({ email: "User@Example.com", password: "password123", name: "  Ada  " }).email).toBe("User@Example.com");
    expect(registerSchema.parse({ email: "  spaced@example.com  ", password: "password123" }).email).toBe("spaced@example.com");
    expect(registerSchema.safeParse({ email: "bad", password: "short" }).success).toBe(false);
    expect(loginSchema.parse({ email: "a@b.co", password: "password123" }).password).toBe("password123");
  });

  it("validates wealth create schemas and coercion", () => {
    const acct = createAccountSchema.parse({ name: "Checking", type: "checking", currency: "usd", balance: "12.5" });
    expect(acct.currency).toBe("usd");
    expect(acct.balance).toBe(12.5);

    const tx = createTransactionSchema.parse({ date: "2026-01-02", amount: 10, currency: "USD", type: "expense" });
    expect(tx.date instanceof Date).toBe(true);
    expect(createTransactionSchema.safeParse({ date: "2026-01-02", amount: 0, currency: "USD", type: "expense" }).success).toBe(false);

    expect(createNetWorthSnapshotSchema.parse({ date: "2026-01-02", amount: -5 }).amount).toBe(-5);
    expect(createHoldingSchema.parse({ symbol: "aapl", quantity: "2", currency: "USD" }).symbol).toBe("aapl");
  });

  it("requires at least one field for update schemas", () => {
    expect(updateTransactionSchema.safeParse({}).success).toBe(false);
    expect(updateTransactionSchema.parse({ category: "Food" }).category).toBe("Food");
    expect(updateGoalSchema.safeParse({}).success).toBe(false);
    expect(updateMilestoneSchema.safeParse({}).success).toBe(false);
    expect(updateMilestoneSchema.parse({ completed: true }).completed).toBe(true);
  });

  it("validates fitness schemas", () => {
    expect(createExerciseSchema.parse({ name: "Bench" }).name).toBe("Bench");
    expect(createWorkoutSchema.parse({ date: "2026-01-02" }).date instanceof Date).toBe(true);
    expect(createWorkoutSetSchema.parse({ workoutId: "w", exerciseId: "e", reps: 5, weight: 100 }).reps).toBe(5);
    expect(createWorkoutSetSchema.safeParse({ workoutId: "", exerciseId: "e" }).success).toBe(false);
    expect(createBodyMetricSchema.parse({ date: "2026-01-02", type: "weight", value: 80, unit: "kg" }).unit).toBe("kg");
  });

  it("validates habits, goals, and travel schemas", () => {
    expect(createHabitSchema.parse({ name: "Read" }).active).toBe(true);
    expect(createHabitLogSchema.parse({ habitId: "h", date: "2026-01-02", completed: false }).completed).toBe(false);

    const goal = createGoalSchema.parse({ title: "Run marathon", status: "active", linkedModule: "FITNESS" });
    expect(goal.linkedModule).toBe("FITNESS");
    expect(createMilestoneSchema.parse({ goalId: "g", title: "10k" }).sortOrder).toBe(0);

    expect(createTripSchema.parse({ name: "Japan" }).name).toBe("Japan");
    expect(createCountryVisitSchema.parse({ country: "Japan", city: "Tokyo" }).city).toBe("Tokyo");
    expect(createPlannedTripSchema.parse({ destination: "Italy" }).destination).toBe("Italy");
  });
});
