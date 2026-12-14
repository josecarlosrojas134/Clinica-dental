from django.contrib import admin

from .models import Appointment


@admin.register(Appointment)
class AppointmentAdmin(admin.ModelAdmin):
    list_display = ["start_at", "patient", "professional", "treatment", "duration_minutes", "status"]
    list_filter = ["status", "clinic", "professional", "is_demo"]
    search_fields = ["patient__first_name", "patient__last_name", "patient__document_number", "notes"]
    date_hierarchy = "start_at"
    autocomplete_fields = ["patient", "treatment", "budget"]
    list_select_related = ["patient", "professional__user", "treatment"]
    ordering = ["-start_at"]
