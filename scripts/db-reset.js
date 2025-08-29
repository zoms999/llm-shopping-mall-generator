#!/usr/bin/env node

/**
 * Database Reset Script
 * Resets the database and optionally seeds it with demo data
 */

const { execSync } = require('child_process');

// Load environment variables
require('dotenv').config();

const shouldSeed = process.argv.includes('--seed');

console.log('🔄 Resetting database...');

try {
  // Reset database
  console.log('📊 Running Prisma migrate reset...');
  execSync('npx prisma migrate reset --force', { stdio: 'inherit' });
  
  // Generate Prisma client
  console.log('🔄 Generating Prisma client...');
  execSync('npx prisma generate', { stdio: 'inherit' });
  
  if (shouldSeed) {
    console.log('🌱 Seeding database with demo data...');
    execSync('npx tsx prisma/seed.ts', { stdio: 'inherit' });
  }
  
  console.log('✅ Database reset completed successfully!');
  
  if (shouldSeed) {
    console.log('🎉 Demo data has been seeded!');
    console.log('📧 Demo user: demo@example.com (password: password123)');
    console.log('🌐 Demo site: /site/demo-electronics-store');
  }
  
} catch (error) {
  console.error('❌ Database reset failed:', error.message);
  process.exit(1);
}