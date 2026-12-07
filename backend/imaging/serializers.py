from pathlib import Path

from rest_framework import serializers

from patients.models import Patient

from .models import Radiograph

ALLOWED_EXTENSIONS = {"jpg", "jpeg", "png", "webp", "pdf"}
MAX_FILE_SIZE = 20 * 1024 * 1024


class RadiographSerializer(serializers.ModelSerializer):
    patient_name = serializers.CharField(source="patient.full_name", read_only=True)
    patient_document = serializers.CharField(source="patient.document_number", read_only=True)
    study_type_display = serializers.CharField(source="get_study_type_display", read_only=True)
    tooth_display = serializers.CharField(read_only=True)
    uploaded_by_name = serializers.SerializerMethodField()
    file = serializers.FileField(write_only=True, required=False)
    file_url = serializers.SerializerMethodField()
    file_name = serializers.SerializerMethodField()
    file_size_display = serializers.CharField(read_only=True)
    is_image = serializers.BooleanField(read_only=True)

    class Meta:
        model = Radiograph
        fields = [
            "id",
            "patient",
            "patient_name",
            "patient_document",
            "title",
            "study_type",
            "study_type_display",
            "tooth",
            "tooth_display",
            "taken_at",
            "file",
            "file_url",
            "file_name",
            "file_size",
            "file_size_display",
            "mime_type",
            "is_image",
            "notes",
            "findings",
            "uploaded_by",
            "uploaded_by_name",
            "is_demo",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "file_size",
            "mime_type",
            "uploaded_by",
            "is_demo",
            "created_at",
            "updated_at",
        ]

    def get_uploaded_by_name(self, obj):
        return obj.uploaded_by.full_name if obj.uploaded_by else "Sistema"

    def get_file_url(self, obj):
        if not obj.file:
            return None
        request = self.context.get("request")
        url = obj.file.url
        return request.build_absolute_uri(url) if request else url

    def get_file_name(self, obj):
        return obj.original_name or Path(obj.file.name).name if obj.file else ""

    def validate_file(self, value):
        if value.size > MAX_FILE_SIZE:
            raise serializers.ValidationError("El archivo supera el límite de 20 MB.")
        extension = Path(value.name).suffix.lower().lstrip(".")
        if extension not in ALLOWED_EXTENSIONS:
            raise serializers.ValidationError("Formato no permitido. Usa JPG, PNG, WEBP o PDF.")
        return value

    def validate_tooth(self, value):
        value = (value or "GEN").strip().upper()
        if value == "GEN":
            return value
        if not value.isdigit() or not 11 <= int(value) <= 48:
            raise serializers.ValidationError("Usa una pieza FDI entre 11 y 48, o GEN para general.")
        return value

    def validate(self, attrs):
        if not self.instance and not attrs.get("file"):
            raise serializers.ValidationError({"file": "Adjunta una radiografía o documento."})
        return attrs

    def validate_patient(self, value):
        if not value.is_active:
            raise serializers.ValidationError("El paciente está inactivo.")
        return value
