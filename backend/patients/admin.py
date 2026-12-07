from django.contrib import admin

from .models import Patient


@admin.register(Patient)
class PatientAdmin(admin.ModelAdmin):
    list_display = ["full_name", "document_number", "phone", "insurance_provider", "is_active"]
    list_filter = ["clinic", "document_type", "is_active", "insurance_provider"]
    search_fields = ["first_name", "last_name", "document_number", "phone", "email"]
    readonly_fields = ["created_at", "updated_at"]
