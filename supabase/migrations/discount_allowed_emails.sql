ALTER TABLE discount_codes ADD COLUMN IF NOT EXISTS allowed_emails TEXT[];
NOTIFY pgrst, 'reload schema';
