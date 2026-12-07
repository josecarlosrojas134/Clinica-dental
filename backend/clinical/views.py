import os
import tempfile
from pathlib import Path

from django.utils import timezone
from rest_framework import filters, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.response import Response

from .models import ClinicalNote
from .serializers import (
    ClinicalNoteCreateSerializer,
    ClinicalNoteSerializer,
    ClinicalNoteUpdateSerializer,
    DictateClinicalNoteSerializer,
)
from .transcription import TranscriptionError, transcribe_audio


class ClinicalNoteViewSet(viewsets.ModelViewSet):
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = [
        "title",
        "text",
        "patient__first_name",
        "patient__last_name",
        "patient__document_number",
        "budget__code",
        "author__full_name",
    ]
    ordering_fields = ["created_at", "updated_at"]
    ordering = ["-created_at", "-id"]

    def get_queryset(self):
        queryset = ClinicalNote.objects.select_related(
            "patient", "budget", "author", "clinic"
        ).all()

        patient = self.request.query_params.get("patient")
        if patient:
            queryset = queryset.filter(patient_id=patient)

        budget = self.request.query_params.get("budget")
        if budget:
            queryset = queryset.filter(budget_id=budget)

        source = self.request.query_params.get("source")
        if source:
            queryset = queryset.filter(source=source)

        return queryset

    def get_serializer_class(self):
        return ClinicalNoteSerializer

    def create(self, request, *args, **kwargs):
        payload = ClinicalNoteCreateSerializer(data=request.data)
        payload.is_valid(raise_exception=True)
        patient = payload.validated_data["patient"]
        title = (payload.validated_data.get("title") or "").strip()
        if not title:
            title = f"Nota clínica · {timezone.localtime():%d/%m/%Y %H:%M}"
        note = payload.save(
            clinic=patient.clinic,
            author=request.user,
            title=title,
            source=ClinicalNote.Source.MANUAL,
        )
        return Response(
            ClinicalNoteSerializer(note, context=self.get_serializer_context()).data,
            status=status.HTTP_201_CREATED,
        )

    def update(self, request, *args, **kwargs):
        note = self.get_object()
        payload = ClinicalNoteUpdateSerializer(
            note, data=request.data, partial=kwargs.pop("partial", False)
        )
        payload.is_valid(raise_exception=True)
        payload.save()
        return Response(
            ClinicalNoteSerializer(note, context=self.get_serializer_context()).data
        )

    def perform_destroy(self, instance):
        audio = instance.audio
        instance.delete()
        if audio:
            audio.delete(save=False)

    @action(
        detail=False,
        methods=["post"],
        url_path="dictate",
        parser_classes=[MultiPartParser, FormParser],
    )
    def dictate(self, request):
        payload = DictateClinicalNoteSerializer(data=request.data)
        payload.is_valid(raise_exception=True)
        data = payload.validated_data

        audio = data["audio"]
        suffix = Path(audio.name).suffix.lower() or ".webm"
        tmp_path = None

        try:
            with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
                for chunk in audio.chunks():
                    tmp.write(chunk)
                tmp_path = tmp.name

            audio.seek(0)
            text, _language, duration = transcribe_audio(tmp_path)
        except TranscriptionError as exc:
            raise ValidationError({"audio": str(exc)}) from exc
        finally:
            if tmp_path:
                try:
                    os.unlink(tmp_path)
                except OSError:
                    pass

        text = " ".join(text.split()).strip()
        if not text:
            raise ValidationError(
                {
                    "audio": (
                        "No se detectó voz en la grabación. "
                        "Acércate al micrófono e intenta nuevamente."
                    )
                }
            )

        patient = data["patient"]
        budget = data.get("budget")
        title = (data.get("title") or "").strip()
        if not title:
            title = f"Nota de voz · {timezone.localtime():%d/%m/%Y %H:%M}"

        note = ClinicalNote.objects.create(
            clinic=patient.clinic,
            patient=patient,
            budget=budget,
            author=request.user,
            title=title,
            text=text,
            source=ClinicalNote.Source.VOICE,
            audio=audio,
            audio_duration=round(duration, 1),
        )

        return Response(
            ClinicalNoteSerializer(note, context=self.get_serializer_context()).data,
            status=status.HTTP_201_CREATED,
        )
