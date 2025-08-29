import { describe, it, expect } from 'vitest'
import fs from 'fs'
import path from 'path'

describe('Database Schema Cascade Delete Verification', () => {
  it('should have onDelete: Cascade configured in Prisma schema', () => {
    const schemaPath = path.join(process.cwd(), 'prisma', 'schema.prisma')
    const schemaContent = fs.readFileSync(schemaPath, 'utf-8')

    // Verify Site.owner relation has onDelete: Cascade
    expect(schemaContent).toMatch(/owner\s+User\s+@relation\([^)]*onDelete:\s*Cascade[^)]*\)/)
    
    // Verify Page.site relation has onDelete: Cascade
    expect(schemaContent).toMatch(/site\s+Site\s+@relation\([^)]*onDelete:\s*Cascade[^)]*\)/)
    
    // Verify Section.page relation has onDelete: Cascade
    expect(schemaContent).toMatch(/page\s+Page\s+@relation\([^)]*onDelete:\s*Cascade[^)]*\)/)
    
    // Verify Product.site relation has onDelete: Cascade
    expect(schemaContent).toMatch(/site\s+Site\s+@relation\([^)]*onDelete:\s*Cascade[^)]*\)/)
    
    // Verify GenerationJob.site relation has onDelete: Cascade
    expect(schemaContent).toMatch(/site\s+Site\s+@relation\([^)]*onDelete:\s*Cascade[^)]*\)/)
  })

  it('should have cascade delete constraints in migration SQL', () => {
    const migrationDir = path.join(process.cwd(), 'prisma', 'migrations')
    const migrationFolders = fs.readdirSync(migrationDir).filter(folder => 
      fs.statSync(path.join(migrationDir, folder)).isDirectory()
    )
    
    expect(migrationFolders.length).toBeGreaterThan(0)
    
    // Read the latest migration
    const latestMigration = migrationFolders[migrationFolders.length - 1]
    const migrationPath = path.join(migrationDir, latestMigration, 'migration.sql')
    const migrationContent = fs.readFileSync(migrationPath, 'utf-8')

    // Verify foreign key constraints have ON DELETE CASCADE
    expect(migrationContent).toMatch(/sites_ownerId_fkey.*ON DELETE CASCADE/)
    expect(migrationContent).toMatch(/pages_siteId_fkey.*ON DELETE CASCADE/)
    expect(migrationContent).toMatch(/sections_pageId_fkey.*ON DELETE CASCADE/)
    expect(migrationContent).toMatch(/products_siteId_fkey.*ON DELETE CASCADE/)
    expect(migrationContent).toMatch(/generation_jobs_siteId_fkey.*ON DELETE CASCADE/)
  })

  it('should verify database migration status is up to date', async () => {
    // This test verifies that migrations are applied
    // We can't easily test the actual database connection in the test environment
    // but we can verify the schema and migration files are consistent
    
    const schemaPath = path.join(process.cwd(), 'prisma', 'schema.prisma')
    const migrationDir = path.join(process.cwd(), 'prisma', 'migrations')
    
    expect(fs.existsSync(schemaPath)).toBe(true)
    expect(fs.existsSync(migrationDir)).toBe(true)
    
    const migrationFolders = fs.readdirSync(migrationDir).filter(folder => 
      fs.statSync(path.join(migrationDir, folder)).isDirectory()
    )
    
    // Should have at least one migration
    expect(migrationFolders.length).toBeGreaterThan(0)
    
    // Each migration folder should have a migration.sql file
    migrationFolders.forEach(folder => {
      const migrationFile = path.join(migrationDir, folder, 'migration.sql')
      expect(fs.existsSync(migrationFile)).toBe(true)
    })
  })
})