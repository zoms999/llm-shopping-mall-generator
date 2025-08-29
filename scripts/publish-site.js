#!/usr/bin/env node

/**
 * Publish Site Script
 * Changes a site status from DRAFT to PUBLISHED
 */

const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function publishSite(slug) {
  try {
    console.log(`🔍 Looking for site with slug: ${slug}...`);
    
    const site = await prisma.site.findUnique({
      where: { slug }
    });

    if (!site) {
      console.error(`❌ Site with slug "${slug}" not found`);
      return;
    }

    if (site.status === 'PUBLISHED') {
      console.log(`✅ Site "${site.name}" is already published`);
      console.log(`🌐 URL: http://localhost:3000/site/${slug}`);
      return;
    }

    console.log(`📝 Publishing site: ${site.name}...`);
    
    const updatedSite = await prisma.site.update({
      where: { slug },
      data: { status: 'PUBLISHED' }
    });

    console.log(`✅ Site "${updatedSite.name}" has been published!`);
    console.log(`🌐 URL: http://localhost:3000/site/${slug}`);

  } catch (error) {
    console.error('❌ Error publishing site:', error.message);
  } finally {
    await prisma.$disconnect();
  }
}

const slug = process.argv[2];

if (!slug) {
  console.error('❌ Please provide a site slug');
  console.error('Usage: node scripts/publish-site.js <slug>');
  console.error('Example: node scripts/publish-site.js shoplink');
  process.exit(1);
}

publishSite(slug);