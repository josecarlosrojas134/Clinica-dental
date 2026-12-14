from django.core.management.base import BaseCommand
from django.db import transaction
from django.db.models import Q

from billing.models import Budget
from clinical.models import ClinicalNote
from imaging.models import Radiograph
from patients.models import Patient
from scheduling.models import Appointment

DEMO_PATIENT_DOCUMENT = "8541236-CB"
DEMO_BUDGET_CODE = "PR-2026-0492"


def human_size(size):
    value = float(size or 0)
    if value >= 1024 * 1024:
        return f"{value / (1024 * 1024):.1f} MB"
    if value >= 1024:
        return f"{value / 1024:.0f} KB"
    return f"{int(value)} B"


class Command(BaseCommand):
    help = (
        "Elimina datos de demostración sin tocar los registros reales. "
        "Sin --yes solo muestra qué se eliminaría."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--yes",
            action="store_true",
            help="Aplica la eliminación. Sin esta opción el comando solo simula.",
        )
        parser.add_argument(
            "--include-seed",
            action="store_true",
            help=(
                "Elimina también el paciente y presupuesto demo, solo si no tienen "
                "notas, radiografías ni otros presupuestos reales asociados."
            ),
        )
        parser.add_argument(
            "--note-id",
            type=int,
            action="append",
            default=[],
            dest="note_ids",
            help=(
                "ID de una nota puntual a eliminar aunque no esté marcada como demo. "
                "Se puede repetir: --note-id 7 --note-id 9"
            ),
        )

    def handle(self, *args, **options):
        confirm = options["yes"]
        note_ids = options["note_ids"]

        notes = list(
            ClinicalNote.objects.filter(Q(is_demo=True) | Q(id__in=note_ids))
            .distinct()
            .order_by("id")
        )
        radiographs = list(Radiograph.objects.filter(is_demo=True).order_by("id"))
        appointments = list(Appointment.objects.filter(is_demo=True).order_by("id"))

        patient = Patient.objects.filter(document_number=DEMO_PATIENT_DOCUMENT).first()
        budget = Budget.objects.filter(code=DEMO_BUDGET_CODE).first()
        blockers = self.seed_blockers(patient, budget, note_ids)

        self.stdout.write("")
        self.stdout.write(self.style.MIGRATE_HEADING("Datos demo detectados"))

        self.stdout.write(f"  Notas clínicas: {len(notes)}")
        for note in notes:
            tags = []
            if note.is_demo:
                tags.append("demo")
            if note.id in note_ids:
                tags.append("solicitada por ID")
            audio = "con audio" if note.audio else "sin audio"
            self.stdout.write(
                f"    - #{note.id} {note.title or '(sin título)'} "
                f"[{note.source}, {audio}, {', '.join(tags)}]"
            )

        self.stdout.write(f"  Radiografías: {len(radiographs)}")
        for radiograph in radiographs:
            self.stdout.write(
                f"    - #{radiograph.id} {radiograph.title} "
                f"[{human_size(radiograph.file_size)}]"
            )

        self.stdout.write(f"  Citas demo: {len(appointments)}")
        for appointment in appointments:
            self.stdout.write(
                f"    - #{appointment.id} {appointment.start_at:%d/%m/%Y %H:%M} "
                f"{appointment.patient.full_name} [{appointment.get_status_display()}]"
            )

        if patient:
            self.stdout.write(
                f"  Paciente demo: {patient.full_name} (C.I. {patient.document_number})"
            )
        else:
            self.stdout.write("  Paciente demo: no encontrado")

        if budget:
            self.stdout.write(
                f"  Presupuesto demo: {budget.code} · "
                f"{budget.items.count()} ítems · "
                f"{budget.installments.count()} cuotas · "
                f"{budget.payments.count()} pagos"
            )

        if not patient and not budget:
            pass
        elif not options["include_seed"]:
            self.stdout.write(
                "  El paciente y el presupuesto demo se conservan. "
                "Usa --include-seed para eliminarlos."
            )
        elif blockers:
            self.stdout.write(
                self.style.WARNING(
                    "  Paciente/presupuesto demo NO se eliminarán: tienen datos reales "
                    f"asociados ({', '.join(blockers)})."
                )
            )
        else:
            self.stdout.write(
                self.style.WARNING(
                    "  Se eliminarán también el paciente y el presupuesto demo "
                    "(incluye sus cuotas y pagos)."
                )
            )

        if not confirm:
            self.stdout.write("")
            self.stdout.write(
                self.style.WARNING(
                    "Modo simulación: no se eliminó nada. "
                    "Ejecuta el mismo comando con --yes para aplicar."
                )
            )
            return

        with transaction.atomic():
            for note in notes:
                if note.audio:
                    note.audio.delete(save=False)
                note.delete()

            for radiograph in radiographs:
                if radiograph.file:
                    radiograph.file.delete(save=False)
                radiograph.delete()

            for appointment in appointments:
                appointment.delete()

            if options["include_seed"] and patient and not blockers:
                if budget:
                    budget.delete()
                patient.delete()

        self.stdout.write("")
        self.stdout.write(
            self.style.SUCCESS(
                f"Listo: {len(notes)} nota(s), {len(radiographs)} radiografía(s) "
                f"y {len(appointments)} cita(s) demo eliminadas."
            )
        )
        if options["include_seed"] and patient and not blockers:
            self.stdout.write(
                self.style.SUCCESS("Paciente y presupuesto demo eliminados.")
            )
        self.stdout.write("Los registros reales no fueron modificados.")

    def seed_blockers(self, patient, budget, note_ids):
        """Devuelve los datos reales que impiden borrar el paciente demo."""
        if not patient:
            return []

        blockers = []
        real_notes = (
            ClinicalNote.objects.filter(patient=patient)
            .exclude(Q(is_demo=True) | Q(id__in=note_ids))
            .exists()
        )
        if real_notes:
            blockers.append("notas clínicas reales")

        if Radiograph.objects.filter(patient=patient, is_demo=False).exists():
            blockers.append("radiografías reales")

        if Appointment.objects.filter(patient=patient, is_demo=False).exists():
            blockers.append("citas reales")

        other_budgets = Budget.objects.filter(patient=patient)
        if budget:
            other_budgets = other_budgets.exclude(id=budget.id)
        if other_budgets.exists():
            blockers.append("otros presupuestos")

        return blockers
