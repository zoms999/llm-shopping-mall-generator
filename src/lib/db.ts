import { prisma } from './prisma'

export { prisma }

// Database connection test utility
export async function testDatabaseConnection() {
  try {
    await prisma.$connect()
    console.log('✅ Database connection successful')
    return true
  } catch (error) {
    console.error('❌ Database connection failed:', error)
    return false
  } finally {
    await prisma.$disconnect()
  }
}

// Graceful shutdown utility
export async function disconnectDatabase() {
  await prisma.$disconnect()
}