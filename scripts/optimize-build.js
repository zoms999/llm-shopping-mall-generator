#!/usr/bin/env node

/**
 * Build Optimization Script
 * Optimizes the application for production deployment
 */

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

console.log('🚀 Starting production build optimization...\n');

// 1. Clean previous builds
console.log('🧹 Cleaning previous builds...');
try {
  if (fs.existsSync('.next')) {
    execSync('rm -rf .next', { stdio: 'inherit' });
  }
  console.log('✅ Previous builds cleaned');
} catch (error) {
  console.log('⚠️  Could not clean previous builds (this is okay)');
}

// 2. Generate Prisma client
console.log('\n🔄 Generating Prisma client...');
try {
  execSync('npx prisma generate', { stdio: 'inherit' });
  console.log('✅ Prisma client generated');
} catch (error) {
  console.error('❌ Failed to generate Prisma client:', error.message);
  process.exit(1);
}

// 3. Run type checking
console.log('\n🔍 Running type checking...');
try {
  execSync('npm run type-check', { stdio: 'inherit' });
  console.log('✅ Type checking passed');
} catch (error) {
  console.error('❌ Type checking failed:', error.message);
  process.exit(1);
}

// 4. Run linting
console.log('\n📝 Running ESLint...');
try {
  execSync('npm run lint', { stdio: 'inherit' });
  console.log('✅ Linting passed');
} catch (error) {
  console.error('❌ Linting failed:', error.message);
  process.exit(1);
}

// 5. Run tests
console.log('\n🧪 Running tests...');
try {
  execSync('npm run test', { stdio: 'inherit' });
  console.log('✅ Tests passed');
} catch (error) {
  console.error('❌ Tests failed:', error.message);
  process.exit(1);
}

// 6. Build the application
console.log('\n🏗️  Building application...');
try {
  execSync('npm run build', { stdio: 'inherit' });
  console.log('✅ Build completed successfully');
} catch (error) {
  console.error('❌ Build failed:', error.message);
  process.exit(1);
}

// 7. Analyze build output
console.log('\n📊 Analyzing build output...');
try {
  const buildDir = '.next';
  if (fs.existsSync(buildDir)) {
    const stats = fs.statSync(buildDir);
    console.log(`📁 Build directory size: ${(stats.size / 1024 / 1024).toFixed(2)} MB`);
    
    // Check for static files
    const staticDir = path.join(buildDir, 'static');
    if (fs.existsSync(staticDir)) {
      const staticStats = fs.statSync(staticDir);
      console.log(`📦 Static assets size: ${(staticStats.size / 1024 / 1024).toFixed(2)} MB`);
    }
    
    console.log('✅ Build analysis completed');
  }
} catch (error) {
  console.log('⚠️  Could not analyze build output');
}

// 8. Production readiness check
console.log('\n🔒 Production readiness check...');

const requiredEnvVars = [
  'DATABASE_URL',
  'NEXTAUTH_URL',
  'NEXTAUTH_SECRET',
  'GOOGLE_API_KEY'
];

let productionReady = true;

requiredEnvVars.forEach(envVar => {
  if (!process.env[envVar]) {
    console.error(`❌ Missing environment variable: ${envVar}`);
    productionReady = false;
  }
});

if (process.env.NODE_ENV === 'production') {
  if (process.env.NEXTAUTH_SECRET === 'your-secret-key-here-change-in-production') {
    console.error('❌ NEXTAUTH_SECRET must be changed in production');
    productionReady = false;
  }
  
  if (process.env.NEXTAUTH_URL && process.env.NEXTAUTH_URL.startsWith('http://')) {
    console.warn('⚠️  NEXTAUTH_URL should use HTTPS in production');
  }
}

if (productionReady) {
  console.log('✅ Production readiness check passed');
} else {
  console.error('❌ Production readiness check failed');
  process.exit(1);
}

console.log('\n🎉 Build optimization completed successfully!');
console.log('\nNext steps:');
console.log('1. Deploy the .next directory to your hosting platform');
console.log('2. Set up environment variables on your hosting platform');
console.log('3. Run database migrations: npm run db:migrate:prod');
console.log('4. Start the production server: npm start');