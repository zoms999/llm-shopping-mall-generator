import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seed...');

  // Create demo user
  const hashedPassword = await bcrypt.hash('password123', 12);
  
  const demoUser = await prisma.user.upsert({
    where: { email: 'demo@example.com' },
    update: {},
    create: {
      email: 'demo@example.com',
      passwordHash: hashedPassword,
    },
  });

  console.log('✅ Created demo user:', demoUser.email);

  // Create demo site
  const demoSite = await prisma.site.upsert({
    where: { slug: 'demo-electronics-store' },
    update: {},
    create: {
      ownerId: demoUser.id,
      name: 'Demo Electronics Store',
      slug: 'demo-electronics-store',
      brief: 'A demo electronics store showcasing the LLM shopping mall generator',
      theme: {
        colors: ['#1f2937', '#3b82f6', '#ffffff'],
        tone: 'professional',
        mood: ['modern', 'tech-savvy', 'trustworthy']
      },
      status: 'PUBLISHED',
    },
  });

  console.log('✅ Created demo site:', demoSite.name);

  // Create demo page
  const demoPage = await prisma.page.upsert({
    where: { 
      siteId_path: {
        siteId: demoSite.id,
        path: '/'
      }
    },
    update: {},
    create: {
      siteId: demoSite.id,
      path: '/',
      title: 'Demo Electronics Store - Home',
      order: 0,
    },
  });

  console.log('✅ Created demo page:', demoPage.title);

  // Create demo sections
  const sections = [
    {
      type: 'HERO' as const,
      order: 1,
      data: {
        headline: 'Welcome to Demo Electronics Store',
        subtext: 'Discover the latest in technology and electronics',
        ctaText: 'Shop Now',
        ctaLink: '#products'
      }
    },
    {
      type: 'PRODUCT_GRID' as const,
      order: 2,
      data: {
        title: 'Featured Products',
        subtitle: 'Check out our best-selling electronics'
      }
    },
    {
      type: 'BANNER' as const,
      order: 3,
      data: {
        title: 'Special Offer',
        subtitle: 'Get 20% off on all electronics this week!',
        ctaText: 'Shop Sale',
        backgroundColor: '#3b82f6'
      }
    },
    {
      type: 'FOOTER' as const,
      order: 4,
      data: {
        companyName: 'Demo Electronics Store',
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
        pageId: demoPage.id,
        type: section.type,
        order: section.order,
        data: section.data,
      },
    });
  }

  console.log('✅ Created demo sections');

  // Create demo products
  const products = [
    {
      title: 'Wireless Headphones',
      price: 99.99,
      category: 'Audio',
      tags: ['wireless', 'bluetooth', 'headphones']
    },
    {
      title: 'Smart Watch',
      price: 299.99,
      category: 'Wearables',
      tags: ['smartwatch', 'fitness', 'bluetooth']
    },
    {
      title: 'Laptop Stand',
      price: 49.99,
      category: 'Accessories',
      tags: ['laptop', 'stand', 'ergonomic']
    },
    {
      title: 'USB-C Hub',
      price: 79.99,
      category: 'Accessories',
      tags: ['usb-c', 'hub', 'connectivity']
    }
  ];

  for (const product of products) {
    await prisma.product.create({
      data: {
        siteId: demoSite.id,
        title: product.title,
        price: product.price,
        category: product.category,
        tags: product.tags,
      },
    });
  }

  console.log('✅ Created demo products');

  // Create demo generation job
  await prisma.generationJob.create({
    data: {
      siteId: demoSite.id,
      status: 'SUCCESS',
      prompt: 'Create a demo electronics store with modern design',
      output: {
        message: 'Demo site created successfully',
        timestamp: new Date().toISOString()
      }
    },
  });

  console.log('✅ Created demo generation job');
  console.log('🎉 Database seed completed successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Error during seed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });