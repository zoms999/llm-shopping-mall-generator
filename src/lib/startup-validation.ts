import { validateEnv } from './env-validation'

/**
 * Validates environment and system requirements on application startup
 * This should be called early in the application lifecycle
 */
export function validateStartup(): void {
  try {
    console.log('🔍 Validating environment variables...')
    
    // Validate environment variables
    const env = validateEnv()
    
    console.log('✅ Environment validation passed')
    console.log(`📊 Running in ${env.NODE_ENV} mode`)
    
    // Additional startup validations can be added here
    validateDatabaseConnection()
    validateExternalServices()
    
    console.log('🚀 Startup validation completed successfully')
    
  } catch (error) {
    console.error('❌ Startup validation failed:', error)
    
    if (error instanceof Error) {
      console.error('\n' + error.message)
    }
    
    console.error('\n🛑 Application cannot start due to validation errors')
    if (typeof process !== 'undefined' && process.exit) {
      process.exit(1)
    } else {
      throw new Error('Application startup validation failed')
    }
  }
}

/**
 * Validate database connection requirements
 */
function validateDatabaseConnection(): void {
  const env = validateEnv()
  
  if (!env.DATABASE_URL.startsWith('postgresql://')) {
    throw new Error('DATABASE_URL must be a PostgreSQL connection string')
  }
  
  console.log('✅ Database connection configuration validated')
}

/**
 * Validate external service configurations
 */
function validateExternalServices(): void {
  const env = validateEnv()
  
  // Validate Google API key format (basic check)
  if (!env.GOOGLE_API_KEY.startsWith('AIza')) {
    console.warn('⚠️  GOOGLE_API_KEY format may be invalid (should start with "AIza")')
  }
  
  // Validate NextAuth configuration
  if (env.NODE_ENV === 'production' && env.NEXTAUTH_SECRET.length < 32) {
    throw new Error('NEXTAUTH_SECRET must be at least 32 characters in production')
  }
  
  if (env.NODE_ENV === 'production' && env.NEXTAUTH_SECRET === 'your-secret-key-here-change-in-production') {
    throw new Error('NEXTAUTH_SECRET must be changed from default value in production')
  }
  
  console.log('✅ External services configuration validated')
}

/**
 * Runtime environment check - can be called during request processing
 */
export function checkRuntimeEnvironment(): boolean {
  try {
    validateEnv()
    return true
  } catch (error) {
    console.error('Runtime environment check failed:', error)
    return false
  }
}