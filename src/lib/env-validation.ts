import { z } from 'zod'

// Environment variables schema
const envSchema = z.object({
  // Database
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  
  // NextAuth
  NEXTAUTH_URL: z.string().url('NEXTAUTH_URL must be a valid URL'),
  NEXTAUTH_SECRET: z.string().min(32, 'NEXTAUTH_SECRET must be at least 32 characters long'),
  
  // Google Gemini API
  GOOGLE_API_KEY: z.string().min(1, 'GOOGLE_API_KEY is required'),
  
  // Node environment
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
})

export type Env = z.infer<typeof envSchema>

let validatedEnv: Env | null = null

/**
 * Validates and returns environment variables
 * Throws an error if validation fails
 */
export function validateEnv(): Env {
  if (validatedEnv) {
    return validatedEnv
  }

  try {
    validatedEnv = envSchema.parse(process.env)
    return validatedEnv
  } catch (error) {
    if (error instanceof z.ZodError) {
      const missingVars = error.issues.map(issue => 
        `${issue.path.join('.')}: ${issue.message}`
      ).join('\n')
      
      throw new Error(
        `Environment validation failed:\n${missingVars}\n\n` +
        'Please check your .env file and ensure all required environment variables are set.'
      )
    }
    throw error
  }
}

/**
 * Gets a validated environment variable
 * Throws an error if the environment hasn't been validated
 */
export function getEnv(): Env {
  if (!validatedEnv) {
    throw new Error('Environment variables have not been validated. Call validateEnv() first.')
  }
  return validatedEnv
}

/**
 * Checks if we're in production environment
 */
export function isProduction(): boolean {
  return getEnv().NODE_ENV === 'production'
}

/**
 * Checks if we're in development environment
 */
export function isDevelopment(): boolean {
  return getEnv().NODE_ENV === 'development'
}