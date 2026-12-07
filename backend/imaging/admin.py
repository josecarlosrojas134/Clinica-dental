from django.contrib import admin

from .models import Radiograph


@admin.register(Radiograph)
class RadiographAdmin(admin.ModelAdmin):
    list_display = ["title", "patient", "study_type", "tooth", "taken_at", "uploaded_by", "created_at"]
    list_filter = ["study_type", "clinic", "taken_at", "is_demo"]
    search_fields = ["title", "patient__first_name", "patient__last_name", "patient__document_number", "tooth"]
    date_hierarchy = "taken_at"
    readonly_fields = ["created_at", "updated_at", "file_size", "mime_type", "original_name"]
    autocomplete_fields = ["patient"]
