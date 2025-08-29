# Deployment Guide

## Pre-deployment Checklist

### Environment Setup
- [ ] Copy `.env.example` to `.env` and fill in production values
- [ ] Generate secure `NEXTAUTH_SECRET` (minimum 32 characters)
- [ ] Set `NEXTAUTH_URL` to production domain (https://yourdomain.com)
- [ ] Configure production `DATABASE_URL`
- [ ] Set valid `GOOGLE_API_KEY`
- [ ] Set `NODE_ENV=production`

### Database Setup
- [ ] Ensure PostgreSQL is running and accessible
- [ ] Run database migrations: `npm run db:migrate:prod`
- [ ] Verify database connection
- [ ] (Optional) Seed initial data: `npm run db:seed`

### Build Verification
- [ ] Run type checking: `npm run type-check`
- [ ] Run linting: `npm run lint`
- [ ] Run tests: `npm run test`
- [ ] Build application: `npm run build`
- [ ] Test production build locally: `npm run start`

### Security Checklist
- [ ] All environment variables are set correctly
- [ ] No sensitive data in source code
- [ ] HTTPS is enabled
- [ ] Security headers are configured
- [ ] Rate limiting is enabled

## Deployment Commands

### Full Production Build
```bash
npm run build:production
```

### Database Migration (Production)
```bash
npm run db:migrate:prod
```

### Complete Deployment Check
```bash
npm run deploy:check
```

## Platform-Specific Deployment

### Vercel
1. Connect your GitHub repository
2. Set environment variables in Vercel dashboard
3. Deploy automatically on push to main branch

### Docker Deployment
```dockerfile
# Use the official Node.js image
FROM node:18-alpine

# Set working directory
WORKDIR /app

# Copy package files
COPY package*.json ./
COPY prisma ./prisma/

# Install dependencies
RUN npm ci --only=production

# Copy source code
COPY . .

# Generate Prisma client
RUN npx prisma generate

# Build the application
RUN npm run build

# Expose port
EXPOSE 3000

# Start the application
CMD ["npm", "start"]
```

### Environment Variables for Production

Required environment variables:
- `DATABASE_URL`: PostgreSQL connection string
- `NEXTAUTH_URL`: Your production domain
- `NEXTAUTH_SECRET`: Secure random string (32+ chars)
- `GOOGLE_API_KEY`: Google Gemini API key
- `NODE_ENV`: Set to "production"

Optional environment variables:
- `DEBUG`: Set to "false" for production
- `RATE_LIMIT_MAX_REQUESTS`: Requests per hour (default: 3)

## Post-Deployment Verification

1. **Health Check**: Visit your domain and verify the app loads
2. **Authentication**: Test user registration and login
3. **Site Generation**: Create a test site to verify Gemini integration
4. **Database**: Verify data persistence
5. **Performance**: Check page load times and responsiveness

## Monitoring and Maintenance

### Logs
- Monitor application logs for errors
- Set up log aggregation (e.g., LogRocket, Sentry)

### Database
- Monitor database performance
- Set up automated backups
- Monitor connection pool usage

### API Limits
- Monitor Google Gemini API usage
- Set up alerts for rate limit approaching

### Performance
- Monitor Core Web Vitals
- Set up performance monitoring
- Monitor server response times

## Troubleshooting

### Common Issues

1. **Database Connection Errors**
   - Verify `DATABASE_URL` is correct
   - Check database server is running
   - Verify network connectivity

2. **NextAuth Errors**
   - Verify `NEXTAUTH_URL` matches your domain
   - Check `NEXTAUTH_SECRET` is set and secure
   - Verify HTTPS is enabled in production

3. **Gemini API Errors**
   - Verify `GOOGLE_API_KEY` is valid
   - Check API quota and billing
   - Monitor rate limits

4. **Build Errors**
   - Run `npm run type-check` to find TypeScript errors
   - Check for missing dependencies
   - Verify all environment variables are set

### Support
For deployment issues, check:
1. Application logs
2. Database logs
3. Platform-specific documentation (Vercel, AWS, etc.)
4. Environment variable configuration