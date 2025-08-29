const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function publishAllSites() {
  try {
    console.log('🔄 Publishing all DRAFT sites...');
    
    const result = await prisma.site.updateMany({
      where: { status: 'DRAFT' },
      data: { status: 'PUBLISHED' }
    });
    
    console.log(`✅ Updated ${result.count} sites to PUBLISHED status`);
    
    // List updated sites
    const sites = await prisma.site.findMany({
      where: { status: 'PUBLISHED' },
      select: {
        name: true,
        slug: true,
        status: true
      }
    });
    
    console.log('\n📋 Published sites:');
    sites.forEach((site, index) => {
      console.log(`${index + 1}. ${site.name} (${site.slug})`);
    });
    
  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    await prisma.$disconnect();
  }
}

publishAllSites();