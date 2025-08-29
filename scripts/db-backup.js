#!/usr/bin/env node

/**
 * Database Backup Script
 * Creates a backup of the PostgreSQL database
 */

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

// Load environment variables
require('dotenv').config();

const DATABASE_URL = process.env.DATABASE_URL;

if (!DATABASE_URL) {
  console.error('❌ DATABASE_URL environment variable is required');
  process.exit(1);
}

// Parse database URL
const url = new URL(DATABASE_URL);
const dbName = url.pathname.slice(1);
const host = url.hostname;
const port = url.port || 5432;
const username = url.username;
const password = url.password;

// Create backups directory
const backupsDir = path.join(__dirname, '..', 'backups');
if (!fs.existsSync(backupsDir)) {
  fs.mkdirSync(backupsDir, { recursive: true });
}

// Generate backup filename with timestamp
const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
const backupFile = path.join(backupsDir, `backup-${dbName}-${timestamp}.sql`);

console.log('🔄 Creating database backup...');
console.log(`📁 Backup file: ${backupFile}`);

try {
  // Set password environment variable for pg_dump
  const env = { ...process.env, PGPASSWORD: password };
  
  // Create backup using pg_dump
  const command = `pg_dump -h ${host} -p ${port} -U ${username} -d ${dbName} --no-password --verbose --clean --if-exists --create`;
  
  execSync(`${command} > "${backupFile}"`, { 
    env,
    stdio: 'inherit'
  });
  
  console.log('✅ Database backup created successfully!');
  console.log(`📄 Backup saved to: ${backupFile}`);
  
  // Show backup file size
  const stats = fs.statSync(backupFile);
  const fileSizeInMB = (stats.size / (1024 * 1024)).toFixed(2);
  console.log(`📊 Backup size: ${fileSizeInMB} MB`);
  
} catch (error) {
  console.error('❌ Backup failed:', error.message);
  process.exit(1);
}