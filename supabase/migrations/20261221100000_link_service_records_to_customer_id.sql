-- Link service records to customers by id, not by display name.
--
-- Customer-facing records used to store only the customer's name
-- (invoices.customer, service_income/recurring_income/expenses.client_name).
-- That meant two customers with the same name shared one history, and a rename
-- only stayed attached because of the name-sync trigger added earlier.
--
-- This adds a real customer_id foreign key, backfills it from the existing name
-- match, and keeps the name columns for display/fallback. The app writes
-- customer_id going forward; reads prefer customer_id and fall back to the name
-- for any row that could not be matched unambiguously.
-- ============================================================================

ALTER TABLE public.invoices
  ADD COLUMN IF NOT EXISTS customer_id bigint REFERENCES public.customers(id) ON DELETE SET NULL;

ALTER TABLE public.service_income
  ADD COLUMN IF NOT EXISTS customer_id bigint REFERENCES public.customers(id) ON DELETE SET NULL;

ALTER TABLE public.recurring_income
  ADD COLUMN IF NOT EXISTS customer_id bigint REFERENCES public.customers(id) ON DELETE SET NULL;

ALTER TABLE public.expenses
  ADD COLUMN IF NOT EXISTS customer_id bigint REFERENCES public.customers(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_invoices_customer_id ON public.invoices (customer_id);
CREATE INDEX IF NOT EXISTS idx_service_income_customer_id ON public.service_income (customer_id);
CREATE INDEX IF NOT EXISTS idx_recurring_income_customer_id ON public.recurring_income (customer_id);
CREATE INDEX IF NOT EXISTS idx_expenses_customer_id ON public.expenses (customer_id);

-- Backfill: only where the name resolves to exactly one customer in the same
-- business (or, for legacy rows with no business_id on the record, the same
-- owner). Ambiguous name matches are left NULL; the app keeps the name fallback.
WITH unique_customer_name AS (
  SELECT business_id, lower(btrim(name)) AS name_key, min(id) AS customer_id, count(*) AS n
  FROM public.customers
  GROUP BY business_id, lower(btrim(name))
  HAVING count(*) = 1
)
UPDATE public.invoices AS t
SET customer_id = c.customer_id
FROM unique_customer_name AS c
WHERE t.customer_id IS NULL
  AND t.business_id = c.business_id
  AND lower(btrim(COALESCE(t.customer, ''))) = c.name_key;

WITH unique_customer_name AS (
  SELECT business_id, lower(btrim(name)) AS name_key, min(id) AS customer_id, count(*) AS n
  FROM public.customers
  GROUP BY business_id, lower(btrim(name))
  HAVING count(*) = 1
)
UPDATE public.service_income AS t
SET customer_id = c.customer_id
FROM unique_customer_name AS c
WHERE t.customer_id IS NULL
  AND t.business_id = c.business_id
  AND lower(btrim(COALESCE(t.client_name, ''))) = c.name_key;

WITH unique_customer_name AS (
  SELECT business_id, lower(btrim(name)) AS name_key, min(id) AS customer_id, count(*) AS n
  FROM public.customers
  GROUP BY business_id, lower(btrim(name))
  HAVING count(*) = 1
)
UPDATE public.recurring_income AS t
SET customer_id = c.customer_id
FROM unique_customer_name AS c
WHERE t.customer_id IS NULL
  AND t.business_id = c.business_id
  AND lower(btrim(COALESCE(t.client_name, ''))) = c.name_key;

WITH unique_customer_name AS (
  SELECT business_id, lower(btrim(name)) AS name_key, min(id) AS customer_id, count(*) AS n
  FROM public.customers
  GROUP BY business_id, lower(btrim(name))
  HAVING count(*) = 1
)
UPDATE public.expenses AS t
SET customer_id = c.customer_id
FROM unique_customer_name AS c
WHERE t.customer_id IS NULL
  AND t.business_id = c.business_id
  AND lower(btrim(COALESCE(t.client_name, ''))) = c.name_key;

-- Legacy rows (no business_id match possible) fall back to owner + unique name.
WITH unique_owner_name AS (
  SELECT user_id, lower(btrim(name)) AS name_key, min(id) AS customer_id
  FROM public.customers
  WHERE user_id IS NOT NULL
  GROUP BY user_id, lower(btrim(name))
  HAVING count(*) = 1
)
UPDATE public.invoices AS t
SET customer_id = c.customer_id
FROM unique_owner_name AS c
WHERE t.customer_id IS NULL
  AND t.user_id = c.user_id
  AND lower(btrim(COALESCE(t.customer, ''))) = c.name_key;

WITH unique_owner_name AS (
  SELECT user_id, lower(btrim(name)) AS name_key, min(id) AS customer_id
  FROM public.customers
  WHERE user_id IS NOT NULL
  GROUP BY user_id, lower(btrim(name))
  HAVING count(*) = 1
)
UPDATE public.service_income AS t
SET customer_id = c.customer_id
FROM unique_owner_name AS c
WHERE t.customer_id IS NULL
  AND t.user_id = c.user_id
  AND lower(btrim(COALESCE(t.client_name, ''))) = c.name_key;

WITH unique_owner_name AS (
  SELECT user_id, lower(btrim(name)) AS name_key, min(id) AS customer_id
  FROM public.customers
  WHERE user_id IS NOT NULL
  GROUP BY user_id, lower(btrim(name))
  HAVING count(*) = 1
)
UPDATE public.recurring_income AS t
SET customer_id = c.customer_id
FROM unique_owner_name AS c
WHERE t.customer_id IS NULL
  AND t.user_id = c.user_id
  AND lower(btrim(COALESCE(t.client_name, ''))) = c.name_key;

WITH unique_owner_name AS (
  SELECT user_id, lower(btrim(name)) AS name_key, min(id) AS customer_id
  FROM public.customers
  WHERE user_id IS NOT NULL
  GROUP BY user_id, lower(btrim(name))
  HAVING count(*) = 1
)
UPDATE public.expenses AS t
SET customer_id = c.customer_id
FROM unique_owner_name AS c
WHERE t.customer_id IS NULL
  AND t.user_id = c.user_id
  AND lower(btrim(COALESCE(t.client_name, ''))) = c.name_key;


-- Block duplicate customer names / phone numbers within a business (case/space
-- insensitive). Empty phones are not constrained. Checked before this migration:
-- no existing duplicates in production.
CREATE UNIQUE INDEX IF NOT EXISTS customers_business_name_unique
  ON public.customers (business_id, lower(btrim(name)));

CREATE UNIQUE INDEX IF NOT EXISTS customers_business_phone_unique
  ON public.customers (business_id, regexp_replace(phone, '[^0-9+]', '', 'g'))
  WHERE phone IS NOT NULL AND btrim(phone) <> '';
