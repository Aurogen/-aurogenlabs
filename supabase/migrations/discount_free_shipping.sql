ALTER TABLE discount_codes ADD COLUMN IF NOT EXISTS free_shipping BOOLEAN NOT NULL DEFAULT false;
NOTIFY pgrst, 'reload schema';
