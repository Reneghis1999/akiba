"""PostgreSQL itself refuses half a transfer.

Checked when the database transaction commits: by then each side must have its
mirror, with the same reference and amount and the two wallets swapped.
"""

from django.db import migrations

FORWARD = """
CREATE FUNCTION akiba_transfer_has_both_sides() RETURNS trigger AS $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM transactions_transaction other
        WHERE other.reference = NEW.reference
          AND other.amount = NEW.amount
          AND other.wallet_id = NEW.counterparty_wallet_id
          AND other.counterparty_wallet_id = NEW.wallet_id
          AND other.transaction_type = CASE NEW.transaction_type
              WHEN 'TRANSFER_OUT' THEN 'TRANSFER_IN' ELSE 'TRANSFER_OUT' END
    ) THEN
        RAISE EXCEPTION 'Transfert AKIBA incomplet : % n''a qu''un seul côté.', NEW.reference
            USING ERRCODE = 'integrity_constraint_violation';
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE CONSTRAINT TRIGGER transfer_has_both_sides
    AFTER INSERT ON transactions_transaction
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW WHEN (NEW.transaction_type IN ('TRANSFER_OUT', 'TRANSFER_IN'))
    EXECUTE FUNCTION akiba_transfer_has_both_sides();
"""

REVERSE = """
DROP TRIGGER IF EXISTS transfer_has_both_sides ON transactions_transaction;
DROP FUNCTION IF EXISTS akiba_transfer_has_both_sides();
"""


class Migration(migrations.Migration):
    dependencies = [("transactions", "0004_transfers")]

    operations = [migrations.RunSQL(FORWARD, REVERSE)]
