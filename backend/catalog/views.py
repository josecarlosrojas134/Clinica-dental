from rest_framework import filters, viewsets

from .models import Treatment
from .serializers import TreatmentSerializer


class TreatmentViewSet(viewsets.ModelViewSet):
    serializer_class = TreatmentSerializer
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ["code", "name", "description", "technique"]
    ordering_fields = ["code", "name", "price"]
    ordering = ["code"]

    def get_queryset(self):
        queryset = Treatment.objects.filter(is_active=True)
        category = self.request.query_params.get("category")
        if category and category != "ALL":
            queryset = queryset.filter(category=category)
        return queryset
