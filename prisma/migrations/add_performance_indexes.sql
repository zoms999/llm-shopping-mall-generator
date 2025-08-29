-- Performance optimization indexes for LLM Shopping Mall Generator
-- This migration adds indexes to improve query performance

-- User table indexes
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_created_at ON users(created_at);

-- Site table indexes
CREATE INDEX IF NOT EXISTS idx_sites_owner_id ON sites(owner_id);
CREATE INDEX IF NOT EXISTS idx_sites_slug ON sites(slug);
CREATE INDEX IF NOT EXISTS idx_sites_status ON sites(status);
CREATE INDEX IF NOT EXISTS idx_sites_created_at ON sites(created_at);
CREATE INDEX IF NOT EXISTS idx_sites_owner_status ON sites(owner_id, status);

-- Product table indexes
CREATE INDEX IF NOT EXISTS idx_products_site_id ON products(site_id);
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category);
CREATE INDEX IF NOT EXISTS idx_products_is_active ON products(is_active);
CREATE INDEX IF NOT EXISTS idx_products_stock ON products(stock);
CREATE INDEX IF NOT EXISTS idx_products_created_at ON products(created_at);
CREATE INDEX IF NOT EXISTS idx_products_site_active ON products(site_id, is_active);
CREATE INDEX IF NOT EXISTS idx_products_site_category ON products(site_id, category);
CREATE INDEX IF NOT EXISTS idx_products_low_stock ON products(site_id, stock) WHERE stock <= low_stock_alert;

-- Order table indexes
CREATE INDEX IF NOT EXISTS idx_orders_site_id ON orders(site_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_customer_email ON orders(customer_email);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at);
CREATE INDEX IF NOT EXISTS idx_orders_updated_at ON orders(updated_at);
CREATE INDEX IF NOT EXISTS idx_orders_site_status ON orders(site_id, status);
CREATE INDEX IF NOT EXISTS idx_orders_site_created ON orders(site_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_customer_created ON orders(customer_email, created_at DESC);

-- OrderItem table indexes
CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_order_items_product_id ON order_items(product_id);

-- Payment table indexes
CREATE INDEX IF NOT EXISTS idx_payments_order_id ON payments(order_id);
CREATE INDEX IF NOT EXISTS idx_payments_status ON payments(status);
CREATE INDEX IF NOT EXISTS idx_payments_payment_key ON payments(payment_key);
CREATE INDEX IF NOT EXISTS idx_payments_created_at ON payments(created_at);

-- SiteAdmin table indexes
CREATE INDEX IF NOT EXISTS idx_site_admins_site_id ON site_admins(site_id);
CREATE INDEX IF NOT EXISTS idx_site_admins_user_id ON site_admins(user_id);
CREATE INDEX IF NOT EXISTS idx_site_admins_role ON site_admins(role);

-- Address table indexes
CREATE INDEX IF NOT EXISTS idx_addresses_site_id ON addresses(site_id);
CREATE INDEX IF NOT EXISTS idx_addresses_type ON addresses(type);
CREATE INDEX IF NOT EXISTS idx_addresses_is_default ON addresses(is_default);
CREATE INDEX IF NOT EXISTS idx_addresses_site_type ON addresses(site_id, type);

-- Notification table indexes
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_is_read ON notifications(is_read);
CREATE INDEX IF NOT EXISTS idx_notifications_created_at ON notifications(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON notifications(user_id, is_read) WHERE is_read = false;
CREATE INDEX IF NOT EXISTS idx_notifications_site_id ON notifications(site_id);
CREATE INDEX IF NOT EXISTS idx_notifications_order_id ON notifications(order_id);

-- NotificationLog table indexes
CREATE INDEX IF NOT EXISTS idx_notification_logs_type ON notification_logs(type);
CREATE INDEX IF NOT EXISTS idx_notification_logs_created_at ON notification_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notification_logs_site_id ON notification_logs(site_id);
CREATE INDEX IF NOT EXISTS idx_notification_logs_recipient ON notification_logs(recipient_email);

-- GenerationJob table indexes
CREATE INDEX IF NOT EXISTS idx_generation_jobs_site_id ON generation_jobs(site_id);
CREATE INDEX IF NOT EXISTS idx_generation_jobs_status ON generation_jobs(status);
CREATE INDEX IF NOT EXISTS idx_generation_jobs_created_at ON generation_jobs(created_at DESC);

-- Page and Section indexes
CREATE INDEX IF NOT EXISTS idx_pages_site_id ON pages(site_id);
CREATE INDEX IF NOT EXISTS idx_pages_path ON pages(path);
CREATE INDEX IF NOT EXISTS idx_sections_page_id ON sections(page_id);
CREATE INDEX IF NOT EXISTS idx_sections_type ON sections(type);
CREATE INDEX IF NOT EXISTS idx_sections_order ON sections(order);

-- AdminInvitation table indexes
CREATE INDEX IF NOT EXISTS idx_admin_invitations_token ON admin_invitations(token);
CREATE INDEX IF NOT EXISTS idx_admin_invitations_email ON admin_invitations(email);
CREATE INDEX IF NOT EXISTS idx_admin_invitations_site_id ON admin_invitations(site_id);
CREATE INDEX IF NOT EXISTS idx_admin_invitations_expires_at ON admin_invitations(expires_at);

-- Composite indexes for common query patterns
CREATE INDEX IF NOT EXISTS idx_orders_site_status_created ON orders(site_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_products_site_active_created ON products(site_id, is_active, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_user_read_created ON notifications(user_id, is_read, created_at DESC);

-- Full-text search indexes for products
CREATE INDEX IF NOT EXISTS idx_products_title_search ON products USING gin(to_tsvector('english', title));
CREATE INDEX IF NOT EXISTS idx_products_tags_search ON products USING gin(tags);

-- Partial indexes for better performance on filtered queries
CREATE INDEX IF NOT EXISTS idx_orders_pending ON orders(site_id, created_at DESC) WHERE status = 'PENDING';
CREATE INDEX IF NOT EXISTS idx_orders_processing ON orders(site_id, created_at DESC) WHERE status = 'PROCESSING';
CREATE INDEX IF NOT EXISTS idx_products_active ON products(site_id, created_at DESC) WHERE is_active = true;
CREATE INDEX IF NOT EXISTS idx_sites_published ON sites(created_at DESC) WHERE status = 'PUBLISHED';