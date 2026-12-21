from rest_framework import filters, viewsets

from accounts.models import Clinic
from accounts.scoping import user_clinic_id

from .models import Patient
from .serializers import PatientSerializer


class PatientViewSet(viewsets.ModelViewSet):
    serializer_class = PatientSerializer
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ["first_name", "last_name", "document_number", "phone", "email"]
    ordering_fields = ["last_name", "created_at"]
    ordering = ["last_name", "first_name"]

    def get_queryset(self):
        queryset = Patient.objects.select_related("clinic").all()

        clinic_id = user_clinic_id(self.request.user)
        if clinic_id is not None:
            queryset = queryset.filter(clinic_id=clinic_id)

        is_active = self.request.query_params.get("is_active")
        if is_active in {"true", "1"}:
            queryset = queryset.filter(is_active=True)
        elif is_active in {"false", "0"}:
            queryset = queryset.filter(is_active=False)

        return queryset

    def perform_create(self, serializer):
        if serializer.validated_data.get("clinic"):
            serializer.save()
            return

        professional = getattr(self.request.user, "professional", None)
        clinic = getattr(professional, "clinic", None)
        if clinic is None:
            clinic = Clinic.objects.filter(is_active=True).order_by("id").first()
        serializer.save(clinic=clinic)
