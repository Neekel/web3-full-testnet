/**
 * Zod validation schemas for API inputs
 */

import { z } from 'zod'

// Common patterns
export const ethereumAddressRegex = /^0x[a-fA-F0-9]{40}$/
export const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// Wallet address schema
export const walletAddressSchema = z.string()
  .regex(ethereumAddressRegex, 'Invalid Ethereum address format')
  .transform(addr => addr.toLowerCase())

// UUID schema
export const uuidSchema = z.string()
  .regex(uuidRegex, 'Invalid UUID format')

// Task completion schema
export const taskCompletionSchema = z.object({
  taskId: z.union([
    z.string().regex(uuidRegex, 'Invalid task ID'),
    z.string().regex(/^\d+$/, 'Invalid task ID').transform(Number),
    z.number().int().positive()
  ]),
  taskType: z.string().optional(),
})

// Task verification schema
export const taskVerificationSchema = z.object({
  taskId: z.union([
    z.string().regex(uuidRegex, 'Invalid task ID'),
    z.string().regex(/^\d+$/, 'Invalid task ID').transform(Number),
    z.number().int().positive()
  ]),
  taskType: z.string().min(1, 'Task type required'),
  tweetUrl: z.string().url('Invalid tweet URL').optional(),
  walletAddress: walletAddressSchema,
  userId: uuidSchema,
})

// Ritual verification schema
export const ritualVerificationSchema = z.object({
  walletAddress: walletAddressSchema,
  prediction: z.string().min(1).max(500, 'Prediction too long'),
})

// Meditation completion schema
export const meditationCompletionSchema = z.object({
  walletAddress: walletAddressSchema,
  meditationId: z.string().optional(),
  duration: z.number().int().min(0).max(3600, 'Invalid duration').optional(),
})

// Wheel spin schema
export const wheelSpinSchema = z.object({
  walletAddress: walletAddressSchema,
  spinType: z.enum(['free', 'paid'], { errorMap: () => ({ message: 'Invalid spin type' }) }),
})

// Referral registration schema
export const referralRegistrationSchema = z.object({
  walletAddress: walletAddressSchema,
  referralCode: z.string().min(6).max(20).optional(),
  email: z.string().email('Invalid email').optional(),
})

// Admin task creation schema
export const adminTaskCreateSchema = z.object({
  title: z.string().min(1, 'Title required').max(200, 'Title too long'),
  description: z.string().max(1000, 'Description too long').optional(),
  tokens: z.number().positive('Tokens must be positive').max(1000000, 'Tokens too high'),
  task_type: z.enum([
    'twitter_follow',
    'twitter_engagement',
    'telegram_channel',
    'telegram_chat',
    'discord',
    'custom'
  ]),
  link: z.string().url('Invalid URL').optional(),
  action_url: z.string().url('Invalid action URL').optional(),
  is_active: z.boolean().optional(),
})

// Admin task update schema
export const adminTaskUpdateSchema = adminTaskCreateSchema.partial()

// Sephirot unlock schema
export const sephirotUnlockSchema = z.object({
  walletAddress: walletAddressSchema,
  sephirotId: z.number().int().min(1).max(10, 'Invalid Sephirot ID'),
})

// Amount validation (for KCODE transfers)
export const kcodeAmountSchema = z.number()
  .positive('Amount must be positive')
  .max(1000000, 'Amount too high')
  .refine(val => Number.isFinite(val), 'Amount must be a valid number')

// Pagination schema
export const paginationSchema = z.object({
  page: z.number().int().positive().default(1),
  limit: z.number().int().positive().max(100, 'Limit too high').default(20),
})

// Helper function to validate and parse request body
export async function validateRequestBody<T>(
  request: Request,
  schema: z.ZodSchema<T>
): Promise<{ success: true; data: T } | { success: false; error: string; details?: any }> {
  try {
    const body = await request.json()
    const result = schema.safeParse(body)
    
    if (!result.success) {
      return {
        success: false,
        error: 'Invalid request data',
        details: result.error.flatten()
      }
    }
    
    return {
      success: true,
      data: result.data
    }
  } catch (error) {
    return {
      success: false,
      error: 'Invalid JSON in request body'
    }
  }
}

// Helper function to validate query parameters
export function validateQueryParams<T>(
  searchParams: URLSearchParams,
  schema: z.ZodSchema<T>
): { success: true; data: T } | { success: false; error: string; details?: any } {
  try {
    const params = Object.fromEntries(searchParams.entries())
    const result = schema.safeParse(params)
    
    if (!result.success) {
      return {
        success: false,
        error: 'Invalid query parameters',
        details: result.error.flatten()
      }
    }
    
    return {
      success: true,
      data: result.data
    }
  } catch (error) {
    return {
      success: false,
      error: 'Invalid query parameters'
    }
  }
}
