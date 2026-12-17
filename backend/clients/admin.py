from django.contrib import admin

from .models import Client


@admin.register(Client)
class ClientAdmin(admin.ModelAdmin):
    list_display = ["last_name", "first_name", "phone_number", "identity_document_number", "is_active", "created_by", "created_at"]
    list_filter = ["is_active", "gender", "identity_document_type"]
    search_fields = ["first_name", "last_name", "phone_number", "email", "identity_document_number"]
    readonly_fields = ["id", "created_by", "created_at", "updated_at"]
    list_select_related = ["created_by"]

    def has_delete_permission(self, request, obj=None):
        return False
