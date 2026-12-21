-- Customer rename must keep the records attached to that customer.
--
-- In services mode the link is denormalised: service_income.client_name,
-- recurring_income.client_name, invoices.customer and expenses.client_name hold
-- the display name, and CustomerDetail / ServiceReporting match on that text.
-- Renaming a row in public.customers therefore left every payment, invoice and
-- expense under the old name, so the customer's detail screen looked empty even
-- though nothing had been deleted.
--
-- Rewriting the references in an AFTER UPDATE trigger keeps the rename and the
-- child updates in one transaction: if any child update is refused by RLS the
-- customer rename rolls back too. The match is case- and whitespace-insensitive
-- because that is how the UI matches them. Tenant scope comes from the customer
-- row's business_id, with the legacy user_id shape kept for old rows.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.sync_customer_rename_to_records()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  old_name TEXT := lower(btrim(COALESCE(OLD.name, '')));
  new_name TEXT := lower(btrim(COALESCE(NEW.name, '')));
BEGIN
  IF old_name = '' OR old_name = new_name THEN
    RETURN NEW;
  END IF;

  UPDATE public.service_income AS t
     SET client_name = NEW.name
   WHERE lower(btrim(COALESCE(t.client_name, ''))) = old_name
     AND (
       (OLD.business_id IS NOT NULL AND t.business_id = OLD.business_id)
       OR (t.business_id IS NULL AND OLD.user_id IS NOT NULL AND t.user_id = OLD.user_id)
     );

  UPDATE public.recurring_income AS t
     SET client_name = NEW.name
   WHERE lower(btrim(COALESCE(t.client_name, ''))) = old_name
     AND (
       (OLD.business_id IS NOT NULL AND t.business_id = OLD.business_id)
       OR (t.business_id IS NULL AND OLD.user_id IS NOT NULL AND t.user_id = OLD.user_id)
     );

  UPDATE public.invoices AS t
     SET customer = NEW.name
   WHERE lower(btrim(COALESCE(t.customer, ''))) = old_name
     AND (
       (OLD.business_id IS NOT NULL AND t.business_id = OLD.business_id)
       OR (t.business_id IS NULL AND OLD.user_id IS NOT NULL AND t.user_id = OLD.user_id)
     );

  UPDATE public.expenses AS t
     SET client_name = NEW.name
   WHERE lower(btrim(COALESCE(t.client_name, ''))) = old_name
     AND (
       (OLD.business_id IS NOT NULL AND t.business_id = OLD.business_id)
       OR (t.business_id IS NULL AND OLD.user_id IS NOT NULL AND t.user_id = OLD.user_id)
     );

  RETURN NEW;
END;
$$;

-- Trigger functions need no runtime EXECUTE privilege, and the default ACL on
-- new functions is postgres + service_role only. Keep it that way: a signed-in
-- user must not be able to call this directly and rewrite other people's rows.
REVOKE ALL ON FUNCTION public.sync_customer_rename_to_records() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_sync_customer_rename ON public.customers;
CREATE TRIGGER trg_sync_customer_rename
  AFTER UPDATE OF name ON public.customers
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_customer_rename_to_records();
