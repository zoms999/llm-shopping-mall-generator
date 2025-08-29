#!/bin/bash

# Production Deployment Script for LLM Shopping Mall Generator
# This script handles the complete production deployment process

set -e  # Exit on any error

# Configuration
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"
DEPLOYMENT_DIR="$PROJECT_ROOT/deployment"
BACKUP_DIR="$PROJECT_ROOT/backups"
LOG_FILE="$PROJECT_ROOT/deployment.log"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Logging function
log() {
    local level=$1
    shift
    local message="$@"
    local timestamp=$(date '+%Y-%m-%d %H:%M:%S')
    
    case $level in
        "INFO")
            echo -e "${BLUE}[INFO]${NC} $message"
            ;;
        "WARN")
            echo -e "${YELLOW}[WARN]${NC} $message"
            ;;
        "ERROR")
            echo -e "${RED}[ERROR]${NC} $message"
            ;;
        "SUCCESS")
            echo -e "${GREEN}[SUCCESS]${NC} $message"
            ;;
    esac
    
    echo "[$timestamp] [$level] $message" >> "$LOG_FILE"
}

# Check prerequisites
check_prerequisites() {
    log "INFO" "Checking prerequisites..."
    
    # Check if Docker is installed and running
    if ! command -v docker &> /dev/null; then
        log "ERROR" "Docker is not installed"
        exit 1
    fi
    
    if ! docker info &> /dev/null; then
        log "ERROR" "Docker is not running"
        exit 1
    fi
    
    # Check if Docker Compose is installed
    if ! command -v docker-compose &> /dev/null; then
        log "ERROR" "Docker Compose is not installed"
        exit 1
    fi
    
    # Check if required files exist
    local required_files=(
        "$PROJECT_ROOT/.env"
        "$DEPLOYMENT_DIR/docker-compose.production.yml"
        "$DEPLOYMENT_DIR/Dockerfile.production"
        "$DEPLOYMENT_DIR/nginx.conf"
    )
    
    for file in "${required_files[@]}"; do
        if [[ ! -f "$file" ]]; then
            log "ERROR" "Required file not found: $file"
            exit 1
        fi
    done
    
    log "SUCCESS" "Prerequisites check passed"
}

# Validate environment variables
validate_environment() {
    log "INFO" "Validating environment variables..."
    
    # Load environment variables
    if [[ -f "$PROJECT_ROOT/.env" ]]; then
        source "$PROJECT_ROOT/.env"
    else
        log "ERROR" ".env file not found"
        exit 1
    fi
    
    # Required environment variables
    local required_vars=(
        "DATABASE_URL"
        "NEXTAUTH_URL"
        "NEXTAUTH_SECRET"
        "GOOGLE_API_KEY"
        "EMAIL_HOST"
        "EMAIL_USER"
        "EMAIL_PASS"
        "TOSS_CLIENT_KEY"
        "TOSS_SECRET_KEY"
    )
    
    local missing_vars=()
    
    for var in "${required_vars[@]}"; do
        if [[ -z "${!var}" ]]; then
            missing_vars+=("$var")
        fi
    done
    
    if [[ ${#missing_vars[@]} -gt 0 ]]; then
        log "ERROR" "Missing required environment variables:"
        for var in "${missing_vars[@]}"; do
            log "ERROR" "  - $var"
        done
        exit 1
    fi
    
    # Validate URL format
    if [[ ! "$NEXTAUTH_URL" =~ ^https?:// ]]; then
        log "ERROR" "NEXTAUTH_URL must be a valid URL"
        exit 1
    fi
    
    # Check if running in production mode
    if [[ "$NODE_ENV" != "production" ]]; then
        log "WARN" "NODE_ENV is not set to 'production'"
        read -p "Continue anyway? (y/N): " -n 1 -r
        echo
        if [[ ! $REPLY =~ ^[Yy]$ ]]; then
            exit 1
        fi
    fi
    
    log "SUCCESS" "Environment validation passed"
}

# Create backup
create_backup() {
    log "INFO" "Creating backup before deployment..."
    
    mkdir -p "$BACKUP_DIR"
    
    local timestamp=$(date '+%Y%m%d_%H%M%S')
    local backup_file="$BACKUP_DIR/pre_deployment_backup_$timestamp.tar.gz"
    
    # Backup current deployment if it exists
    if docker-compose -f "$DEPLOYMENT_DIR/docker-compose.production.yml" ps | grep -q "Up"; then
        log "INFO" "Backing up current deployment..."
        
        # Create database backup
        docker-compose -f "$DEPLOYMENT_DIR/docker-compose.production.yml" exec -T postgres \
            pg_dump -U postgres llm_shopping_mall > "$BACKUP_DIR/db_backup_$timestamp.sql"
        
        # Backup uploaded files
        docker cp $(docker-compose -f "$DEPLOYMENT_DIR/docker-compose.production.yml" ps -q app):/app/uploads \
            "$BACKUP_DIR/uploads_backup_$timestamp" 2>/dev/null || true
        
        log "SUCCESS" "Database and files backed up"
    else
        log "INFO" "No existing deployment found, skipping backup"
    fi
}

# Build application
build_application() {
    log "INFO" "Building application..."
    
    cd "$PROJECT_ROOT"
    
    # Install dependencies
    log "INFO" "Installing dependencies..."
    npm ci --only=production
    
    # Generate Prisma client
    log "INFO" "Generating Prisma client..."
    npx prisma generate
    
    # Build Next.js application
    log "INFO" "Building Next.js application..."
    npm run build
    
    # Build Docker images
    log "INFO" "Building Docker images..."
    docker-compose -f "$DEPLOYMENT_DIR/docker-compose.production.yml" build --no-cache
    
    log "SUCCESS" "Application built successfully"
}

# Run database migrations
run_migrations() {
    log "INFO" "Running database migrations..."
    
    cd "$PROJECT_ROOT"
    
    # Start only the database for migrations
    docker-compose -f "$DEPLOYMENT_DIR/docker-compose.production.yml" up -d postgres
    
    # Wait for database to be ready
    log "INFO" "Waiting for database to be ready..."
    sleep 10
    
    # Run migrations using the migration script
    node "$SCRIPT_DIR/production-migration.js" --verbose
    
    log "SUCCESS" "Database migrations completed"
}

# Deploy application
deploy_application() {
    log "INFO" "Deploying application..."
    
    cd "$DEPLOYMENT_DIR"
    
    # Pull latest images (if using external registry)
    # docker-compose -f docker-compose.production.yml pull
    
    # Start all services
    docker-compose -f docker-compose.production.yml up -d
    
    # Wait for services to be ready
    log "INFO" "Waiting for services to start..."
    sleep 30
    
    # Check service health
    local max_attempts=30
    local attempt=1
    
    while [[ $attempt -le $max_attempts ]]; do
        if curl -f http://localhost:3000/api/health &> /dev/null; then
            log "SUCCESS" "Application is healthy"
            break
        fi
        
        log "INFO" "Waiting for application to be ready... (attempt $attempt/$max_attempts)"
        sleep 10
        ((attempt++))
    done
    
    if [[ $attempt -gt $max_attempts ]]; then
        log "ERROR" "Application failed to start within expected time"
        exit 1
    fi
    
    log "SUCCESS" "Application deployed successfully"
}

# Run post-deployment tests
run_tests() {
    log "INFO" "Running post-deployment tests..."
    
    # Health check
    if ! curl -f http://localhost:3000/api/health &> /dev/null; then
        log "ERROR" "Health check failed"
        return 1
    fi
    
    # Database connectivity test
    if ! docker-compose -f "$DEPLOYMENT_DIR/docker-compose.production.yml" exec -T app \
        node -e "require('./prisma/client').prisma.\$queryRaw\`SELECT 1\`" &> /dev/null; then
        log "ERROR" "Database connectivity test failed"
        return 1
    fi
    
    # API endpoint tests
    local endpoints=(
        "/api/health"
        "/api/auth/signin"
        "/"
    )
    
    for endpoint in "${endpoints[@]}"; do
        if ! curl -f "http://localhost:3000$endpoint" &> /dev/null; then
            log "WARN" "Endpoint test failed: $endpoint"
        fi
    done
    
    log "SUCCESS" "Post-deployment tests completed"
}

# Setup monitoring
setup_monitoring() {
    log "INFO" "Setting up monitoring..."
    
    # Start monitoring services
    docker-compose -f "$DEPLOYMENT_DIR/docker-compose.production.yml" up -d prometheus grafana
    
    # Wait for services to start
    sleep 15
    
    # Check if monitoring services are running
    if docker-compose -f "$DEPLOYMENT_DIR/docker-compose.production.yml" ps prometheus | grep -q "Up"; then
        log "SUCCESS" "Prometheus is running on http://localhost:9090"
    fi
    
    if docker-compose -f "$DEPLOYMENT_DIR/docker-compose.production.yml" ps grafana | grep -q "Up"; then
        log "SUCCESS" "Grafana is running on http://localhost:3001"
    fi
}

# Cleanup old resources
cleanup() {
    log "INFO" "Cleaning up old resources..."
    
    # Remove unused Docker images
    docker image prune -f
    
    # Remove old backups (keep last 10)
    if [[ -d "$BACKUP_DIR" ]]; then
        find "$BACKUP_DIR" -name "*.tar.gz" -type f | sort -r | tail -n +11 | xargs rm -f
        find "$BACKUP_DIR" -name "*.sql" -type f | sort -r | tail -n +11 | xargs rm -f
    fi
    
    log "SUCCESS" "Cleanup completed"
}

# Rollback function
rollback() {
    log "WARN" "Rolling back deployment..."
    
    # Stop current deployment
    docker-compose -f "$DEPLOYMENT_DIR/docker-compose.production.yml" down
    
    # Restore from backup (implementation depends on backup strategy)
    log "INFO" "Manual rollback required - check backup files in $BACKUP_DIR"
    
    exit 1
}

# Main deployment function
main() {
    log "INFO" "Starting production deployment..."
    log "INFO" "Deployment log: $LOG_FILE"
    
    # Trap errors and rollback
    trap rollback ERR
    
    # Parse command line arguments
    local skip_backup=false
    local skip_tests=false
    local skip_monitoring=false
    
    while [[ $# -gt 0 ]]; do
        case $1 in
            --skip-backup)
                skip_backup=true
                shift
                ;;
            --skip-tests)
                skip_tests=true
                shift
                ;;
            --skip-monitoring)
                skip_monitoring=true
                shift
                ;;
            --help)
                echo "Usage: $0 [options]"
                echo "Options:"
                echo "  --skip-backup     Skip backup creation"
                echo "  --skip-tests      Skip post-deployment tests"
                echo "  --skip-monitoring Skip monitoring setup"
                echo "  --help           Show this help message"
                exit 0
                ;;
            *)
                log "ERROR" "Unknown option: $1"
                exit 1
                ;;
        esac
    done
    
    # Run deployment steps
    check_prerequisites
    validate_environment
    
    if [[ "$skip_backup" != true ]]; then
        create_backup
    fi
    
    build_application
    run_migrations
    deploy_application
    
    if [[ "$skip_tests" != true ]]; then
        run_tests
    fi
    
    if [[ "$skip_monitoring" != true ]]; then
        setup_monitoring
    fi
    
    cleanup
    
    log "SUCCESS" "Production deployment completed successfully!"
    log "INFO" "Application is available at: $NEXTAUTH_URL"
    log "INFO" "Monitoring dashboard: http://localhost:3001 (Grafana)"
    log "INFO" "Metrics: http://localhost:9090 (Prometheus)"
}

# Run main function if script is executed directly
if [[ "${BASH_SOURCE[0]}" == "${0}" ]]; then
    main "$@"
fi