const { PrismaClient } = require('@prisma/client')

const prisma = new PrismaClient()

async function testDashboard() {
  try {
    // Find a user to test with
    const user = await prisma.user.findFirst()
    
    if (!user) {
      console.log('No users found. Please register a user first.')
      return
    }

    console.log('Found user:', user.email)

    // Create a test site for the user
    const testSite = await prisma.site.create({
      data: {
        ownerId: user.id,
        name: 'Test Shopping Mall',
        slug: 'test-shopping-mall-' + Date.now(),
        brief: 'This is a test shopping mall created to verify the dashboard functionality.',
        theme: {
          colors: ['#3B82F6', '#1E40AF'],
          tone: 'professional',
          mood: ['modern', 'clean']
        },
        status: 'DRAFT'
      }
    })

    console.log('Created test site:', testSite.name)

    // Create a test page for the site
    const testPage = await prisma.page.create({
      data: {
        siteId: testSite.id,
        path: '/',
        title: 'Home Page',
        order: 0
      }
    })

    console.log('Created test page:', testPage.title)

    // Create some test products
    const products = await prisma.product.createMany({
      data: [
        {
          siteId: testSite.id,
          title: 'Test Product 1',
          price: 29.99,
          category: 'Electronics',
          tags: ['gadget', 'tech']
        },
        {
          siteId: testSite.id,
          title: 'Test Product 2',
          price: 49.99,
          category: 'Fashion',
          tags: ['clothing', 'style']
        }
      ]
    })

    console.log('Created test products:', products.count)

    // Test the API endpoint
    console.log('\nTesting dashboard functionality...')
    console.log('1. Login to the application')
    console.log('2. Navigate to /dashboard')
    console.log('3. You should see the test site in the site list')
    console.log('4. The site card should show:')
    console.log('   - Site name: Test Shopping Mall')
    console.log('   - Status: 초안 (Draft)')
    console.log('   - Product count: 2')
    console.log('   - Page count: 1')
    console.log('   - Preview and management buttons')

  } catch (error) {
    console.error('Error testing dashboard:', error)
  } finally {
    await prisma.$disconnect()
  }
}

testDashboard()