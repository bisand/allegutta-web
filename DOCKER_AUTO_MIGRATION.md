# 🐳 Docker Production Deployment with Auto-Migration

## 🚀 **YES! Automatic Database Migration in Docker**

When your Docker container starts in production, the database will **automatically** be migrated safely without any manual intervention!

## 🔄 **How It Works**

### **Startup Flow**
1. 🐳 **Docker container starts**
2. 📋 **Production startup script runs** (`start-production.sh`)
3. 🔍 **Initial database check** (optional pre-check)
4. 🚀 **Nuxt application starts**
5. 🔌 **Database plugin activates** (`server/plugins/database-init.ts`)
6. 🛡️ **New migrations in `drizzle/` are applied** in order, and an empty database gets its tables

The container does **not** take a backup first. Back up the volume before you deploy a version with a new migration. See `DATABASE_STRATEGY.md`.

## 🐳 **Docker Deployment Commands**

### **Fresh Deployment**
```bash
# Build and deploy new container
docker build -t allegutta-web:latest .
docker run -d \
  --name allegutta-app \
  -p 3000:3000 \
  -v allegutta_data:/app/data \
  -e NODE_ENV=production \
  -e NUXT_DATABASE_URL="file:/app/data/portfolio.db" \
  -e NUXT_AUTO_DB_UPDATE="true" \
  allegutta-web:latest
```

### **Update Existing Deployment**
```bash
# Pull latest code and rebuild
docker build -t allegutta-web:latest .

# Stop old container
docker stop allegutta-app
docker rm allegutta-app

# Start new container (data volume preserves database)
docker run -d \
  --name allegutta-app \
  -p 3000:3000 \
  -v allegutta_data:/app/data \
  -e NODE_ENV=production \
  -e NUXT_DATABASE_URL="file:/app/data/portfolio.db" \
  -e NUXT_AUTO_DB_UPDATE="true" \
  allegutta-web:latest
```

### **Using Docker Compose**
```yaml
# docker-compose.yml
version: '3.8'
services:
  allegutta:
    build: .
    ports:
      - "3000:3000"
    volumes:
      - allegutta_data:/app/data
    environment:
      - NODE_ENV=production
      - NUXT_DATABASE_URL=file:/app/data/portfolio.db
      - NUXT_AUTO_DB_UPDATE=true
    restart: unless-stopped

volumes:
  allegutta_data:
```

## ⚙️ **Environment Variables**

### **Required**
- `NODE_ENV=production` - Enables production mode
- `NUXT_DATABASE_URL` - Database connection string

### **Optional**
- `NUXT_AUTO_DB_UPDATE=true` - Enable automatic schema updates (default: true)
- `NUXT_AUTO_DB_UPDATE=false` - Disable auto-updates (verification only)

## 📋 **Startup Logs to Monitor**

```
✅ NUXT_DATABASE_URL is configured
🚀 Starting AlleGutta application...
🎉 Database is up to date - server ready!
```

If a migration fails, the log shows `💥 Database initialization failed` with the error, and `/api/health` may report `unhealthy`.

## 🔍 **Health Monitoring**

### **Health Check Endpoint**
```bash
# Check if application is ready
curl http://localhost:3000/api/health

# Expected response for healthy app
{"status": "ok", "database": "connected"}
```

### **Docker Health Check**
```bash
# Check container health
docker ps

# View health check logs
docker inspect --format='{{.State.Health.Status}}' allegutta-app
```

### **Database Status Check**
```bash
# Enter container to check database
docker exec -it allegutta-app sh

# Check database tables
sqlite3 /app/data/portfolio.db ".tables"

# Check record counts
sqlite3 /app/data/portfolio.db "
  SELECT 'users', COUNT(*) FROM users
  UNION ALL
  SELECT 'portfolios', COUNT(*) FROM portfolios;
"
```

## 🚨 **Troubleshooting**

### **Schema Update Failed**
```bash
# Check container logs
docker logs allegutta-app

# Fix the cause, then restart to try again
docker restart allegutta-app
```

### **Database Corruption**
```bash
# Restore your own backup
docker cp ./backup.db allegutta-app:/app/data/portfolio.db

# Restart container
docker restart allegutta-app
```

### **Disable Auto-Updates**
```bash
# Start container with auto-updates disabled
docker run -d \
  --name allegutta-app \
  -p 3000:3000 \
  -v allegutta_data:/app/data \
  -e NODE_ENV=production \
  -e NUXT_DATABASE_URL="file:/app/data/portfolio.db" \
  -e NUXT_AUTO_DB_UPDATE="false" \
  allegutta-web:latest
```

## 📊 **Data Persistence**

### **Volume Mounts**
- `/app/data` - **Database files** (persistent across container updates)

## 🎯 **Best Practices**

1. **Always use volumes** for data persistence
2. **Monitor startup logs** for schema updates
3. **Back up the volume** before deploying a new migration
4. **Test deployments** in staging first
5. **Keep auto-update enabled** for seamless updates
