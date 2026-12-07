from rest_framework import serializers

from .models import Patient


class PatientSerializer(serializers.ModelSerializer):
    full_name = serializers.ReadOnlyField()
    initials = serializers.ReadOnlyField()
    age = serializers.ReadOnlyField()
    document_type_display = serializers.CharField(source="get_document_type_display", read_only=True)

    class Meta:
        model = Patient
        fields = [
            "id",
            "clinic",
            "first_name",
            "last_name",
            "full_name",
            "initials",
            "document_type",
            "document_type_display",
            "document_number",
            "birth_date",
            "age",
            "phone",
            "email",
            "address",
            "city",
            "insurance_provider",
            "insurance_discount_percent",
            "allergies",
            "medical_notes",
            "is_active",
        ]
