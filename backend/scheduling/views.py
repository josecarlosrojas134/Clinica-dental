from rest_framework import filters, viewsets

from .models import Appointment
from .serializers import AppointmentSerializer


class AppointmentViewSet(viewsets.ModelViewSet):
    serializer_class = AppointmentSerializer
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = [
        "patient__first_name",
        "patient__last_name",
        "patient__document_number",
        "treatment__name",
        "notes",
    ]
    ordering_fields = ["start_at", "created_at", "updated_at"]
    ordering = ["start_at", "id"]

    def get_queryset(self):
        queryset = Appointment.objects.select_related(
            "patient", "professional__user", "treatment", "created_by", "clinic"
        )
        params = self.request.query_params

        date = params.get("date")
        if date:
            queryset = queryset.filter(start_at__date=date)

        start = params.get("start")
        if start:
            queryset = queryset.filter(start_at__date__gte=start)

        end = params.get("end")
        if end:
            queryset = queryset.filter(start_at__date__lte=end)

        patient = params.get("patient")
        if patient:
            queryset = queryset.filter(patient_id=patient)

        professional = params.get("professional")
        if professional:
            queryset = queryset.filter(professional_id=professional)

        status_param = params.get("status")
        if status_param:
            queryset = queryset.filter(status=status_param)

        return queryset

    def perform_create(self, serializer):
        patient = serializer.validated_data["patient"]
        serializer.save(clinic=patient.clinic, created_by=self.request.user)
