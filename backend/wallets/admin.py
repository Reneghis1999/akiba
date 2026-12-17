from django.contrib import admin

from .models import Wallet


@admin.register(Wallet)
class WalletAdmin(admin.ModelAdmin):
    list_display = ["client", "balance", "updated_at"]
    search_fields = ["client__first_name", "client__last_name", "client__phone_number"]
    readonly_fields = ["id", "client", "balance", "created_at", "updated_at"]
    list_select_related = ["client"]

    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False
