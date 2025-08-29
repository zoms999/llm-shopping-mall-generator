#!/usr/bin/env node

/**
 * Fix Site Data Script
 * Fixes existing sites with missing productIds in ProductGrid sections
 */

const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function fixSiteData(slug) {
  try {
    console.log(`🔍 Looking for site with slug: ${slug}...`);
    
    const site = await prisma.site.findUnique({
      where: { slug },
      include: {
        pages: {
          include: {
            sections: true
          }
        },
        products: true
      }
    });

    if (!site) {
      console.error(`❌ Site with slug "${slug}" not found`);
      return;
    }

    console.log(`🔧 Fixing site: ${site.name}...`);
    
    // Find ProductGrid sections that need fixing
    for (const page of site.pages) {
      for (const section of page.sections) {
        if (section.type === 'PRODUCT_GRID') {
          const sectionData = section.data;
          
          // Check if productIds is missing or empty
          if (!sectionData.productIds || sectionData.productIds.length === 0) {
            console.log(`📝 Fixing ProductGrid section in page: ${page.title}`);
            
            // Update with all product IDs from the site
            const updatedData = {
              ...sectionData,
              productIds: site.products.map(p => p.id),
              columns: sectionData.columns || 3
            };
            
            await prisma.section.update({
              where: { id: section.id },
              data: { data: updatedData }
            });
            
            console.log(`✅ Updated ProductGrid section with ${site.products.length} product IDs`);
          }
        }
      }
    }

    console.log(`✅ Site "${site.name}" has been fixed!`);
    console.log(`🌐 URL: http://localhost:3000/site/${slug}`);

  } catch (error) {
    console.error('❌ Error fixing site data:', error.message);
  } finally {
    await prisma.$disconnect();
  }
}

const slug = process.argv[2];

if (!slug) {
  console.error('❌ Please provide a site slug');
  console.error('Usage: node scripts/fix-site-data.js <slug>');
  console.error('Example: node scripts/fix-site-data.js ecolife404');
  process.exit(1);
}

fixSiteData(slug);