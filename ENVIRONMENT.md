# Environment Configuration Guide

This guide covers all environment variable configuration for the LLM Shopping Mall Generator.

## Environment Files

### Development
- `.env.local` - Local development environment (not committed to git)
- `.env.local.example` - Template for local development

### Production
- `.env` - Production environment variables
- `.env.example` - Template with documentation

## Required Environment Variables

### Database Configuration

#### `DATABASE_URL`
PostgreSQL connection string for the application database.

**Format:** `postgresql://username:password@host:port/database_name`

**Examples:**
- Development: `postgresql://postgres:password@localhost:5432/llm_shopping_mall_dev`
- Production: `postgresql://user:pass@prod-host.com:5432/prod_db`

**Notes:**
- Must be a PostgreSQL database (MySQL/SQLite not supported)
- Database must exist before running migrations
- Use connection pooling in production

### Authentication Configuration

#### `NEXTAUTH_URL`
The base URL of your application for NextAuth.js.

**Examples:**
- Development: `http://localhost:3000`
- Production: `https://yourdomain.com`

**Notes:**
- Must match your actual domain
- Use HTTPS in production
- No trailing slash

#### `NEXTAUTH_SECRET`
Secret key for signing JWT tokens and encrypting session data.

**Requirements:**
- Minimum 32 characters
- Use cryptographically secure random string
- Must be different from default value in production

**Generation:**
```bash
# Using OpenSSL
openssl rand -base64 32

# Using Node.js
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"

# Online generator
# https://generate-secret.vercel.app/32
```

### AI Integration

#### `GOOGLE_API_KEY`
Google Gemini API key for AI-powered site generation.

**How to get:**
1. Visit [Google AI Studio](https://makersuite.google.com/app/apikey)
2. Sign in with Google account
3. Create new API key
4. Copy the key (starts with "AIza")

**Notes:**
- Keep this key secure and private
- Monitor usage and billing
- Set up usage quotas if needed

## Optional Environment Variables

### Application Configuration

#### `NODE_ENV`
Application environment mode.

**Values:** `development` | `production` | `test`
**Default:** `development`

#### `DEBUG`
Enable debug logging and verbose output.

**Values:** `true` | `false`
**Default:** `false`

#### `RATE_LIMIT_MAX_REQUESTS`
Maximum site generation requests per user per hour.

**Default:** `3`
**Range:** `1-100`

## Environment Setup by Platform

### Local Development

1. **Copy template:**
   ```bash
   cp .env.local.example .env.local
   ```

2. **Set up PostgreSQL:**
   ```bash
   # Using Docker
   docker run --name llm-mall-db \
     -e POSTGRES_PASSWORD=password \
     -e POSTGRES_DB=llm_shopping_mall_dev \
     -p 5432:5432 -d postgres:15
   ```

3. **Update `.env.local`:**
   ```env
   DATABASE_URL="postgresql://postgres:password@localhost:5432/llm_shopping_mall_dev"
   NEXTAUTH_URL="http://localhost:3000"
   NEXTAUTH_SECRET="development-secret-key-not-for-production"
   GOOGLE_API_KEY="your-api-key-here"
   ```

4. **Verify setup:**
   ```bash
   npm run verify:setup
   ```

### Vercel Deployment

1. **Connect repository** to Vercel
2. **Set environment variables** in Vercel dashboard:
   - `DATABASE_URL`
   - `NEXTAUTH_URL`
   - `NEXTAUTH_SECRET`
   - `GOOGLE_API_KEY`
   - `NODE_ENV=production`

3. **Deploy** automatically on push to main branch

### Docker Deployment

1. **Create `.env` file:**
   ```env
   DATABASE_URL=postgresql://user:pass@db:5432/prod_db
   NEXTAUTH_URL=https://yourdomain.com
   NEXTAUTH_SECRET=your-secure-secret-here
   GOOGLE_API_KEY=your-api-key-here
   NODE_ENV=production
   ```

2. **Use Docker Compose:**
   ```yaml
   version: '3.8'
   services:
     app:
       build: .
       ports:
         - "3000:3000"
       env_file:
         - .env
       depends_on:
         - db
     
     db:
       image: postgres:15
       environment:
         POSTGRES_DB: prod_db
         POSTGRES_USER: user
         POSTGRES_PASSWORD: pass
       volumes:
         - postgres_data:/var/lib/postgresql/data
   
   volumes:
     postgres_data:
   ```

### AWS/Cloud Deployment

1. **Set up RDS PostgreSQL** instance
2. **Configure environment variables** in your deployment service
3. **Use AWS Secrets Manager** for sensitive values
4. **Enable SSL** for database connections

## Security Best Practices

### Environment Variable Security

1. **Never commit** `.env` files to version control
2. **Use different secrets** for each environment
3. **Rotate secrets** regularly
4. **Limit access** to production environment variables
5. **Use secret management** services in production

### Database Security

1. **Use SSL connections** in production
2. **Restrict network access** to database
3. **Use strong passwords** and rotate them
4. **Enable database logging** and monitoring
5. **Regular security updates**

### API Key Security

1. **Monitor API usage** and set quotas
2. **Restrict API key** to specific domains if possible
3. **Rotate keys** periodically
4. **Use separate keys** for different environments

## Validation and Testing

### Environment Validation

The application automatically validates environment variables on startup:

```bash
# Check environment setup
npm run verify:setup

# Validate specific environment
NODE_ENV=production npm run verify:setup
```

### Testing Environment Variables

```bash
# Test with different configurations
DATABASE_URL="test-url" npm run verify:setup

# Test production configuration
NODE_ENV=production NEXTAUTH_SECRET="test-secret-32-characters-long" npm run verify:setup
```

## Troubleshooting

### Common Issues

#### Database Connection Errors
- Verify PostgreSQL is running
- Check DATABASE_URL format
- Ensure database exists
- Test connection manually

#### NextAuth Errors
- Verify NEXTAUTH_URL matches your domain
- Check NEXTAUTH_SECRET length (32+ chars)
- Ensure HTTPS in production

#### Gemini API Errors
- Verify API key format (starts with "AIza")
- Check API quotas and billing
- Test API key with simple request

### Environment Debugging

```bash
# Check environment variables
node -e "console.log(process.env)"

# Test database connection
npx prisma db execute --stdin <<< "SELECT 1;"

# Validate environment schema
node -e "require('./src/lib/env-validation').validateEnv()"
```

## Migration Between Environments

### Development to Staging
1. Copy environment template
2. Update URLs and credentials
3. Run database migrations
4. Test functionality

### Staging to Production
1. Generate new production secrets
2. Set up production database
3. Configure monitoring and logging
4. Run full deployment pipeline

## Monitoring and Maintenance

### Environment Monitoring
- Monitor environment variable changes
- Set up alerts for configuration errors
- Log environment validation results
- Track API usage and quotas

### Regular Maintenance
- Rotate secrets quarterly
- Update API keys as needed
- Review and update configurations
- Test backup and recovery procedures