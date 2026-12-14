import { z } from "zod";

export const wealthAccountTypeSchema = z.enum([
  "cash",
  "checking",
  "savings",
  "investment",
  "credit",
  "loan",
  "asset",
  "other",
]);

export const transactionTypeSchema = z.enum(["income", "expense", "transfer"]);

export const createAccountSchema = z.object({
  name: z.string().trim().min(1).max(100),
  type: wealthAccountTypeSchema.default("other"),
  currency: z.string().trim().length(3).default("USD"),
  balance: z.coerce.number().default(0),
});

export const createNetWorthSnapshotSchema = z.object({
  date: z.coerce.date(),
  amount: z.coerce.number(),
  currency: z.string().trim().length(3).default("USD"),
});

export const createTransactionSchema = z.object({
  accountId: z.string().optional().nullable(),
  date: z.coerce.date(),
  amount: z.coerce.number().positive(),
  currency: z.string().trim().length(3).default("USD"),
  category: z.string().trim().max(100).optional().nullable(),
  description: z.string().trim().max(500).optional().nullable(),
  type: transactionTypeSchema,
});

export const createHoldingSchema = z.object({
  accountId: z.string().optional().nullable(),
  symbol: z.string().trim().min(1).max(20),
  name: z.string().trim().max(120).optional().nullable(),
  quantity: z.coerce.number(),
  costBasis: z.coerce.number().optional().nullable(),
  currency: z.string().trim().length(3).default("USD"),
});

export const updateAccountSchema = createAccountSchema.partial().refine(
  (v) => Object.keys(v).length > 0,
  { message: "At least one field is required" },
);
export const updateNetWorthSnapshotSchema = createNetWorthSnapshotSchema.partial().refine(
  (v) => Object.keys(v).length > 0,
  { message: "At least one field is required" },
);
export const updateTransactionSchema = createTransactionSchema.partial().refine(
  (v) => Object.keys(v).length > 0,
  { message: "At least one field is required" },
);
export const updateHoldingSchema = createHoldingSchema.partial().refine(
  (v) => Object.keys(v).length > 0,
  { message: "At least one field is required" },
);

export type CreateAccountInput = z.infer<typeof createAccountSchema>;
export type CreateNetWorthSnapshotInput = z.infer<typeof createNetWorthSnapshotSchema>;
export type CreateTransactionInput = z.infer<typeof createTransactionSchema>;
export type CreateHoldingInput = z.infer<typeof createHoldingSchema>;
export type UpdateAccountInput = z.infer<typeof updateAccountSchema>;
export type UpdateNetWorthSnapshotInput = z.infer<typeof updateNetWorthSnapshotSchema>;
export type UpdateTransactionInput = z.infer<typeof updateTransactionSchema>;
export type UpdateHoldingInput = z.infer<typeof updateHoldingSchema>;
