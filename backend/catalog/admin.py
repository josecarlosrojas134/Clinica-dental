from django.contrib import admin

from .models import Treatment


@admin.register(Treatment)
class TreatmentAdmin(admin.ModelAdmin):
    list_display = ["code", "name", "category", "price", "duration_minutes", "is_active"]
    list_filter = ["category", "is_active"]
    search_fields = ["code", "name", "description"]
    list_editable = ["price", "is_active"]
