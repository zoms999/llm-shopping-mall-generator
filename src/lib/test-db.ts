import { prisma } from './prisma'

// Test script to verify database schema and connections
export async function testDatabaseSchema() {
  try {
    console.log('🔍 Testing database schema...')
    
    // Test User model
    const userCount = await prisma.user.count()
    console.log(`✅ User model working - ${userCount} users found`)
    
    // Test Site model
    const siteCount = await prisma.site.count()
    console.log(`✅ Site model working - ${siteCount} sites found`)
    
    // Test Page model
    const pageCount = await prisma.page.count()
    console.log(`✅ Page model working - ${pageCount} pages found`)
    
    // Test Section model
    const sectionCount = await prisma.section.count()
    console.log(`✅ Section model working - ${sectionCount} sections found`)
    
    // Test Product model
    const productCount = await prisma.product.count()
    console.log(`✅ Product model working - ${productCount} products found`)
    
    // Test GenerationJob model
    const jobCount = await prisma.generationJob.count()
    console.log(`✅ GenerationJob model working - ${jobCount} jobs found`)
    
    console.log('🎉 All database models are working correctly!')
    return true
  } catch (error) {
    console.error('❌ Database schema test failed:', error)
    return false
  }
}

// Run the test if this file is executed directly
if (require.main === module) {
  testDatabaseSchema()
    .then(() => process.exit(0))
    .catch(() => process.exit(1))
}