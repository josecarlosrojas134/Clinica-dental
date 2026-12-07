from rest_framework import filters, viewsets

from .models import Patient
from .serializers import PatientSerializer


class PatientViewSet(viewsets.ModelViewSet):
    serializer_class = PatientSerializer
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ["first_name", "last_name", "document_number", "phone", "email"]
    ordering_fields = ["last_name", "created_at"]
    ordering = ["last_name", "first_name"]

    def get_queryset(self):
        return Patient.objects.select_related("clinic").all()
