#!/usr/bin/env node

/**
 * Create Demo Site Script
 * Creates a demo site with specified slug
 */

const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function createDemoSite(slug, name) {
  try {
    console.log(`🔍 Checking if site with slug "${slug}" already exists...`);
    
    const existingSite = await prisma.site.findUnique({
      where: { slug }
    });

    if (existingSite) {
      console.log(`⚠️  Site with slug "${slug}" already exists: ${existingSite.name}`);
      console.log(`🌐 URL: http://localhost:3000/site/${slug}`);
      return;
    }

    // Get the first user (or create one if none exists)
    let user = await prisma.user.findFirst();
    
    if (!user) {
      console.log('👤 No users found, creating demo user...');
      const bcrypt = require('bcryptjs');
      const hashedPassword = await bcrypt.hash('password123', 12);
      
      user = await prisma.user.create({
        data: {
          email: 'demo@example.com',
          passwordHash: hashedPassword,
        },
      });
      console.log('✅ Demo user created: demo@example.com');
    }

    console.log(`🏗️  Creating site: ${name}...`);
    
    const site = await prisma.site.create({
      data: {
        ownerId: user.id,
        name: name,
        slug: slug,
        brief: `Demo site created for ${name}`,
        theme: {
          colors: ['#1f2937', '#3b82f6', '#ffffff'],
          tone: 'professional',
          mood: ['modern', 'clean', 'trustworthy']
        },
        status: 'PUBLISHED',
      },
    });

    console.log(`📄 Creating home page...`);
    
    const page = await prisma.page.create({
      data: {
        siteId: site.id,
        path: '/',
        title: `${name} - Home`,
        order: 0,
      },
    });

    console.log(`🎨 Creating sections...`);
    
    // Create sections
    const sections = [
      {
        type: 'HERO',
        order: 1,
        data: {
          headline: `Welcome to ${name}`,
          subtext: 'Discover amazing products and services',
          ctaText: 'Shop Now',
          ctaLink: '#products'
        }
      },
      {
        type: 'PRODUCT_GRID',
        order: 2,
        data: {
          title: 'Featured Products',
          subtitle: 'Check out our best-selling items',
          productIds: [], // Will be populated after products are created
          columns: 3
        }
      },
      {
        type: 'BANNER',
        order: 3,
        data: {
          title: 'Special Offer',
          subtitle: 'Get 20% off on all items this week!',
          ctaText: 'Shop Sale',
          backgroundColor: '#3b82f6'
        }
      },
      {
        type: 'FOOTER',
        order: 4,
        data: {
          companyName: name,
          links: [
            { text: 'About Us', url: '/about' },
            { text: 'Contact', url: '/contact' },
            { text: 'Privacy Policy', url: '/privacy' }
          ]
        }
      }
    ];

    for (const section of sections) {
      await prisma.section.create({
        data: {
          pageId: page.id,
          type: section.type,
          order: section.order,
          data: section.data,
        },
      });
    }

    console.log(`🛍️  Creating demo products...`);
    
    // Create demo products
    const products = [
      {
        title: 'Premium Headphones',
        price: 199.99,
        category: 'Electronics',
        tags: ['audio', 'wireless', 'premium']
      },
      {
        title: 'Smart Watch',
        price: 299.99,
        category: 'Wearables',
        tags: ['smartwatch', 'fitness', 'tech']
      },
      {
        title: 'Laptop Bag',
        price: 79.99,
        category: 'Accessories',
        tags: ['laptop', 'bag', 'professional']
      },
      {
        title: 'Wireless Mouse',
        price: 49.99,
        category: 'Electronics',
        tags: ['mouse', 'wireless', 'ergonomic']
      }
    ];

    const createdProducts = [];
    for (const product of products) {
      const createdProduct = await prisma.product.create({
        data: {
          siteId: site.id,
          title: product.title,
          price: product.price,
          category: product.category,
          tags: product.tags,
        },
      });
      createdProducts.push(createdProduct);
    }

    // Update ProductGrid section with actual product IDs
    const productGridSection = await prisma.section.findFirst({
      where: {
        pageId: page.id,
        type: 'PRODUCT_GRID'
      }
    });

    if (productGridSection) {
      await prisma.section.update({
        where: { id: productGridSection.id },
        data: {
          data: {
            ...productGridSection.data,
            productIds: createdProducts.map(p => p.id)
          }
        }
      });
    }

    console.log(`✅ Demo site "${name}" created successfully!`);
    console.log(`🌐 URL: http://localhost:3000/site/${slug}`);
    console.log(`📊 Created: 1 page, ${sections.length} sections, ${products.length} products`);

  } catch (error) {
    console.error('❌ Error creating demo site:', error.message);
  } finally {
    await prisma.$disconnect();
  }
}

const slug = process.argv[2];
const name = process.argv[3] || slug;

if (!slug) {
  console.error('❌ Please provide a site slug');
  console.error('Usage: node scripts/create-demo-site.js <slug> [name]');
  console.error('Example: node scripts/create-demo-site.js shoplink404 "ShopLink 404"');
  process.exit(1);
}

createDemoSite(slug, name);