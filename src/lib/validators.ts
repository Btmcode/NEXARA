import { z } from "zod";

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(64),
  email: z.string().trim().email("Invalid email address").max(254).toLowerCase(),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128)
    .regex(/[a-z]/, "Password must contain a lowercase letter")
    .regex(/[A-Z]/, "Password must contain an uppercase letter")
    .regex(/[0-9]/, "Password must contain a digit"),
});

export const loginSchema = z.object({
  email: z.string().trim().email().max(254).toLowerCase(),
  password: z.string().min(1).max(128),
});

export const deployPodSchema = z.object({
  gpuOfferId: z.string().min(1).max(64),
  name: z
    .string()
    .trim()
    .min(1, "Pod name is required")
    .max(64)
    .regex(/^[a-zA-Z0-9][a-zA-Z0-9 _-]*$/, "Pod name contains invalid characters"),
  image: z
    .string()
    .trim()
    .max(256)
    .regex(/^[a-zA-Z0-9._/-]+(:[a-zA-Z0-9._-]+)?$/, "Invalid container image reference")
    .optional(),
  containerDiskGb: z.number().int().min(5).max(200).optional(),
  volumeDiskGb: z.number().int().min(0).max(500).optional(),
});

export const topupSchema = z.object({
  amount: z.number().positive("Amount must be positive").max(10000, "Maximum top-up is $10,000"),
});

export const createEndpointSchema = z
  .object({
    gpuOfferId: z.string().min(1).max(64),
    name: z
      .string()
      .trim()
      .min(1, "Endpoint name is required")
      .max(48, "Endpoint name must be at most 48 characters"),
    image: z.string().trim().max(120).optional(),
    workersMin: z.number().int().min(0).max(3),
    workersMax: z.number().int().min(1).max(6),
    idleTimeout: z.number().int().min(5).max(300),
  })
  .refine((data) => data.workersMax >= data.workersMin, {
    message: "workersMax must be at least workersMin",
    path: ["workersMax"],
  });

export const submitRequestSchema = z.object({
  input: z.string().max(8000, "Input must be at most 8000 characters").optional(),
});

export const adminUpdateUserSchema = z
  .object({
    balance: z.number().min(0).max(1000000).optional(),
    role: z.enum(["USER", "ADMIN"]).optional(),
    status: z.enum(["ACTIVE", "SUSPENDED"]).optional(),
    reason: z.string().trim().min(3, "Reason must be at least 3 characters").max(500).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.balance !== undefined && (data.reason === undefined || data.reason.length < 3)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["reason"],
        message: "A reason is required for balance adjustments",
      });
    }
  });

export const adminUpsertGpuSchema = z.object({
  name: z.string().trim().min(1).max(64),
  model: z.string().trim().min(1).max(64),
  vram: z.number().int().min(1).max(512),
  ram: z.number().int().min(1).max(2048),
  vcpus: z.number().int().min(1).max(256),
  pricePerHour: z.number().min(0.01).max(1000),
  cloudType: z.enum(["COMMUNITY", "SECURE"]),
  region: z.string().trim().min(1).max(64),
  datacenter: z.string().trim().min(1).max(64),
  provider: z.string().trim().min(1).max(64),
  status: z.enum(["ACTIVE", "MAINTENANCE", "RETIRED"]).optional(),
  stock: z.number().int().min(0).max(10000).optional(),
  bandwidthGbps: z.number().min(0.1).max(100).optional(),
});

export const adminUpdateGpuSchema = z.object({
  pricePerHour: z.number().min(0.01).max(1000).optional(),
  status: z.enum(["ACTIVE", "MAINTENANCE", "RETIRED"]).optional(),
  stock: z.number().int().min(0).max(10000).optional(),
});

export const adminUpdateSettingsSchema = z.object({
  commissionRate: z.number().min(0).max(0.5),
  minTopup: z.number().min(1).max(1000).optional(),
  maintenanceMode: z.boolean().optional(),
});

export const pageParamSchema = z.coerce
  .number()
  .int()
  .min(1)
  .max(200)
  .default(1);

export const TX_TYPES = ["DEPOSIT", "USAGE", "PAYOUT", "ADJUSTMENT", "REFUND"] as const;
export const SEVERITIES = ["INFO", "WARN", "CRITICAL"] as const;
export const GPU_STATUSES = ["ACTIVE", "MAINTENANCE", "RETIRED"] as const;

export const transactionTypeParamSchema = z.enum(TX_TYPES);
export const severityParamSchema = z.enum(SEVERITIES);
export const gpuStatusParamSchema = z.enum(GPU_STATUSES);

export function zodMessage(error: z.ZodError): string {
  return error.issues[0]?.message || "Invalid input";
}
