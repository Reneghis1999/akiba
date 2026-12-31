"""PostgreSQL itself refuses to change or delete a recorded transaction.

The model already refuses both, but raw SQL and ``psql`` bypass the model.
"""

from django.db import migrations

FORWARD = """
CREATE FUNCTION akiba_transaction_is_immutable() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'Les transactions AKIBA sont immuables (% refusé).', TG_OP
        USING ERRCODE = 'integrity_constraint_violation';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER transaction_immutable
    BEFORE UPDATE OR DELETE ON transactions_transaction
    FOR EACH ROW EXECUTE FUNCTION akiba_transaction_is_immutable();
"""

REVERSE = """
DROP TRIGGER IF EXISTS transaction_immutable ON transactions_transaction;
DROP FUNCTION IF EXISTS akiba_transaction_is_immutable();
"""


class Migration(migrations.Migration):
    dependencies = [("transactions", "0002_initial")]

    operations = [migrations.RunSQL(FORWARD, REVERSE)]
