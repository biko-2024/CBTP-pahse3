FROM php:8.2-apache

# Install system dependencies, CA certificates (for TiDB Cloud SSL), and PHP extensions
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    curl \
    git \
    libonig-dev \
    libxml2-dev \
    libzip-dev \
    unzip \
    zip \
    && update-ca-certificates \
    && docker-php-ext-install -j$(nproc) \
        bcmath \
        exif \
        opcache \
        pcntl \
        pdo_mysql \
        zip \
    && a2enmod rewrite setenvif \
    && rm -rf /var/lib/apt/lists/*

# Configure PHP upload limits to match public/index.php
RUN { \
    echo 'upload_max_filesize=20M'; \
    echo 'post_max_size=20M'; \
    echo 'memory_limit=256M'; \
} > /usr/local/etc/php/conf.d/uploads.ini

# Configure Apache DocumentRoot to Laravel's public/ directory and preserve Authorization header for Sanctum
RUN sed -ri 's!/var/www/html!/var/www/html/public!g' \
        /etc/apache2/sites-available/000-default.conf \
        /etc/apache2/apache2.conf \
    && printf '%s\n' \
        'SetEnvIf Authorization "(.+)" HTTP_AUTHORIZATION=$1' \
        '<Directory /var/www/html/public>' \
        '    Options -Indexes +FollowSymLinks' \
        '    AllowOverride All' \
        '    Require all granted' \
        '    CGIPassAuth On' \
        '</Directory>' \
        > /etc/apache2/conf-available/laravel.conf \
    && a2enconf laravel

# Install Composer 2
COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

WORKDIR /var/www/html

# Copy dependency manifests first for better Docker layer caching
COPY composer.json composer.lock ./
RUN composer install --no-dev --no-interaction --prefer-dist --optimize-autoloader --no-scripts

# Copy application source
COPY . .

# Remove committed bootstrap caches referencing dev-only packages and regenerate prod autoload without running scripts during build
RUN rm -f bootstrap/cache/*.php \
    && mkdir -p storage/app/public storage/app/tmp storage/framework/cache/data storage/framework/sessions storage/framework/views storage/logs bootstrap/cache \
    && composer dump-autoload --optimize --no-dev --no-interaction --no-scripts \
    && chown -R www-data:www-data storage bootstrap/cache \
    && chmod -R ug+rwX storage bootstrap/cache

# Startup script: bind Apache to Render's PORT, discover packages, run migrations, cache config/routes/views, and start Apache
RUN printf '%s\n' \
    '#!/bin/sh' \
    'set -e' \
    'PORT="${PORT:-10000}"' \
    'sed -ri "s/^(Listen )[0-9]+/\1${PORT}/" /etc/apache2/ports.conf' \
    'sed -ri "s/<VirtualHost \*:[0-9]+>/<VirtualHost *:${PORT}>/g" /etc/apache2/sites-available/000-default.conf' \
    'mkdir -p storage/app/public storage/app/tmp storage/framework/cache/data storage/framework/sessions storage/framework/views storage/logs bootstrap/cache' \
    'php artisan package:discover --ansi' \
    'php artisan storage:link || true' \
    'php artisan config:clear' \
    'php artisan route:clear' \
    'php artisan view:clear' \
    'php artisan migrate --force' \
    'if [ "${AUTO_SEED_ADMINS:-false}" = "true" ]; then php artisan db:seed --class=AdminSeeder --force; fi' \
    'if [ "${AUTO_SEED_PRODUCTS:-false}" = "true" ]; then php artisan db:seed --class=SupplierSeeder --force && php artisan db:seed --class=ProductSeeder --force; fi' \
    'php artisan config:cache' \
    'php artisan route:cache' \
    'php artisan view:cache' \
    'chown -R www-data:www-data storage bootstrap/cache' \
    'chmod -R ug+rwX storage bootstrap/cache' \
    'exec apache2-foreground' \
    > /usr/local/bin/start.sh \
    && chmod +x /usr/local/bin/start.sh

EXPOSE 10000

CMD ["/usr/local/bin/start.sh"]
