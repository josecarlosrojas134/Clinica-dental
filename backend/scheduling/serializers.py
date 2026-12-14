from datetime import timedelta

from django.utils import timezone
from rest_framework import serializers

from .models import Appointment

CLOSED_STATUSES = (Appointment.Status.CANCELLED, Appointment.Status.NO_SHOW)
MAX_DURATION_MINUTES = 480


class AppointmentSerializer(serializers.ModelSerializer):
    patient_name = serializers.CharField(source="patient.full_name", read_only=True)
    patient_document = serializers.CharField(source="patient.document_number", read_only=True)
    patient_phone = serializers.CharField(source="patient.phone", read_only=True)
    professional_name = serializers.SerializerMethodField()
    professional_color = serializers.SerializerMethodField()
    treatment_name = serializers.SerializerMethodField()
    created_by_name = serializers.SerializerMethodField()
    status_display = serializers.CharField(source="get_status_display", read_only=True)
    end_at = serializers.DateTimeField(read_only=True)

    class Meta:
        model = Appointment
        fields = [
            "id",
            "clinic",
            "patient",
            "patient_name",
            "patient_document",
            "patient_phone",
            "professional",
            "professional_name",
            "professional_color",
            "treatment",
            "treatment_name",
            "budget",
            "start_at",
            "end_at",
            "duration_minutes",
            "status",
            "status_display",
            "notes",
            "created_by",
            "created_by_name",
            "is_demo",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["clinic", "created_by", "is_demo", "created_at", "updated_at"]

    def get_professional_name(self, obj):
        return obj.professional.user.full_name if obj.professional else None

    def get_professional_color(self, obj):
        return obj.professional.color if obj.professional else "#00685f"

    def get_treatment_name(self, obj):
        return obj.treatment.name if obj.treatment else None

    def get_created_by_name(self, obj):
        return obj.created_by.full_name if obj.created_by else None

    def validate_duration_minutes(self, value):
        if value < 5 or value > MAX_DURATION_MINUTES:
            raise serializers.ValidationError(
                f"La duración debe estar entre 5 y {MAX_DURATION_MINUTES} minutos."
            )
        return value

    def validate_patient(self, value):
        if not value.is_active:
            raise serializers.ValidationError("El paciente está inactivo.")
        return value

    def validate(self, attrs):
        instance = self.instance
        start = attrs.get("start_at") or getattr(instance, "start_at", None)
        if not start:
            return attrs

        duration = attrs.get("duration_minutes", getattr(instance, "duration_minutes", 30))
        status_value = attrs.get("status", getattr(instance, "status", Appointment.Status.SCHEDULED))
        professional = attrs.get("professional", getattr(instance, "professional", None))
        patient = attrs.get("patient", getattr(instance, "patient", None))

        if status_value in CLOSED_STATUSES:
            return attrs

        end = start + timedelta(minutes=duration)
        candidates = (
            Appointment.objects.filter(
                start_at__lt=end,
                start_at__gt=start - timedelta(minutes=MAX_DURATION_MINUTES),
            )
            .exclude(status__in=CLOSED_STATUSES)
            .select_related("patient", "professional__user")
        )
        if instance:
            candidates = candidates.exclude(pk=instance.pk)

        if professional:
            conflict = next(
                (
                    other
                    for other in candidates
                    if other.professional_id == professional.id
                    and other.start_at < end
                    and other.end_at > start
                ),
                None,
            )
            if conflict:
                start_local = timezone.localtime(conflict.start_at)
                end_local = timezone.localtime(conflict.end_at)
                raise serializers.ValidationError(
                    {
                        "start_at": (
                            f"{conflict.professional.user.full_name} ya tiene una cita "
                            f"de {start_local:%H:%M} a {end_local:%H:%M} "
                            f"con {conflict.patient.full_name}."
                        )
                    }
                )

        if patient:
            conflict = next(
                (
                    other
                    for other in candidates
                    if other.patient_id == patient.id
                    and other.start_at < end
                    and other.end_at > start
                ),
                None,
            )
            if conflict:
                start_local = timezone.localtime(conflict.start_at)
                end_local = timezone.localtime(conflict.end_at)
                raise serializers.ValidationError(
                    {
                        "start_at": (
                            f"{patient.full_name} ya tiene una cita "
                            f"de {start_local:%H:%M} a {end_local:%H:%M}."
                        )
                    }
                )

        return attrs
