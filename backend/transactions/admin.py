from django.contrib import admin

from .models import Transaction


@admin.register(Transaction)
class TransactionAdmin(admin.ModelAdmin):
    list_display = ["reference", "transaction_type", "amount", "balance_before", "balance_after", "counterparty_wallet", "performed_by", "created_at"]
    list_filter = ["transaction_type"]
    search_fields = ["reference", "wallet__client__last_name", "wallet__client__phone_number"]
    list_select_related = ["wallet__client", "counterparty_wallet__client", "performed_by"]

    def get_readonly_fields(self, request, obj=None):
        return [f.name for f in self.model._meta.fields]

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False
