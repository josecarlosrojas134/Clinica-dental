"""URL configuration for DentiCare Pro."""

from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.http import JsonResponse
from django.urls import include, path
from rest_framework.routers import DefaultRouter

from accounts.views import ClinicViewSet, ProfessionalViewSet
from billing.views import BudgetViewSet
from catalog.views import TreatmentViewSet
from clinical.views import (
    ClinicalNoteViewSet,
    ConsentTemplateViewSet,
    MedicalHistoryViewSet,
    PatientConsentViewSet,
)
from imaging.views import RadiographViewSet
from patients.views import PatientViewSet
from scheduling.views import AppointmentViewSet

router = DefaultRouter()
router.register("clinics", ClinicViewSet, basename="clinic")
router.register("professionals", ProfessionalViewSet, basename="professional")
router.register("patients", PatientViewSet, basename="patient")
router.register("treatments", TreatmentViewSet, basename="treatment")
router.register("budgets", BudgetViewSet, basename="budget")
router.register("radiographs", RadiographViewSet, basename="radiograph")
router.register("clinical-notes", ClinicalNoteViewSet, basename="clinical-note")
router.register("medical-history", MedicalHistoryViewSet, basename="medical-history")
router.register("consent-templates", ConsentTemplateViewSet, basename="consent-template")
router.register("patient-consents", PatientConsentViewSet, basename="patient-consent")
router.register("appointments", AppointmentViewSet, basename="appointment")


def health(_request):
    return JsonResponse({"status": "ok", "service": "denticare-api"})


urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/health/", health, name="health"),
    path("api/auth/", include("accounts.urls")),
    path("api/", include(router.urls)),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
