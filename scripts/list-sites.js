#!/usr/bin/env node

/**
 * List Sites Script
 * Lists all sites in the database with their status
 */

const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function listSites() {
  try {
    console.log('🔍 Fetching sites from database...\n');
    
    const sites = await prisma.site.findMany({
      include: {
        owner: {
          select: {
            email: true
          }
        },
        _count: {
          select: {
            pages: true,
            products: true
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    });

    if (sites.length === 0) {
      console.log('❌ No sites found in database');
      console.log('\nTo create demo data, run:');
      console.log('npm run db:seed');
      return;
    }

    console.log(`📊 Found ${sites.length} site(s):\n`);
    
    sites.forEach((site, index) => {
      console.log(`${index + 1}. ${site.name}`);
      console.log(`   📧 Owner: ${site.owner.email}`);
      console.log(`   🔗 Slug: ${site.slug}`);
      console.log(`   📄 Status: ${site.status}`);
      console.log(`   📝 Brief: ${site.brief}`);
      console.log(`   📊 Pages: ${site._count.pages}, Products: ${site._count.products}`);
      console.log(`   🌐 URL: http://localhost:3000/site/${site.slug}`);
      console.log(`   📅 Created: ${site.createdAt.toLocaleDateString()}\n`);
    });

    // Show published sites specifically
    const publishedSites = sites.filter(site => site.status === 'PUBLISHED');
    console.log(`✅ Published sites: ${publishedSites.length}`);
    
    if (publishedSites.length > 0) {
      console.log('\n🌐 Accessible URLs:');
      publishedSites.forEach(site => {
        console.log(`   • http://localhost:3000/site/${site.slug}`);
      });
    }

  } catch (error) {
    console.error('❌ Error fetching sites:', error.message);
    
    if (error.code === 'P1001') {
      console.log('\n💡 Database connection failed. Make sure:');
      console.log('1. PostgreSQL is running');
      console.log('2. DATABASE_URL is correct in your .env file');
      console.log('3. Database exists and migrations are applied');
    }
  } finally {
    await prisma.$disconnect();
  }
}

listSites();