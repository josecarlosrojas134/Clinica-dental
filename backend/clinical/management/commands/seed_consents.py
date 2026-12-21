from django.core.management.base import BaseCommand

from accounts.models import Clinic, User
from clinical.consent_seed import ensure_default_consent_templates


class Command(BaseCommand):
    help = (
        "Crea las plantillas base de consentimientos informados (estado BORRADOR) "
        "para una clínica o para todas las clínicas activas."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--clinic-id",
            type=int,
            default=None,
            help="ID de la clínica. Si se omite, aplica a todas las clínicas activas.",
        )

    def handle(self, *args, **options):
        clinics = Clinic.objects.filter(is_active=True).order_by("id")
        if options["clinic_id"]:
            clinics = clinics.filter(pk=options["clinic_id"])
        if not clinics.exists():
            self.stdout.write(self.style.WARNING("No se encontraron clínicas activas."))
            return

        admin = User.objects.filter(role=User.Role.ADMIN).order_by("id").first()
        total = 0
        for clinic in clinics:
            created = ensure_default_consent_templates(clinic, created_by=admin)
            total += len(created)
            self.stdout.write(
                f"{clinic}: {len(created)} plantilla(s) nueva(s) en estado BORRADOR."
            )
        self.stdout.write(
            self.style.SUCCESS(
                f"Listo. {total} plantilla(s) creada(s). "
                "Recuerda que deben ser revisadas por la clínica y asesoría legal."
            )
        )
