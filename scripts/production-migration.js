#!/usr/bin/env node

/**
 * Production Database Migration Script
 * 
 * This script handles database migrations for production deployment
 * with proper error handling, rollback capabilities, and logging.
 */

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

// Configuration
const CONFIG = {
  backupDir: process.env.BACKUP_DIR || './backups',
  logFile: process.env.MIGRATION_LOG || './migration.log',
  dryRun: process.argv.includes('--dry-run'),
  force: process.argv.includes('--force'),
  rollback: process.argv.includes('--rollback'),
  verbose: process.argv.includes('--verbose')
};

// Logging utility
function log(message, level = 'INFO') {
  const timestamp = new Date().toISOString();
  const logMessage = `[${timestamp}] [${level}] ${message}`;
  
  console.log(logMessage);
  
  // Write to log file
  try {
    fs.appendFileSync(CONFIG.logFile, logMessage + '\n');
  } catch (error) {
    console.error('Failed to write to log file:', error.message);
  }
}

// Execute command with logging
function execCommand(command, description) {
  log(`Executing: ${description}`);
  
  if (CONFIG.verbose) {
    log(`Command: ${command}`);
  }
  
  if (CONFIG.dryRun) {
    log('DRY RUN: Command would be executed', 'WARN');
    return;
  }
  
  try {
    const output = execSync(command, { 
      encoding: 'utf8',
      stdio: CONFIG.verbose ? 'inherit' : 'pipe'
    });
    
    if (output && CONFIG.verbose) {
      log(`Output: ${output}`);
    }
    
    log(`Completed: ${description}`, 'SUCCESS');
    return output;
  } catch (error) {
    log(`Failed: ${description} - ${error.message}`, 'ERROR');
    throw error;
  }
}

// Create backup directory
function ensureBackupDir() {
  if (!fs.existsSync(CONFIG.backupDir)) {
    fs.mkdirSync(CONFIG.backupDir, { recursive: true });
    log(`Created backup directory: ${CONFIG.backupDir}`);
  }
}

// Create database backup
function createBackup() {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupFile = path.join(CONFIG.backupDir, `backup-${timestamp}.sql`);
  
  log('Creating database backup...');
  
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error('DATABASE_URL environment variable is not set');
  }
  
  // Extract database connection details
  const url = new URL(databaseUrl);
  const host = url.hostname;
  const port = url.port || 5432;
  const database = url.pathname.slice(1);
  const username = url.username;
  const password = url.password;
  
  // Set PGPASSWORD environment variable for pg_dump
  process.env.PGPASSWORD = password;
  
  const command = `pg_dump -h ${host} -p ${port} -U ${username} -d ${database} -f ${backupFile} --verbose`;
  
  try {
    execCommand(command, `Database backup to ${backupFile}`);
    log(`Backup created successfully: ${backupFile}`, 'SUCCESS');
    return backupFile;
  } finally {
    // Clean up password from environment
    delete process.env.PGPASSWORD;
  }
}

// Check database connection
function checkDatabaseConnection() {
  log('Checking database connection...');
  
  try {
    execCommand('npx prisma db execute --command "SELECT 1"', 'Database connection test');
    log('Database connection successful', 'SUCCESS');
  } catch (error) {
    log('Database connection failed', 'ERROR');
    throw error;
  }
}

// Generate Prisma client
function generatePrismaClient() {
  log('Generating Prisma client...');
  execCommand('npx prisma generate', 'Prisma client generation');
}

// Run database migrations
function runMigrations() {
  log('Running database migrations...');
  execCommand('npx prisma migrate deploy', 'Database migrations');
}

// Apply performance indexes
function applyPerformanceIndexes() {
  log('Applying performance indexes...');
  
  const indexFile = path.join(__dirname, '..', 'prisma', 'migrations', 'add_performance_indexes.sql');
  
  if (fs.existsSync(indexFile)) {
    const databaseUrl = process.env.DATABASE_URL;
    const url = new URL(databaseUrl);
    const host = url.hostname;
    const port = url.port || 5432;
    const database = url.pathname.slice(1);
    const username = url.username;
    const password = url.password;
    
    process.env.PGPASSWORD = password;
    
    try {
      const command = `psql -h ${host} -p ${port} -U ${username} -d ${database} -f ${indexFile}`;
      execCommand(command, 'Performance indexes application');
    } finally {
      delete process.env.PGPASSWORD;
    }
  } else {
    log('Performance indexes file not found, skipping...', 'WARN');
  }
}

// Seed database with initial data
function seedDatabase() {
  log('Seeding database with initial data...');
  
  const seedFile = path.join(__dirname, '..', 'prisma', 'seed.ts');
  
  if (fs.existsSync(seedFile)) {
    execCommand('npx tsx prisma/seed.ts', 'Database seeding');
  } else {
    log('Seed file not found, skipping...', 'WARN');
  }
}

// Verify migration success
function verifyMigration() {
  log('Verifying migration success...');
  
  try {
    // Check if all tables exist
    const tables = [
      'users', 'sites', 'pages', 'sections', 'products', 'orders',
      'order_items', 'payments', 'site_settings', 'site_admins',
      'addresses', 'admin_invitations', 'notifications', 'notification_logs'
    ];
    
    for (const table of tables) {
      execCommand(
        `npx prisma db execute --command "SELECT COUNT(*) FROM ${table}"`,
        `Verify table ${table} exists`
      );
    }
    
    log('Migration verification successful', 'SUCCESS');
  } catch (error) {
    log('Migration verification failed', 'ERROR');
    throw error;
  }
}

// Rollback to previous migration
function rollbackMigration() {
  log('Rolling back migration...');
  
  if (!CONFIG.force) {
    log('Rollback requires --force flag for safety', 'ERROR');
    process.exit(1);
  }
  
  // This is a simplified rollback - in production, you'd want more sophisticated rollback logic
  log('WARNING: Rollback functionality is limited. Consider manual intervention.', 'WARN');
  
  // You could implement specific rollback logic here
  // For now, just log the warning
}

// Main migration function
async function runProductionMigration() {
  log('Starting production database migration...', 'INFO');
  log(`Configuration: ${JSON.stringify(CONFIG, null, 2)}`);
  
  try {
    // Ensure backup directory exists
    ensureBackupDir();
    
    // Handle rollback if requested
    if (CONFIG.rollback) {
      rollbackMigration();
      return;
    }
    
    // Check database connection
    checkDatabaseConnection();
    
    // Create backup before migration
    const backupFile = createBackup();
    log(`Backup created: ${backupFile}`);
    
    // Generate Prisma client
    generatePrismaClient();
    
    // Run migrations
    runMigrations();
    
    // Apply performance indexes
    applyPerformanceIndexes();
    
    // Seed database (optional)
    if (process.argv.includes('--seed')) {
      seedDatabase();
    }
    
    // Verify migration
    verifyMigration();
    
    log('Production migration completed successfully!', 'SUCCESS');
    
  } catch (error) {
    log(`Migration failed: ${error.message}`, 'ERROR');
    
    if (CONFIG.verbose) {
      log(`Stack trace: ${error.stack}`, 'ERROR');
    }
    
    log('Consider rolling back using the backup created before migration', 'WARN');
    process.exit(1);
  }
}

// Help text
function showHelp() {
  console.log(`
Production Database Migration Script

Usage: node scripts/production-migration.js [options]

Options:
  --dry-run     Show what would be executed without actually running commands
  --force       Force execution of potentially dangerous operations
  --rollback    Rollback to previous migration (requires --force)
  --verbose     Show detailed output and command execution
  --seed        Run database seeding after migration
  --help        Show this help message

Environment Variables:
  DATABASE_URL     PostgreSQL connection string (required)
  BACKUP_DIR       Directory for database backups (default: ./backups)
  MIGRATION_LOG    Log file path (default: ./migration.log)

Examples:
  # Dry run to see what would be executed
  node scripts/production-migration.js --dry-run

  # Run migration with verbose output
  node scripts/production-migration.js --verbose

  # Run migration and seed database
  node scripts/production-migration.js --seed

  # Rollback migration (dangerous!)
  node scripts/production-migration.js --rollback --force
`);
}

// Main execution
if (require.main === module) {
  if (process.argv.includes('--help')) {
    showHelp();
    process.exit(0);
  }
  
  // Validate required environment variables
  if (!process.env.DATABASE_URL) {
    console.error('ERROR: DATABASE_URL environment variable is required');
    process.exit(1);
  }
  
  runProductionMigration();
}

module.exports = {
  runProductionMigration,
  createBackup,
  checkDatabaseConnection,
  runMigrations,
  applyPerformanceIndexes
};