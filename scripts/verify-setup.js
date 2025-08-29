#!/usr/bin/env node

/**
 * Setup Verification Script
 * Verifies that the application is properly configured and ready to run
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// Load environment variables
require('dotenv').config();

console.log('🔍 Verifying application setup...\n');

let hasErrors = false;
let hasWarnings = false;

function logError(message) {
  console.error(`❌ ${message}`);
  hasErrors = true;
}

function logWarning(message) {
  console.warn(`⚠️  ${message}`);
  hasWarnings = true;
}

function logSuccess(message) {
  console.log(`✅ ${message}`);
}

// 1. Check required files
console.log('📁 Checking required files...');

const requiredFiles = [
  '.env',
  'package.json',
  'next.config.js',
  'prisma/schema.prisma',
  'src/lib/env-validation.ts',
  'src/lib/startup-validation.ts'
];

requiredFiles.forEach(file => {
  if (fs.existsSync(file)) {
    logSuccess(`Found ${file}`);
  } else {
    logError(`Missing required file: ${file}`);
  }
});

// 2. Check environment variables
console.log('\n🔧 Checking environment variables...');

const requiredEnvVars = [
  'DATABASE_URL',
  'NEXTAUTH_URL',
  'NEXTAUTH_SECRET',
  'GOOGLE_API_KEY'
];

requiredEnvVars.forEach(envVar => {
  const value = process.env[envVar];
  if (value) {
    logSuccess(`${envVar} is set`);
    
    // Additional validation
    if (envVar === 'DATABASE_URL' && !value.startsWith('postgresql://')) {
      logWarning('DATABASE_URL should be a PostgreSQL connection string');
    }
    
    if (envVar === 'NEXTAUTH_SECRET' && value.length < 32) {
      logError('NEXTAUTH_SECRET must be at least 32 characters long');
    }
    
    if (envVar === 'NEXTAUTH_SECRET' && value === 'your-secret-key-here-change-in-production') {
      logWarning('NEXTAUTH_SECRET should be changed from default value');
    }
    
    if (envVar === 'GOOGLE_API_KEY' && !value.startsWith('AIza')) {
      logWarning('GOOGLE_API_KEY format may be invalid (should start with "AIza")');
    }
  } else {
    logError(`Missing environment variable: ${envVar}`);
  }
});

// 3. Check Node.js and npm versions
console.log('\n🟢 Checking Node.js environment...');

try {
  const nodeVersion = process.version;
  const majorVersion = parseInt(nodeVersion.slice(1).split('.')[0]);
  
  if (majorVersion >= 18) {
    logSuccess(`Node.js version: ${nodeVersion}`);
  } else {
    logError(`Node.js version ${nodeVersion} is too old. Requires Node.js 18+`);
  }
} catch (error) {
  logError('Could not determine Node.js version');
}

try {
  const npmVersion = execSync('npm --version', { encoding: 'utf8' }).trim();
  logSuccess(`npm version: ${npmVersion}`);
} catch (error) {
  logError('npm is not available');
}

// 4. Check dependencies
console.log('\n📦 Checking dependencies...');

try {
  const packageJson = JSON.parse(fs.readFileSync('package.json', 'utf8'));
  
  const criticalDeps = [
    'next',
    'react',
    'prisma',
    '@prisma/client',
    'next-auth',
    '@google/generative-ai',
    'zod',
    'bcryptjs'
  ];
  
  criticalDeps.forEach(dep => {
    if (packageJson.dependencies[dep] || packageJson.devDependencies[dep]) {
      logSuccess(`${dep} is listed in dependencies`);
    } else {
      logError(`Missing critical dependency: ${dep}`);
    }
  });
  
} catch (error) {
  logError('Could not read package.json');
}

// 5. Check if node_modules exists
if (fs.existsSync('node_modules')) {
  logSuccess('node_modules directory exists');
} else {
  logError('node_modules directory not found. Run: npm install');
}

// 6. Check Prisma setup
console.log('\n🗄️  Checking database setup...');

try {
  // Check if Prisma client is generated
  if (fs.existsSync('node_modules/.prisma/client')) {
    logSuccess('Prisma client is generated');
  } else {
    logWarning('Prisma client not generated. Run: npm run db:generate');
  }
  
  // Check migrations directory
  if (fs.existsSync('prisma/migrations')) {
    logSuccess('Prisma migrations directory exists');
  } else {
    logWarning('No migrations found. Run: npm run db:migrate');
  }
  
} catch (error) {
  logError('Could not verify Prisma setup');
}

// 7. Test database connection (if possible)
console.log('\n🔌 Testing database connection...');

if (process.env.DATABASE_URL) {
  try {
    // Try to connect using Prisma
    execSync('npx prisma db execute --stdin <<< "SELECT 1;"', { 
      stdio: 'pipe',
      timeout: 5000 
    });
    logSuccess('Database connection successful');
  } catch (error) {
    logWarning('Could not connect to database. Ensure PostgreSQL is running and DATABASE_URL is correct');
  }
} else {
  logError('Cannot test database connection - DATABASE_URL not set');
}

// 8. Check build capability
console.log('\n🏗️  Testing build capability...');

try {
  execSync('npm run type-check', { stdio: 'pipe' });
  logSuccess('TypeScript compilation successful');
} catch (error) {
  logError('TypeScript compilation failed. Check for type errors');
}

// 9. Security checks
console.log('\n🔒 Security checks...');

if (process.env.NODE_ENV === 'production') {
  if (process.env.NEXTAUTH_SECRET === 'your-secret-key-here-change-in-production') {
    logError('NEXTAUTH_SECRET must be changed in production');
  }
  
  if (process.env.NEXTAUTH_URL && process.env.NEXTAUTH_URL.startsWith('http://')) {
    logWarning('NEXTAUTH_URL should use HTTPS in production');
  }
  
  logSuccess('Production security checks completed');
} else {
  logSuccess('Development environment - security checks skipped');
}

// Summary
console.log('\n📊 Setup Verification Summary');
console.log('================================');

if (hasErrors) {
  console.error(`❌ Found ${hasErrors ? 'errors' : 'no errors'} that must be fixed`);
}

if (hasWarnings) {
  console.warn(`⚠️  Found warnings that should be addressed`);
}

if (!hasErrors && !hasWarnings) {
  console.log('🎉 All checks passed! Your application is ready to run.');
  console.log('\nNext steps:');
  console.log('1. Start development server: npm run dev');
  console.log('2. Open http://localhost:3000 in your browser');
  console.log('3. Create an account and test site generation');
} else if (!hasErrors) {
  console.log('✅ No critical errors found. Application should run with warnings.');
} else {
  console.log('🛑 Critical errors found. Please fix them before running the application.');
  process.exit(1);
}