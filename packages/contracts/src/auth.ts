import { z } from "zod";

export const APP_ROLE_IDS = ["tower", "gate", "warehouse", "driver"] as const;
export const AppRoleIdSchema = z.enum(APP_ROLE_IDS);
export type AppRoleId = z.infer<typeof AppRoleIdSchema>;

export const SessionUserSchema = z.object({
  id: z.string(),
  username: z.string(),
  name: z.string(),
  role: AppRoleIdSchema,
  driverId: z.string().nullable(),
});
export type SessionUser = z.infer<typeof SessionUserSchema>;

export const LoginInputSchema = z.object({
  username: z.string().trim().min(1).max(64),
  password: z.string().min(1).max(128),
});
export type LoginInput = z.infer<typeof LoginInputSchema>;

export const RegisterInputSchema = z.object({
  username: z
    .string()
    .trim()
    .min(2)
    .max(64)
    .regex(/^[a-zA-Z0-9._-]+$/, "Username may only contain letters, numbers, ., _, or -"),
  password: z.string().min(6).max(128),
  name: z.string().trim().min(2).max(120),
  role: AppRoleIdSchema.default("driver"),
  phone: z.string().trim().max(40).optional(),
  licenseClass: z.string().trim().max(20).optional(),
  licenseExpiry: z.string().trim().max(32).optional(),
});
export type RegisterInput = z.input<typeof RegisterInputSchema>;

export const LoginResponseSchema = z.object({
  token: z.string(),
  user: SessionUserSchema,
});
export type LoginResponse = z.infer<typeof LoginResponseSchema>;

export const AuthStatusSchema = z.object({
  needsSetup: z.boolean(),
});
export type AuthStatus = z.infer<typeof AuthStatusSchema>;

export const SetupInputSchema = z.object({
  username: RegisterInputSchema.shape.username,
  password: z.string().min(8).max(128),
  name: RegisterInputSchema.shape.name,
});
export type SetupInput = z.input<typeof SetupInputSchema>;
