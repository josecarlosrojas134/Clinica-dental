from django.contrib import admin

from .models import ClinicalNote


@admin.register(ClinicalNote)
class ClinicalNoteAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "patient",
        "budget",
        "source",
        "title",
        "author",
        "created_at",
    )
    list_filter = ("source", "is_demo", "created_at")
    search_fields = (
        "patient__first_name",
        "patient__last_name",
        "patient__document_number",
        "title",
        "text",
    )
    readonly_fields = ("created_at", "updated_at")
