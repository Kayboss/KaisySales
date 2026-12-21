-- Retail stores: link invoices to a real store record so renaming a store does
-- not orphan invoice history, and block duplicate store names per business.
-- Idempotent; safe to re-run.

ALTER TABLE public.invoices
  ADD COLUMN IF NOT EXISTS store_id bigint REFERENCES public.stores(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_invoices_store_id ON public.invoices (store_id);

-- Backfill by store name within the same business (only unambiguous matches).
WITH unique_names AS (
  SELECT business_id, lower(btrim(name)) AS name_key, min(id) AS store_id, count(*) AS n
  FROM public.stores
  WHERE business_id IS NOT NULL AND name IS NOT NULL AND btrim(name) <> ''
  GROUP BY business_id, lower(btrim(name))
  HAVING count(*) = 1
)
UPDATE public.invoices i
SET store_id = s.store_id
FROM unique_names s
WHERE i.store_id IS NULL
  AND i.business_id = s.business_id
  AND lower(btrim(i.customer)) = s.name_key;

-- Legacy rows with no business_id: match only when the owner has one store name.
WITH unique_owner_names AS (
  SELECT user_id, lower(btrim(name)) AS name_key, min(id) AS store_id
  FROM public.stores
  WHERE user_id IS NOT NULL AND name IS NOT NULL AND btrim(name) <> ''
  GROUP BY user_id, lower(btrim(name))
  HAVING count(*) = 1
)
UPDATE public.invoices i
SET store_id = s.store_id
FROM unique_owner_names s
WHERE i.store_id IS NULL
  AND i.business_id IS NULL
  AND i.user_id = s.user_id
  AND lower(btrim(i.customer)) = s.name_key;

-- Keep invoice customer/location in sync when a store is renamed/moved.
CREATE OR REPLACE FUNCTION public.sync_store_rename_to_invoices()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.name IS DISTINCT FROM OLD.name OR NEW.location IS DISTINCT FROM OLD.location THEN
    UPDATE public.invoices
    SET
      customer = NEW.name,
      customer_location = COALESCE(NULLIF(btrim(NEW.location), ''), customer_location)
    WHERE store_id = NEW.id
       OR (
         store_id IS NULL
         AND lower(btrim(customer)) = lower(btrim(OLD.name))
         AND (
           (NEW.business_id IS NOT NULL AND business_id = NEW.business_id)
           OR (NEW.business_id IS NULL AND NEW.user_id IS NOT NULL AND user_id = NEW.user_id)
         )
       );
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.sync_store_rename_to_invoices() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_sync_store_rename ON public.stores;
CREATE TRIGGER trg_sync_store_rename
AFTER UPDATE OF name, location ON public.stores
FOR EACH ROW
EXECUTE FUNCTION public.sync_store_rename_to_invoices();

-- Block duplicate store names within a business (case/space insensitive).
-- Checked before this migration: confirm no existing duplicates in production.
CREATE UNIQUE INDEX IF NOT EXISTS stores_business_name_unique
  ON public.stores (business_id, lower(btrim(name)))
  WHERE business_id IS NOT NULL AND name IS NOT NULL AND btrim(name) <> '';

-- Optional phone uniqueness (non-empty). Mirrors the services customer guard.
CREATE UNIQUE INDEX IF NOT EXISTS stores_business_phone_unique
  ON public.stores (business_id, regexp_replace(phone, '[^0-9+]', '', 'g'))
  WHERE business_id IS NOT NULL AND phone IS NOT NULL AND btrim(phone) <> '';
