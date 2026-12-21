import mimetypes
import os
import tempfile
from pathlib import Path

from django.http import FileResponse, Http404
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import filters, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import SAFE_METHODS, BasePermission, IsAuthenticated
from rest_framework.response import Response

from accounts.models import Clinic
from accounts.scoping import is_admin, is_clinical_editor, user_clinic_id

from .consent_defaults import render_consent_body
from .models import ClinicalNote, ConsentTemplate, MedicalHistory, PatientConsent
from .serializers import (
    ClinicalNoteCreateSerializer,
    ClinicalNoteSerializer,
    ClinicalNoteUpdateSerializer,
    ConsentTemplateSerializer,
    DictateClinicalNoteSerializer,
    MedicalHistorySerializer,
    PatientConsentAttachDocumentSerializer,
    PatientConsentCreateSerializer,
    PatientConsentSerializer,
    PatientConsentSignSerializer,
    PatientConsentUpdateSerializer,
    PatientConsentVoidSerializer,
)
from .transcription import TranscriptionError, transcribe_audio


class ClinicalAccessPermission(BasePermission):
    """Lectura para el personal autenticado de la clínica; escritura solo odontólogo/admin."""

    def has_permission(self, request, view):
        if not (request.user and request.user.is_authenticated):
            return False
        if request.method in SAFE_METHODS:
            return True
        return is_clinical_editor(request.user)


class AdminOnlyWritePermission(BasePermission):
    """Plantillas: lectura para el personal; creación/edición solo administración."""

    def has_permission(self, request, view):
        if not (request.user and request.user.is_authenticated):
            return False
        if request.method in SAFE_METHODS:
            return True
        return is_admin(request.user)


def _scoped_queryset(queryset, request, field="clinic_id"):
    clinic_id = user_clinic_id(request.user)
    if clinic_id is not None:
        return queryset.filter(**{field: clinic_id})
    return queryset


class ClinicalNoteViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated, ClinicalAccessPermission]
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
        queryset = _scoped_queryset(queryset, self.request)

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

    def _assert_patient_clinic(self, patient):
        clinic_id = user_clinic_id(self.request.user)
        if clinic_id is not None and patient.clinic_id != clinic_id:
            raise PermissionDenied("El paciente pertenece a otra clínica.")

    def create(self, request, *args, **kwargs):
        payload = ClinicalNoteCreateSerializer(data=request.data)
        payload.is_valid(raise_exception=True)
        patient = payload.validated_data["patient"]
        self._assert_patient_clinic(patient)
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
        self._assert_patient_clinic(patient)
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


class MedicalHistoryViewSet(viewsets.ModelViewSet):
    serializer_class = MedicalHistorySerializer
    permission_classes = [IsAuthenticated, ClinicalAccessPermission]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = [
        "patient__first_name",
        "patient__last_name",
        "patient__document_number",
        "chief_complaint",
    ]
    ordering_fields = ["updated_at", "created_at"]
    ordering = ["-updated_at", "-id"]

    def get_queryset(self):
        queryset = MedicalHistory.objects.select_related(
            "patient", "clinic", "created_by", "updated_by"
        ).all()
        queryset = _scoped_queryset(queryset, self.request)
        patient = self.request.query_params.get("patient")
        if patient:
            queryset = queryset.filter(patient_id=patient)
        return queryset

    def perform_create(self, serializer):
        patient = serializer.validated_data["patient"]
        clinic_id = user_clinic_id(self.request.user)
        if clinic_id is not None and patient.clinic_id != clinic_id:
            raise PermissionDenied("No puedes registrar la historia clínica de otra clínica.")
        serializer.save(
            clinic=patient.clinic,
            created_by=self.request.user,
            updated_by=self.request.user,
        )

    def perform_update(self, serializer):
        serializer.save(updated_by=self.request.user)


class ConsentTemplateViewSet(viewsets.ModelViewSet):
    serializer_class = ConsentTemplateSerializer
    permission_classes = [IsAuthenticated, AdminOnlyWritePermission]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ["code", "name", "procedure_type", "title"]
    ordering_fields = ["name", "created_at", "updated_at"]
    ordering = ["name", "version", "id"]

    def get_queryset(self):
        queryset = ConsentTemplate.objects.select_related("clinic", "created_by").all()
        queryset = _scoped_queryset(queryset, self.request)
        is_active = self.request.query_params.get("is_active")
        if is_active in {"true", "1"}:
            queryset = queryset.filter(is_active=True)
        elif is_active in {"false", "0"}:
            queryset = queryset.filter(is_active=False)
        return queryset

    def perform_create(self, serializer):
        clinic_id = user_clinic_id(self.request.user)
        if clinic_id:
            clinic = Clinic.objects.filter(pk=clinic_id).first()
        else:
            clinic = Clinic.objects.filter(is_active=True).order_by("id").first()
        if not clinic:
            raise ValidationError({"clinic": "No hay una clínica activa para registrar la plantilla."})
        serializer.save(clinic=clinic, created_by=self.request.user)


class PatientConsentViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated, ClinicalAccessPermission]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = [
        "title",
        "template_name",
        "patient__first_name",
        "patient__last_name",
        "patient__document_number",
        "signed_by_name",
    ]
    ordering_fields = ["created_at", "signed_at", "updated_at"]
    ordering = ["-created_at", "-id"]

    def get_queryset(self):
        queryset = PatientConsent.objects.select_related(
            "patient",
            "clinic",
            "template",
            "created_by",
            "signed_recorded_by",
            "voided_by",
        ).all()
        queryset = _scoped_queryset(queryset, self.request)
        patient = self.request.query_params.get("patient")
        if patient:
            queryset = queryset.filter(patient_id=patient)
        consent_status = self.request.query_params.get("status")
        if consent_status:
            queryset = queryset.filter(status=consent_status)
        return queryset

    def get_serializer_class(self):
        if self.action == "create":
            return PatientConsentCreateSerializer
        if self.action in {"update", "partial_update"}:
            return PatientConsentUpdateSerializer
        if self.action == "sign":
            return PatientConsentSignSerializer
        if self.action == "attach_document":
            return PatientConsentAttachDocumentSerializer
        if self.action == "void":
            return PatientConsentVoidSerializer
        return PatientConsentSerializer

    def _read_data(self, consent):
        return PatientConsentSerializer(consent, context=self.get_serializer_context()).data

    def create(self, request, *args, **kwargs):
        payload = PatientConsentCreateSerializer(
            data=request.data, context=self.get_serializer_context()
        )
        payload.is_valid(raise_exception=True)
        data = payload.validated_data
        patient = data["patient"]
        template = data["template"]

        clinic_id = user_clinic_id(request.user)
        if clinic_id is not None and patient.clinic_id != clinic_id:
            raise PermissionDenied("El paciente pertenece a otra clínica.")
        if template.clinic_id != patient.clinic_id:
            raise ValidationError(
                {"template": "La plantilla no pertenece a la clínica del paciente."}
            )

        professional = getattr(request.user, "professional", None)
        professional_name = request.user.full_name if professional else ""
        consent = PatientConsent.objects.create(
            clinic=patient.clinic,
            patient=patient,
            template=template,
            template_code=template.code,
            template_name=template.name,
            title=template.title,
            procedure_type=template.procedure_type,
            body_snapshot=render_consent_body(
                template.body,
                patient,
                template,
                professional_name,
                patient.clinic,
            ),
            version=template.version,
            review_status=template.review_status,
            requires_witness=template.requires_witness,
            status=PatientConsent.Status.PENDING,
            signature_method=PatientConsent.SignatureMethod.NONE,
            signer_relationship=data.get(
                "signer_relationship", PatientConsent.SignerRelationship.SELF
            ),
            signer_document_number=(data.get("signer_document_number") or "").strip(),
            witness_name=(data.get("witness_name") or "").strip(),
            witness_document_number=(data.get("witness_document_number") or "").strip(),
            notes=(data.get("notes") or "").strip(),
            created_by=request.user,
        )
        return Response(self._read_data(consent), status=status.HTTP_201_CREATED)

    def update(self, request, *args, **kwargs):
        consent = self.get_object()
        if consent.status == PatientConsent.Status.VOID:
            raise ValidationError(
                {"detail": "Un consentimiento anulado no puede modificarse."}
            )
        if consent.status == PatientConsent.Status.SIGNED:
            raise ValidationError(
                {
                    "detail": (
                        "Un consentimiento firmado es inmutable. "
                        "Anúlalo y crea uno nuevo si necesitas corregirlo."
                    )
                }
            )
        payload = PatientConsentUpdateSerializer(
            consent, data=request.data, partial=kwargs.pop("partial", False)
        )
        payload.is_valid(raise_exception=True)
        payload.save()
        return Response(self._read_data(consent))

    def destroy(self, request, *args, **kwargs):
        consent = self.get_object()
        if not is_admin(request.user):
            raise PermissionDenied("Solo administración puede eliminar borradores.")
        if consent.status != PatientConsent.Status.PENDING:
            raise ValidationError(
                {
                    "detail": (
                        "Solo se pueden eliminar consentimientos pendientes. "
                        "Los firmados deben conservarse o anularse."
                    )
                }
            )
        files = [consent.signature_image, consent.scanned_document]
        consent.delete()
        for file in files:
            if file:
                file.delete(save=False)
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=["post"], url_path="sign")
    def sign(self, request, pk=None):
        consent = self.get_object()
        if consent.status != PatientConsent.Status.PENDING:
            raise ValidationError(
                {"detail": "Solo se puede firmar un consentimiento pendiente."}
            )
        payload = PatientConsentSignSerializer(
            data=request.data, context={"request": request, "consent": consent}
        )
        payload.is_valid(raise_exception=True)
        data = payload.validated_data
        signature = data.get("signature_image")
        scanned = data.get("scanned_document")

        consent.signed_by_name = data["signed_by_name"]
        consent.signer_relationship = data.get(
            "signer_relationship", PatientConsent.SignerRelationship.SELF
        )
        consent.signer_document_number = (data.get("signer_document_number") or "").strip()
        consent.witness_name = (data.get("witness_name") or "").strip()
        consent.witness_document_number = (data.get("witness_document_number") or "").strip()
        if "notes" in data:
            consent.notes = (data.get("notes") or "").strip()
        consent.signed_at = data.get("signed_at") or timezone.now()
        consent.signed_recorded_by = request.user

        if signature:
            consent.signature_image = signature
        if scanned:
            consent.scanned_document = scanned
            consent.scanned_document_name = Path(scanned.name).name
            consent.scanned_document_size = scanned.size

        consent.signature_method = (
            PatientConsent.SignatureMethod.PAD
            if signature
            else PatientConsent.SignatureMethod.SCAN
        )
        consent.status = PatientConsent.Status.SIGNED
        consent.save()
        return Response(self._read_data(consent))

    @action(
        detail=True,
        methods=["post"],
        url_path="attach-document",
        permission_classes=[IsAuthenticated],
        parser_classes=[MultiPartParser, FormParser],
    )
    def attach_document(self, request, pk=None):
        """Permite a recepción adjuntar un consentimiento firmado en papel y escaneado."""
        consent = self.get_object()
        if consent.status != PatientConsent.Status.PENDING:
            raise ValidationError(
                {
                    "detail": (
                        "Solo se puede adjuntar un escaneo a un consentimiento pendiente. "
                        "Si ya está firmado, anúlalo y registra uno nuevo."
                    )
                }
            )
        payload = PatientConsentAttachDocumentSerializer(
            data=request.data, context={"request": request, "consent": consent}
        )
        payload.is_valid(raise_exception=True)
        data = payload.validated_data
        scanned = data["scanned_document"]

        consent.signed_by_name = data["signed_by_name"]
        consent.signer_relationship = data.get(
            "signer_relationship", PatientConsent.SignerRelationship.SELF
        )
        consent.signer_document_number = (data.get("signer_document_number") or "").strip()
        consent.witness_name = (data.get("witness_name") or "").strip()
        consent.witness_document_number = (data.get("witness_document_number") or "").strip()
        if "notes" in data:
            consent.notes = (data.get("notes") or "").strip()
        consent.signed_at = data.get("signed_at") or timezone.now()
        consent.signed_recorded_by = request.user
        consent.scanned_document = scanned
        consent.scanned_document_name = Path(scanned.name).name
        consent.scanned_document_size = scanned.size
        consent.signature_method = PatientConsent.SignatureMethod.SCAN
        consent.status = PatientConsent.Status.SIGNED
        consent.save()
        return Response(self._read_data(consent))

    @action(detail=True, methods=["post"], url_path="void")
    def void(self, request, pk=None):
        consent = self.get_object()
        if consent.status == PatientConsent.Status.VOID:
            raise ValidationError({"detail": "El consentimiento ya está anulado."})
        payload = PatientConsentVoidSerializer(data=request.data)
        payload.is_valid(raise_exception=True)
        consent.status = PatientConsent.Status.VOID
        consent.voided_at = timezone.now()
        consent.voided_by = request.user
        consent.void_reason = payload.validated_data["reason"]
        consent.save()
        return Response(self._read_data(consent))

    def _file_response(self, file_field, as_download_name=None):
        if not file_field:
            raise Http404("Archivo no encontrado.")
        try:
            file_path = file_field.path
        except (NotImplementedError, ValueError):
            file_path = None
        if not file_path or not os.path.exists(file_path):
            raise Http404("Archivo no encontrado.")
        content_type = mimetypes.guess_type(file_path)[0] or "application/octet-stream"
        response = FileResponse(open(file_path, "rb"), content_type=content_type)
        filename = as_download_name or Path(file_field.name).name
        response["Content-Disposition"] = f'inline; filename="{filename}"'
        response["Cache-Control"] = "private, no-store"
        response["X-Content-Type-Options"] = "nosniff"
        return response

    @action(detail=True, methods=["get"], url_path="signature")
    def signature(self, request, pk=None):
        consent = self.get_object()
        return self._file_response(consent.signature_image)

    @action(detail=True, methods=["get"], url_path="document")
    def document(self, request, pk=None):
        consent = self.get_object()
        return self._file_response(consent.scanned_document, consent.scanned_document_name or None)
