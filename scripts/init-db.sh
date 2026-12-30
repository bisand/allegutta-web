#!/bin/bash

# Simple Database Initialization Script
# Applies the migrations in drizzle/. The server does the same when it starts.

set -e

echo "🚀 AlleGutta Simple Database Initialization"
echo "=========================================="

# Environment detection
ENV=${1:-development}
echo "📍 Environment: $ENV"

# Check for migrations
if [ ! -d "drizzle" ]; then
    echo "❌ Error: drizzle/ not found, run this from the project root"
    exit 1
fi

# Set database URL based on environment
case $ENV in
    "docker")
        export NUXT_DATABASE_URL="file:/app/data/portfolio.db"
        ;;
    "production")
        # Use existing NUXT_DATABASE_URL or default
        if [ -z "$NUXT_DATABASE_URL" ]; then
            export NUXT_DATABASE_URL="file:./production.db"
        fi
        ;;
    *)
        # Development
        export NUXT_DATABASE_URL="file:./dev.db"
        ;;
esac

echo "📊 Database URL: $NUXT_DATABASE_URL"

# Create database directory if needed
DB_PATH=$(echo $NUXT_DATABASE_URL | sed 's/file://')
DB_DIR=$(dirname "$DB_PATH")
if [ ! -d "$DB_DIR" ]; then
    echo "📁 Creating database directory: $DB_DIR"
    mkdir -p "$DB_DIR"
fi

# Check if database exists and has data
DB_EXISTS=false
HAS_DATA=false
if [ -f "$DB_PATH" ] && [ -s "$DB_PATH" ]; then
    DB_EXISTS=true
    echo "📊 Existing database found: $DB_PATH"
    
    # Check if database has any data
    if sqlite3 "$DB_PATH" "SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name != '_prisma_migrations';" | grep -q "^[1-9]"; then
        HAS_DATA=true
        echo "� Database contains existing tables"
        
        # Count records in main tables if they exist
        for table in users portfolios transactions holdings; do
            if sqlite3 "$DB_PATH" "SELECT name FROM sqlite_master WHERE type='table' AND name='$table';" | grep -q "$table"; then
                COUNT=$(sqlite3 "$DB_PATH" "SELECT COUNT(*) FROM $table;" 2>/dev/null || echo "0")
                if [ "$COUNT" -gt 0 ]; then
                    echo "   📊 Table '$table': $COUNT records"
                fi
            fi
        done
    fi
fi

echo "🔄 Applying migrations..."
npx drizzle-kit migrate

echo ""
echo "🎉 Database initialization complete!"
