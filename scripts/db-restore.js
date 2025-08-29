#!/usr/bin/env node

/**
 * Database Restore Script
 * Restores a PostgreSQL database from a backup file
 */

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

// Load environment variables
require('dotenv').config();

const DATABASE_URL = process.env.DATABASE_URL;
const backupFile = process.argv[2];

if (!DATABASE_URL) {
  console.error('❌ DATABASE_URL environment variable is required');
  process.exit(1);
}

if (!backupFile) {
  console.error('❌ Backup file path is required');
  console.error('Usage: node scripts/db-restore.js <backup-file-path>');
  process.exit(1);
}

if (!fs.existsSync(backupFile)) {
  console.error(`❌ Backup file not found: ${backupFile}`);
  process.exit(1);
}

// Parse database URL
const url = new URL(DATABASE_URL);
const dbName = url.pathname.slice(1);
const host = url.hostname;
const port = url.port || 5432;
const username = url.username;
const password = url.password;

console.log('🔄 Restoring database from backup...');
console.log(`📁 Backup file: ${backupFile}`);
console.log(`🗄️  Target database: ${dbName}`);

// Confirm restoration
const readline = require('readline').createInterface({
  input: process.stdin,
  output: process.stdout
});

readline.question('⚠️  This will overwrite the existing database. Continue? (y/N): ', (answer) => {
  readline.close();
  
  if (answer.toLowerCase() !== 'y' && answer.toLowerCase() !== 'yes') {
    console.log('❌ Restoration cancelled');
    process.exit(0);
  }
  
  try {
    // Set password environment variable for psql
    const env = { ...process.env, PGPASSWORD: password };
    
    // Restore database using psql
    const command = `psql -h ${host} -p ${port} -U ${username} -d ${dbName} --no-password -v ON_ERROR_STOP=1`;
    
    execSync(`${command} < "${backupFile}"`, { 
      env,
      stdio: 'inherit'
    });
    
    console.log('✅ Database restored successfully!');
    console.log('🔄 Running Prisma generate to update client...');
    
    // Regenerate Prisma client
    execSync('npx prisma generate', { stdio: 'inherit' });
    
    console.log('🎉 Restoration completed successfully!');
    
  } catch (error) {
    console.error('❌ Restoration failed:', error.message);
    process.exit(1);
  }
});