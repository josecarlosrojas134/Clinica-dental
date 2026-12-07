from pathlib import Path

from django.db.models import Count
from rest_framework import filters, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from .models import Radiograph
from .serializers import RadiographSerializer


class RadiographViewSet(viewsets.ModelViewSet):
    serializer_class = RadiographSerializer
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = [
        "title",
        "tooth",
        "notes",
        "findings",
        "patient__first_name",
        "patient__last_name",
        "patient__document_number",
    ]
    ordering_fields = ["taken_at", "created_at", "title", "study_type"]
    ordering = ["-taken_at", "-created_at"]

    def get_queryset(self):
        queryset = Radiograph.objects.select_related("patient", "clinic", "uploaded_by").all()
        patient = self.request.query_params.get("patient")
        if patient:
            queryset = queryset.filter(patient_id=patient)
        study_type = self.request.query_params.get("study_type")
        if study_type:
            queryset = queryset.filter(study_type=study_type)
        tooth = self.request.query_params.get("tooth")
        if tooth:
            queryset = queryset.filter(tooth=tooth)
        return queryset

    def perform_create(self, serializer):
        patient = serializer.validated_data["patient"]
        uploaded_file = serializer.validated_data.get("file")
        serializer.save(
            clinic=patient.clinic,
            uploaded_by=self.request.user,
            mime_type=getattr(uploaded_file, "content_type", "") or "",
            file_size=getattr(uploaded_file, "size", 0) or 0,
            original_name=Path(uploaded_file.name).name if uploaded_file else "",
        )

    def perform_update(self, serializer):
        patient = serializer.validated_data.get("patient", serializer.instance.patient)
        extra = {"clinic": patient.clinic}
        uploaded_file = serializer.validated_data.get("file")
        if uploaded_file:
            old_file = serializer.instance.file
            if old_file and old_file.name != uploaded_file.name:
                old_file.delete(save=False)
            extra.update(
                mime_type=getattr(uploaded_file, "content_type", "") or "",
                file_size=getattr(uploaded_file, "size", 0) or 0,
                original_name=Path(uploaded_file.name).name,
            )
        serializer.save(**extra)

    def perform_destroy(self, instance):
        if instance.file:
            instance.file.delete(save=False)
        instance.delete()

    @action(detail=False, methods=["get"], url_path="stats")
    def stats(self, request):
        queryset = self.get_queryset()
        by_type = {
            row["study_type"]: row["total"]
            for row in queryset.values("study_type").annotate(total=Count("id"))
        }
        latest = queryset.first()
        return Response(
            {
                "total": queryset.count(),
                "patients": queryset.values("patient_id").distinct().count(),
                "by_type": by_type,
                "latest": RadiographSerializer(latest, context={"request": request}).data if latest else None,
            },
            status=status.HTTP_200_OK,
        )
