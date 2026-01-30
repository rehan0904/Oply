import { z } from 'zod';
export declare const registerSchema: z.ZodObject<{
    email: z.ZodString;
    password: z.ZodString;
    username: z.ZodOptional<z.ZodString>;
    dateOfBirth: z.ZodEffects<z.ZodString, string, string>;
}, "strip", z.ZodTypeAny, {
    email: string;
    dateOfBirth: string;
    password: string;
    username?: string | undefined;
}, {
    email: string;
    dateOfBirth: string;
    password: string;
    username?: string | undefined;
}>;
export declare const loginSchema: z.ZodObject<{
    email: z.ZodString;
    password: z.ZodString;
}, "strip", z.ZodTypeAny, {
    email: string;
    password: string;
}, {
    email: string;
    password: string;
}>;
export declare const messageSchema: z.ZodObject<{
    content: z.ZodString;
    sessionId: z.ZodString;
}, "strip", z.ZodTypeAny, {
    sessionId: string;
    content: string;
}, {
    sessionId: string;
    content: string;
}>;
export declare const reportReasons: readonly ["harassment", "inappropriate_content", "spam", "underage_user", "threats", "impersonation", "other"];
export declare const reportSchema: z.ZodObject<{
    reportedId: z.ZodString;
    sessionId: z.ZodOptional<z.ZodString>;
    reason: z.ZodEnum<["harassment", "inappropriate_content", "spam", "underage_user", "threats", "impersonation", "other"]>;
    description: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    reportedId: string;
    reason: "harassment" | "inappropriate_content" | "spam" | "underage_user" | "other" | "threats" | "impersonation";
    sessionId?: string | undefined;
    description?: string | undefined;
}, {
    reportedId: string;
    reason: "harassment" | "inappropriate_content" | "spam" | "underage_user" | "other" | "threats" | "impersonation";
    sessionId?: string | undefined;
    description?: string | undefined;
}>;
export declare const blockSchema: z.ZodObject<{
    blockedId: z.ZodString;
}, "strip", z.ZodTypeAny, {
    blockedId: string;
}, {
    blockedId: string;
}>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type MessageInput = z.infer<typeof messageSchema>;
export type ReportInput = z.infer<typeof reportSchema>;
export type BlockInput = z.infer<typeof blockSchema>;
