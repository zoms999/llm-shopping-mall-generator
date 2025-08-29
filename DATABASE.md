# Database Management Guide

## Overview

This project uses PostgreSQL with Prisma ORM for database management. This guide covers database setup, migrations, backups, and maintenance.

## Database Schema

The application uses the following main entities:
- **Users**: User accounts with authentication
- **Sites**: Generated shopping mall sites
- **Pages**: Site pages (currently only homepage)
- **Sections**: Page sections (Hero, ProductGrid, etc.)
- **Products**: Site products
- **GenerationJobs**: AI generation job tracking

## Development Setup

### 1. Database Installation

#### Option A: Local PostgreSQL
```bash
# Install PostgreSQL (varies by OS)
# Ubuntu/Debian
sudo apt-get install postgresql postgresql-contrib

# macOS with Homebrew
brew install postgresql

# Windows
# Download from https://www.postgresql.org/download/windows/
```

#### Option B: Docker
```bash
# Run PostgreSQL in Docker
docker run --name llm-mall-db \
  -e POSTGRES_PASSWORD=password \
  -e POSTGRES_DB=llm_shopping_mall \
  -p 5432:5432 \
  -d postgres:15
```

### 2. Environment Configuration

Copy the environment template:
```bash
cp .env.example .env.local
```

Update the `DATABASE_URL` in `.env.local`:
```env
DATABASE_URL="postgresql://username:password@localhost:5432/llm_shopping_mall"
```

### 3. Database Initialization

```bash
# Generate Prisma client
npm run db:generate

# Run migrations
npm run db:migrate

# (Optional) Seed with demo data
npm run db:seed
```

## Migration Management

### Creating Migrations

When you modify the Prisma schema:

```bash
# Create and apply migration
npm run db:migrate

# Push schema changes without migration (development only)
npm run db:push
```

### Migration Commands

```bash
# Development migration (creates migration file)
npm run db:migrate

# Production migration (applies existing migrations)
npm run db:migrate:prod

# Reset database (development only)
npm run db:reset

# Reset and seed with demo data
npm run db:reset:seed
```

### Migration Best Practices

1. **Always create migrations for schema changes**
2. **Test migrations on a copy of production data**
3. **Review migration SQL before applying**
4. **Backup database before major migrations**
5. **Use descriptive migration names**

## Backup and Restore

### Creating Backups

```bash
# Create backup with timestamp
npm run db:backup
```

Backups are saved to `./backups/` directory with format:
`backup-{database}-{timestamp}.sql`

### Restoring from Backup

```bash
# Restore from specific backup file
npm run db:restore path/to/backup-file.sql
```

### Automated Backup Strategy

For production, set up automated backups:

```bash
# Add to crontab for daily backups at 2 AM
0 2 * * * cd /path/to/project && npm run db:backup
```

## Database Seeding

### Demo Data

The seed script creates:
- Demo user: `demo@example.com` (password: `password123`)
- Demo site: `/site/demo-electronics-store`
- Sample products and sections

```bash
# Run seed script
npm run db:seed
```

### Custom Seed Data

Modify `prisma/seed.ts` to add your own seed data:

```typescript
// Add custom users, sites, or products
const customUser = await prisma.user.create({
  data: {
    email: 'custom@example.com',
    passwordHash: await bcrypt.hash('password', 12),
  },
});
```

## Production Database Management

### Environment Setup

1. **Secure Database URL**: Use connection pooling and SSL
2. **Environment Variables**: Set all required variables
3. **Connection Limits**: Configure appropriate connection pool size

### Migration Deployment

```bash
# Deploy migrations to production
npm run db:migrate:prod
```

### Monitoring

Monitor these metrics:
- Connection pool usage
- Query performance
- Database size
- Backup success/failure

### Performance Optimization

1. **Indexes**: Ensure proper indexing on frequently queried fields
2. **Connection Pooling**: Use connection pooling in production
3. **Query Optimization**: Monitor slow queries
4. **Regular Maintenance**: Run VACUUM and ANALYZE periodically

## Troubleshooting

### Common Issues

#### Connection Errors
```bash
# Check if PostgreSQL is running
sudo systemctl status postgresql

# Check connection
psql -h localhost -U username -d database_name
```

#### Migration Errors
```bash
# Check migration status
npx prisma migrate status

# Reset migrations (development only)
npx prisma migrate reset
```

#### Schema Drift
```bash
# Check for schema drift
npx prisma db pull
npx prisma migrate diff
```

### Recovery Procedures

#### Corrupted Database
1. Stop the application
2. Restore from latest backup
3. Apply any missing migrations
4. Restart application

#### Failed Migration
1. Check migration logs
2. Fix schema issues
3. Create corrective migration
4. Test thoroughly before production

## Security Considerations

### Database Security
- Use strong passwords
- Enable SSL connections
- Restrict network access
- Regular security updates

### Application Security
- Use parameterized queries (Prisma handles this)
- Validate all inputs
- Implement proper authentication
- Regular dependency updates

### Backup Security
- Encrypt backup files
- Secure backup storage
- Regular backup testing
- Access control for backups

## Useful Commands

```bash
# Database introspection
npx prisma db pull

# Generate Prisma client
npx prisma generate

# Open Prisma Studio
npm run db:studio

# Check migration status
npx prisma migrate status

# Format Prisma schema
npx prisma format

# Validate schema
npx prisma validate
```

## Schema Evolution

When evolving the database schema:

1. **Plan Changes**: Document required changes
2. **Create Migration**: Use `npm run db:migrate`
3. **Test Migration**: Test on development data
4. **Update Code**: Update application code for schema changes
5. **Deploy**: Apply migration to production
6. **Verify**: Confirm application works correctly

## Data Management

### Data Export
```bash
# Export specific table
pg_dump -h localhost -U username -d database_name -t table_name --data-only > export.sql
```

### Data Import
```bash
# Import data
psql -h localhost -U username -d database_name < import.sql
```

### Data Cleanup
```bash
# Clean up old generation jobs (example)
DELETE FROM generation_jobs WHERE created_at < NOW() - INTERVAL '30 days';
```