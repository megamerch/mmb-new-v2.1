/*
  # Stock Management System

  1. New Tables
    - `companies`
      - `id` (uuid, primary key)
      - `name` (text, company name)
      - `contact_person` (text, contact name)
      - `email` (text, contact email)
      - `phone` (text, contact phone)
      - `address` (text, company address)
      - `notes` (text, additional notes)
      - `logo_url` (text, company logo)
      - `created_at` (timestamptz, creation timestamp)
      - `updated_at` (timestamptz, last update timestamp)
    
    - `stock_items`
      - `id` (uuid, primary key)
      - `company_id` (uuid, foreign key to companies)
      - `stock_type` (text, category/type of stock)
      - `product_name` (text, product name)
      - `product_description` (text, detailed description)
      - `sku` (text, stock keeping unit / barcode)
      - `quantity` (integer, quantity in stock)
      - `reorder_level` (integer, minimum stock level)
      - `unit` (text, unit of measurement)
      - `supplier_name` (text, supplier name)
      - `supplier_cost` (decimal, cost per unit)
      - `selling_price` (decimal, selling price per unit)
      - `currency` (text, currency code)
      - `supplier_url` (text, webshop URL)
      - `product_image_url` (text, product image)
      - `import_source_url` (text, original import URL)
      - `last_imported_at` (timestamptz, last import date)
      - `product_metadata` (jsonb, flexible additional data)
      - `dimensions` (text, product dimensions)
      - `weight` (decimal, product weight)
      - `last_stock_check` (timestamptz, last stock verification)
      - `created_at` (timestamptz, creation timestamp)
      - `updated_at` (timestamptz, last update timestamp)
    
    - `stock_transactions`
      - `id` (uuid, primary key)
      - `stock_item_id` (uuid, foreign key to stock_items)
      - `transaction_type` (text, purchase/sale/adjustment/return)
      - `quantity_change` (integer, positive or negative quantity)
      - `cost_per_unit` (decimal, cost at time of transaction)
      - `total_cost` (decimal, total transaction cost)
      - `notes` (text, transaction notes)
      - `reference_number` (text, PO number or invoice reference)
      - `user_id` (uuid, admin who made the transaction)
      - `created_at` (timestamptz, transaction timestamp)

  2. Storage
    - Create `stock-images` bucket for product photos
    - Create `company-logos-stock` bucket for company logos

  3. Security
    - Enable RLS on all tables
    - Admin-only access policies using JWT token verification
*/

-- Create companies table
CREATE TABLE IF NOT EXISTS companies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  contact_person text DEFAULT '',
  email text DEFAULT '',
  phone text DEFAULT '',
  address text DEFAULT '',
  notes text DEFAULT '',
  logo_url text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create stock_items table
CREATE TABLE IF NOT EXISTS stock_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid REFERENCES companies(id) ON DELETE CASCADE,
  stock_type text DEFAULT '',
  product_name text NOT NULL,
  product_description text DEFAULT '',
  sku text DEFAULT '',
  quantity integer DEFAULT 0,
  reorder_level integer DEFAULT 0,
  unit text DEFAULT 'pcs',
  supplier_name text DEFAULT '',
  supplier_cost decimal(10,2) DEFAULT 0,
  selling_price decimal(10,2) DEFAULT 0,
  currency text DEFAULT 'GBP',
  supplier_url text DEFAULT '',
  product_image_url text,
  import_source_url text,
  last_imported_at timestamptz,
  product_metadata jsonb DEFAULT '{}',
  dimensions text DEFAULT '',
  weight decimal(10,2),
  last_stock_check timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create stock_transactions table
CREATE TABLE IF NOT EXISTS stock_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  stock_item_id uuid NOT NULL REFERENCES stock_items(id) ON DELETE CASCADE,
  transaction_type text NOT NULL CHECK (transaction_type IN ('purchase', 'sale', 'adjustment', 'return')),
  quantity_change integer NOT NULL,
  cost_per_unit decimal(10,2) DEFAULT 0,
  total_cost decimal(10,2) DEFAULT 0,
  notes text DEFAULT '',
  reference_number text DEFAULT '',
  user_id uuid REFERENCES auth.users(id),
  created_at timestamptz DEFAULT now()
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_stock_items_company_id ON stock_items(company_id);
CREATE INDEX IF NOT EXISTS idx_stock_items_stock_type ON stock_items(stock_type);
CREATE INDEX IF NOT EXISTS idx_stock_items_quantity ON stock_items(quantity);
CREATE INDEX IF NOT EXISTS idx_stock_transactions_stock_item_id ON stock_transactions(stock_item_id);
CREATE INDEX IF NOT EXISTS idx_stock_transactions_created_at ON stock_transactions(created_at);

-- Enable RLS
ALTER TABLE companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_transactions ENABLE ROW LEVEL SECURITY;

-- Admin-only policies for companies
DO $$ BEGIN
  CREATE POLICY "Admins can view all companies"
    ON companies FOR SELECT
    TO authenticated
    USING ((auth.jwt() -> 'user_metadata' ->> 'is_admin')::boolean = true);
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE POLICY "Admins can insert companies"
    ON companies FOR INSERT
    TO authenticated
    WITH CHECK ((auth.jwt() -> 'user_metadata' ->> 'is_admin')::boolean = true);
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE POLICY "Admins can update companies"
    ON companies FOR UPDATE
    TO authenticated
    USING ((auth.jwt() -> 'user_metadata' ->> 'is_admin')::boolean = true)
    WITH CHECK ((auth.jwt() -> 'user_metadata' ->> 'is_admin')::boolean = true);
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE POLICY "Admins can delete companies"
    ON companies FOR DELETE
    TO authenticated
    USING ((auth.jwt() -> 'user_metadata' ->> 'is_admin')::boolean = true);
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- Admin-only policies for stock_items
DO $$ BEGIN
  CREATE POLICY "Admins can view all stock items"
    ON stock_items FOR SELECT
    TO authenticated
    USING ((auth.jwt() -> 'user_metadata' ->> 'is_admin')::boolean = true);
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE POLICY "Admins can insert stock items"
    ON stock_items FOR INSERT
    TO authenticated
    WITH CHECK ((auth.jwt() -> 'user_metadata' ->> 'is_admin')::boolean = true);
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE POLICY "Admins can update stock items"
    ON stock_items FOR UPDATE
    TO authenticated
    USING ((auth.jwt() -> 'user_metadata' ->> 'is_admin')::boolean = true)
    WITH CHECK ((auth.jwt() -> 'user_metadata' ->> 'is_admin')::boolean = true);
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE POLICY "Admins can delete stock items"
    ON stock_items FOR DELETE
    TO authenticated
    USING ((auth.jwt() -> 'user_metadata' ->> 'is_admin')::boolean = true);
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- Admin-only policies for stock_transactions
DO $$ BEGIN
  CREATE POLICY "Admins can view all stock transactions"
    ON stock_transactions FOR SELECT
    TO authenticated
    USING ((auth.jwt() -> 'user_metadata' ->> 'is_admin')::boolean = true);
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE POLICY "Admins can insert stock transactions"
    ON stock_transactions FOR INSERT
    TO authenticated
    WITH CHECK ((auth.jwt() -> 'user_metadata' ->> 'is_admin')::boolean = true);
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE POLICY "Admins can update stock transactions"
    ON stock_transactions FOR UPDATE
    TO authenticated
    USING ((auth.jwt() -> 'user_metadata' ->> 'is_admin')::boolean = true)
    WITH CHECK ((auth.jwt() -> 'user_metadata' ->> 'is_admin')::boolean = true);
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE POLICY "Admins can delete stock transactions"
    ON stock_transactions FOR DELETE
    TO authenticated
    USING ((auth.jwt() -> 'user_metadata' ->> 'is_admin')::boolean = true);
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- Create storage buckets for stock images
INSERT INTO storage.buckets (id, name, public) 
VALUES ('stock-images', 'stock-images', true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public) 
VALUES ('company-logos-stock', 'company-logos-stock', true)
ON CONFLICT (id) DO NOTHING;

-- Storage policies for stock-images bucket
DO $$ BEGIN
  CREATE POLICY "Admins can upload stock images"
    ON storage.objects FOR INSERT
    TO authenticated
    WITH CHECK (
      bucket_id = 'stock-images' AND
      (auth.jwt() -> 'user_metadata' ->> 'is_admin')::boolean = true
    );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE POLICY "Anyone can view stock images"
    ON storage.objects FOR SELECT
    TO authenticated
    USING (bucket_id = 'stock-images');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE POLICY "Admins can update stock images"
    ON storage.objects FOR UPDATE
    TO authenticated
    USING (
      bucket_id = 'stock-images' AND
      (auth.jwt() -> 'user_metadata' ->> 'is_admin')::boolean = true
    );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE POLICY "Admins can delete stock images"
    ON storage.objects FOR DELETE
    TO authenticated
    USING (
      bucket_id = 'stock-images' AND
      (auth.jwt() -> 'user_metadata' ->> 'is_admin')::boolean = true
    );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- Storage policies for company-logos-stock bucket
DO $$ BEGIN
  CREATE POLICY "Admins can upload stock company logos"
    ON storage.objects FOR INSERT
    TO authenticated
    WITH CHECK (
      bucket_id = 'company-logos-stock' AND
      (auth.jwt() -> 'user_metadata' ->> 'is_admin')::boolean = true
    );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE POLICY "Admins can view stock company logos"
    ON storage.objects FOR SELECT
    TO authenticated
    USING (bucket_id = 'company-logos-stock');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE POLICY "Admins can update stock company logos"
    ON storage.objects FOR UPDATE
    TO authenticated
    USING (
      bucket_id = 'company-logos-stock' AND
      (auth.jwt() -> 'user_metadata' ->> 'is_admin')::boolean = true
    );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE POLICY "Admins can delete stock company logos"
    ON storage.objects FOR DELETE
    TO authenticated
    USING (
      bucket_id = 'company-logos-stock' AND
      (auth.jwt() -> 'user_metadata' ->> 'is_admin')::boolean = true
    );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- Function to automatically update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ language 'plpgsql';

-- Create triggers for updated_at
DROP TRIGGER IF EXISTS update_companies_updated_at ON companies;
CREATE TRIGGER update_companies_updated_at
  BEFORE UPDATE ON companies
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_stock_items_updated_at ON stock_items;
CREATE TRIGGER update_stock_items_updated_at
  BEFORE UPDATE ON stock_items
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Function to calculate profit margin
CREATE OR REPLACE FUNCTION calculate_profit_margin(cost decimal, price decimal)
RETURNS decimal AS $$
BEGIN
  IF cost = 0 OR price = 0 THEN
    RETURN 0;
  END IF;
  RETURN ROUND(((price - cost) / price * 100)::numeric, 2);
END;
$$ LANGUAGE plpgsql IMMUTABLE;