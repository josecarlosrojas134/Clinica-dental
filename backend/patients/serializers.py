from rest_framework import serializers

from accounts.models import Clinic

from .models import Patient


class PatientSerializer(serializers.ModelSerializer):
    clinic = serializers.PrimaryKeyRelatedField(
        queryset=Clinic.objects.filter(is_active=True), required=False
    )
    full_name = serializers.ReadOnlyField()
    initials = serializers.ReadOnlyField()
    age = serializers.ReadOnlyField()
    document_type_display = serializers.CharField(source="get_document_type_display", read_only=True)

    class Meta:
        model = Patient
        # La unicidad se valida en validate() para comparar el documento sin
        # distinguir mayúsculas y permitir omitir `clinic` al crear.
        validators = []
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

    def validate_document_number(self, value):
        value = (value or "").strip()
        if not value:
            raise serializers.ValidationError("El documento de identidad es obligatorio.")
        return value

    def validate_insurance_discount_percent(self, value):
        if value < 0 or value > 100:
            raise serializers.ValidationError("El descuento del convenio debe estar entre 0 y 100.")
        return value

    def validate(self, attrs):
        instance = self.instance
        clinic = attrs.get("clinic") or (instance.clinic if instance else None)
        if clinic is None:
            clinic = Clinic.objects.filter(is_active=True).order_by("id").first()

        document_type = attrs.get(
            "document_type", getattr(instance, "document_type", Patient.DocumentType.CI)
        )
        document_number = attrs.get(
            "document_number", getattr(instance, "document_number", "")
        )

        if clinic and document_number:
            duplicates = Patient.objects.filter(
                clinic=clinic,
                document_type=document_type,
                document_number__iexact=document_number,
            )
            if instance:
                duplicates = duplicates.exclude(pk=instance.pk)
            if duplicates.exists():
                raise serializers.ValidationError(
                    {
                        "document_number": (
                            "Ya existe un paciente con ese documento en esta clínica."
                        )
                    }
                )

        return attrs
