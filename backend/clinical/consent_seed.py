from django.db import transaction

from clinical.consent_defaults import (
    DEFAULT_CONSENT_TEMPLATES,
    DRAFT_NOTICE,
    VERSION,
)
from clinical.models import ConsentTemplate


def ensure_default_consent_templates(clinic, created_by=None):
    """
    Crea las plantillas base de consentimiento de una clínica si todavía no
    existen. No sobrescribe plantillas editadas por la clínica.
    """
    created = []
    with transaction.atomic():
        for spec in DEFAULT_CONSENT_TEMPLATES:
            body = spec["body"].replace("{notice}", DRAFT_NOTICE)
            template, was_created = ConsentTemplate.objects.get_or_create(
                clinic=clinic,
                code=spec["code"],
                version=VERSION,
                defaults={
                    "name": spec["name"],
                    "procedure_type": spec["procedure_type"],
                    "title": spec["title"],
                    "body": body,
                    "review_status": ConsentTemplate.ReviewStatus.DRAFT,
                    "requires_witness": spec["requires_witness"],
                    "is_active": True,
                    "notes": (
                        "Plantilla base en estado BORRADOR. Debe ser revisada por la "
                        "clínica y asesoría legal antes de considerarse definitiva."
                    ),
                    "created_by": created_by,
                },
            )
            if was_created:
                created.append(template)
    return created
