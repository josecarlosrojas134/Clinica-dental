from datetime import timedelta
from decimal import Decimal
from io import BytesIO

from django.core.files.base import ContentFile
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone
from PIL import Image, ImageDraw

from accounts.models import Clinic, Professional, User
from billing.models import Budget, BudgetItem, Installment, LabOrder, Payment
from catalog.models import Treatment
from clinical.consent_defaults import DEFAULT_CONSENT_TEMPLATES, render_consent_body
from clinical.consent_seed import ensure_default_consent_templates
from clinical.models import ClinicalNote, ConsentTemplate, MedicalHistory, PatientConsent
from imaging.demo import create_demo_radiographs
from patients.models import Patient
from scheduling.models import Appointment


def build_demo_signature_png():
    image = Image.new("RGBA", (520, 160), (255, 255, 255, 0))
    draw = ImageDraw.Draw(image)
    points = [
        (40, 110),
        (80, 60),
        (120, 120),
        (160, 55),
        (200, 105),
        (240, 70),
        (300, 115),
        (360, 75),
        (420, 105),
        (470, 80),
    ]
    draw.line(points, fill=(11, 28, 48, 255), width=4, joint="curve")
    draw.line([(60, 138), (460, 138)], fill=(109, 122, 119, 180), width=1)
    buffer = BytesIO()
    image.save(buffer, format="PNG")
    return buffer.getvalue()

TREATMENTS = [
    {
        "code": "D3330",
        "name": "Endodoncia Mecanizada Multirradicular",
        "category": "ENDODONCIA",
        "price": "1800.00",
        "duration_minutes": 90,
        "technique": "Sistema WaveOne Gold + Conometría",
        "description": "Tratamiento de conductos en pieza multirradicular con instrumentación mecanizada.",
    },
    {
        "code": "D2954",
        "name": "Perno de Fibra de Vidrio + Muñón",
        "category": "OPERATORIA",
        "price": "900.00",
        "duration_minutes": 60,
        "technique": "Reconstrucción adhesiva dual core",
        "description": "Reconstrucción coronaria sobre pieza endodonciada.",
    },
    {
        "code": "D2740",
        "name": "Corona Zirconio Monolítico Alta Estética",
        "category": "PROTESIS",
        "price": "3200.00",
        "duration_minutes": 90,
        "technique": "CAD/CAM Laboratorio Odontotek",
        "description": "Corona de zirconio monolítico con diseño digital y prueba en boca.",
    },
    {
        "code": "D2392",
        "name": "Restauración Resina Compuesta (2 Caras: MO)",
        "category": "OPERATORIA",
        "price": "650.00",
        "duration_minutes": 45,
        "technique": "Filtek Z350 XT Nanopartículas",
        "description": "Restauración directa estética en caras mesial y oclusal.",
    },
    {
        "code": "D1110",
        "name": "Destartraje Supragingival y Profilaxis Completa",
        "category": "PREVENCION",
        "price": "500.00",
        "duration_minutes": 45,
        "technique": "Ultrasónico Cavitron + Pulido pasta diamante",
        "description": "Limpieza dental profunda y pulido coronario.",
    },
    {
        "code": "D2331",
        "name": "Resina Compuesta 1 Cara",
        "category": "OPERATORIA",
        "price": "480.00",
        "duration_minutes": 30,
        "technique": "Técnica incremental",
        "description": "Restauración directa de una cara.",
    },
    {
        "code": "D7140",
        "name": "Extracción Simple Permanente",
        "category": "CIRUGIA",
        "price": "450.00",
        "duration_minutes": 30,
        "technique": "Extracción cerrada",
        "description": "Exodoncia simple con curetaje alveolar.",
    },
    {
        "code": "D6010",
        "name": "Implante Titanio Quirúrgico",
        "category": "IMPLANTOLOGIA",
        "price": "4900.00",
        "duration_minutes": 120,
        "technique": "Implante roscado grado IV",
        "description": "Colocación quirúrgica de implante dental.",
    },
    {
        "code": "D9972",
        "name": "Blanqueamiento LED en Clínica",
        "category": "ESTETICA",
        "price": "1800.00",
        "duration_minutes": 90,
        "technique": "Peróxido 35% + activación LED",
        "description": "Blanqueamiento dental en consultorio.",
    },
    {
        "code": "D0330",
        "name": "Radiografía Panorámica Digital",
        "category": "OTROS",
        "price": "220.00",
        "duration_minutes": 15,
        "technique": "Radiografía digital 2D",
        "description": "Estudio imagenológico panorámico.",
    },
]


class Command(BaseCommand):
    help = "Carga datos demo de DentiCare Pro (Cochabamba, Bolivia)."

    @transaction.atomic
    def handle(self, *args, **options):
        today = timezone.localdate()

        clinic, _ = Clinic.objects.update_or_create(
            name="Clínica Dental San Lucas",
            branch="Sede Cochabamba",
            defaults={
                "address": "Av. Ayacucho #456, Cochabamba",
                "phone": "+591 4 452 7890",
                "email": "contacto@denticare.bo",
                "is_active": True,
            },
        )

        admin, _ = User.objects.get_or_create(
            email="admin@denticare.bo",
            defaults={
                "full_name": "Dra. Sofía Jenkins",
                "role": User.Role.ADMIN,
                "phone": "+591 707 11223",
                "is_staff": True,
                "is_superuser": True,
            },
        )
        admin.full_name = "Dra. Sofía Jenkins"
        admin.role = User.Role.ADMIN
        admin.clinic = clinic
        admin.is_staff = True
        admin.is_superuser = True
        admin.set_password("DentiCare2026!")
        admin.save()

        reception, _ = User.objects.get_or_create(
            email="recepcion@denticare.bo",
            defaults={
                "full_name": "Marcela Quiroz",
                "role": User.Role.RECEPTION,
                "phone": "+591 712 44556",
            },
        )
        reception.full_name = "Marcela Quiroz"
        reception.role = User.Role.RECEPTION
        reception.clinic = clinic
        reception.set_password("DentiCare2026!")
        reception.save()

        professional, _ = Professional.objects.update_or_create(
            user=admin,
            defaults={
                "clinic": clinic,
                "specialty": "Odontología Integral y Rehabilitación Oral",
                "license_number": "MP-4821",
                "color": "#00685f",
            },
        )

        patient, _ = Patient.objects.update_or_create(
            clinic=clinic,
            document_type=Patient.DocumentType.CI,
            document_number="8541236-CB",
            defaults={
                "first_name": "Valentina",
                "last_name": "Silva Morán",
                "birth_date": "1994-03-18",
                "phone": "+591 712 34567",
                "email": "valentina.silva@example.bo",
                "address": "Av. América Oeste #123, Zona Queru Queru",
                "city": "Cochabamba",
                "insurance_provider": "Caja Petrolera de Salud",
                "insurance_discount_percent": Decimal("15.00"),
                "allergies": "",
                "medical_notes": "Paciente sin antecedentes sistémicos relevantes.",
            },
        )

        treatments = {}
        for row in TREATMENTS:
            treatment, _ = Treatment.objects.update_or_create(
                code=row["code"],
                defaults={
                    "name": row["name"],
                    "category": row["category"],
                    "price": Decimal(row["price"]),
                    "duration_minutes": row["duration_minutes"],
                    "technique": row["technique"],
                    "description": row["description"],
                    "is_active": True,
                },
            )
            treatments[row["code"]] = treatment

        budget, _ = Budget.objects.update_or_create(
            code="PR-2026-0492",
            defaults={
                "clinic": clinic,
                "patient": patient,
                "professional": professional,
                "status": Budget.Status.APPROVED,
                "issue_date": today - timedelta(days=12),
                "valid_until": today + timedelta(days=18),
                "approved_at": timezone.now() - timedelta(days=10),
                "coverage_name": "Caja Petrolera de Salud",
                "coverage_percent": Decimal("15.00"),
                "notes": (
                    "Presupuesto con garantía clínica de 2 años en perno-corona. "
                    "Requiere regularización de cuota 3 previa a cementación definitiva."
                ),
                "created_by": admin,
            },
        )
        budget.items.all().delete()
        budget.payments.all().delete()
        budget.installments.all().delete()
        budget.lab_orders.all().delete()

        item_rows = [
            ("D3330", "16", "COMPLETED", Decimal("15.00"), "Sistema WaveOne Gold + Conometría"),
            ("D2954", "16", "IN_PROGRESS", Decimal("0.00"), "Reconstrucción adhesiva dual core"),
            ("D2740", "16", "LAB", Decimal("0.00"), "CAD/CAM Laboratorio Odontotek"),
            ("D2392", "24", "PENDING", Decimal("0.00"), "Filtek Z350 XT Nanopartículas"),
            ("D1110", "GEN", "COMPLETED", Decimal("0.00"), "Ultrasónico Cavitron + Pulido pasta diamante"),
        ]
        items = []
        for index, (code, tooth, item_status, discount, technique) in enumerate(item_rows, start=1):
            treatment = treatments[code]
            items.append(
                BudgetItem.objects.create(
                    budget=budget,
                    treatment=treatment,
                    tooth=tooth,
                    quantity=1,
                    unit_price=treatment.price,
                    discount_percent=discount,
                    technique=technique,
                    status=item_status,
                    order=index,
                )
            )

        installments = [
            Installment.objects.create(
                budget=budget,
                number=1,
                label="Abono Inicial - Tarjeta Débito",
                due_date=today - timedelta(days=10),
                amount=Decimal("1500.00"),
                notes="Boleta #4012 · Recibido en recepción",
                order=1,
            ),
            Installment.objects.create(
                budget=budget,
                number=2,
                label="Cuota 2 - Transferencia Bancaria",
                due_date=today - timedelta(days=3),
                amount=Decimal("2000.00"),
                notes="Transf. #89201 · Banco Unión",
                order=2,
            ),
            Installment.objects.create(
                budget=budget,
                number=3,
                label="Cuota 3 (Próxima) - Preparación Corona",
                due_date=today + timedelta(days=10),
                amount=Decimal("1640.00"),
                notes="Pago previo a prueba de muñón y toma de impresión",
                order=3,
            ),
            Installment.objects.create(
                budget=budget,
                number=4,
                label="Cuota 4 (Final) - Cementación Definitiva",
                due_date=today + timedelta(days=40),
                amount=Decimal("1640.00"),
                notes="Liquidación contra alta clínica de pieza 16 y control",
                order=4,
            ),
        ]

        Payment.objects.create(
            budget=budget,
            installment=installments[0],
            amount=Decimal("1500.00"),
            method=Payment.Method.DEBIT,
            reference="Boleta #4012",
            paid_at=today - timedelta(days=10),
            recorded_by=reception,
        )
        Payment.objects.create(
            budget=budget,
            installment=installments[1],
            amount=Decimal("2000.00"),
            method=Payment.Method.TRANSFER,
            reference="Transf. #89201",
            paid_at=today - timedelta(days=3),
            recorded_by=reception,
        )

        LabOrder.objects.create(
            budget=budget,
            item=items[2],
            code="#LAB-409",
            lab_name="Laboratorio Odontotek",
            description="Corona Zirconio #16 · Laboratorio Odontotek",
            sent_date=today - timedelta(days=5),
            due_date=today + timedelta(days=5),
            status=LabOrder.Status.IN_PROGRESS,
            cost=Decimal("620.00"),
            prepaid_percent=Decimal("50.00"),
        )

        radiographs = create_demo_radiographs(patient, admin)

        ClinicalNote.objects.filter(is_demo=True).delete()
        ClinicalNote.objects.create(
            clinic=clinic,
            patient=patient,
            budget=budget,
            author=admin,
            title="Evolución · Endodoncia pieza 16",
            text=(
                "Paciente toleró bien la sesión. Se completó instrumentación y obturación "
                "de conductos en pieza 16. Sin dolor a la percusión. Control en 7 días."
            ),
            source=ClinicalNote.Source.MANUAL,
            is_demo=True,
        )
        ClinicalNote.objects.create(
            clinic=clinic,
            patient=patient,
            budget=budget,
            author=admin,
            title="Indicaciones postoperatorias",
            text=(
                "Evitar masticar del lado derecho por 48 horas. Analgésico cada 8 horas "
                "si presenta molestia. Acudir a control si aumenta el dolor o la inflamación."
            ),
            source=ClinicalNote.Source.MANUAL,
            is_demo=True,
        )

        # Historia clínica demo
        MedicalHistory.objects.update_or_create(
            patient=patient,
            defaults={
                "clinic": clinic,
                "blood_type": MedicalHistory.BloodType.O_POS,
                "emergency_contact_name": "Rosa Morán (madre)",
                "emergency_contact_phone": "+591 707 88990",
                "chief_complaint": "Dolor espontáneo en pieza 16 de dos semanas de evolución.",
                "current_illness": (
                    "Paciente de 32 años refiere dolor nocturno moderado en pieza 16. "
                    "Sin fiebre ni aumento de volumen facial."
                ),
                "personal_pathological_history": (
                    "Sin antecedentes sistémicos relevantes. Niega diabetes e hipertensión."
                ),
                "family_history": "Padre con hipertensión arterial.",
                "surgical_history": "Apendicectomía en 2015.",
                "medications": "Ibuprofeno 400 mg solo si presenta dolor.",
                "allergies": "Niega alergias medicamentosas conocidas.",
                "habits": "No fuma. Consumo ocasional de bebidas azucaradas.",
                "blood_pressure": "110/70",
                "heart_rate": 74,
                "respiratory_rate": 18,
                "temperature": Decimal("36.5"),
                "oxygen_saturation": 98,
                "weight_kg": Decimal("58.0"),
                "height_cm": Decimal("164.0"),
                "observations": (
                    "Requiere profilaxis antibiótica según protocolo si se indica cirugía. "
                    "Estado de ansiedad leve frente a procedimientos odontológicos."
                ),
                "created_by": admin,
                "updated_by": admin,
                "is_demo": True,
            },
        )

        # Plantillas base de consentimientos (borradores)
        ensure_default_consent_templates(clinic, created_by=admin)

        # Consentimientos demo
        demo_consents = PatientConsent.objects.filter(is_demo=True)
        for consent in demo_consents:
            if consent.signature_image:
                consent.signature_image.delete(save=False)
            if consent.scanned_document:
                consent.scanned_document.delete(save=False)
        demo_consents.delete()

        endo_template = ConsentTemplate.objects.filter(
            clinic=clinic, code="endodoncia"
        ).first()
        if endo_template:
            signed_at = timezone.now() - timedelta(days=12)
            consent = PatientConsent(
                clinic=clinic,
                patient=patient,
                template=endo_template,
                template_code=endo_template.code,
                template_name=endo_template.name,
                title=endo_template.title,
                procedure_type=endo_template.procedure_type,
                body_snapshot=render_consent_body(
                    endo_template.body, patient, endo_template, admin.full_name, clinic
                ),
                version=endo_template.version,
                review_status=endo_template.review_status,
                requires_witness=endo_template.requires_witness,
                status=PatientConsent.Status.SIGNED,
                signature_method=PatientConsent.SignatureMethod.PAD,
                signer_relationship=PatientConsent.SignerRelationship.SELF,
                signed_by_name=patient.full_name,
                signer_document_number=patient.document_number,
                signed_at=signed_at,
                notes="Consentimiento demo firmado en pantalla.",
                created_by=admin,
                signed_recorded_by=admin,
                is_demo=True,
            )
            consent.signature_image.save(
                "firma-demo.png", ContentFile(build_demo_signature_png()), save=True
            )

        general_template = ConsentTemplate.objects.filter(
            clinic=clinic, code="general"
        ).first()
        if general_template:
            PatientConsent.objects.create(
                clinic=clinic,
                patient=patient,
                template=general_template,
                template_code=general_template.code,
                template_name=general_template.name,
                title=general_template.title,
                procedure_type=general_template.procedure_type,
                body_snapshot=render_consent_body(
                    general_template.body, patient, general_template, admin.full_name, clinic
                ),
                version=general_template.version,
                review_status=general_template.review_status,
                requires_witness=general_template.requires_witness,
                status=PatientConsent.Status.PENDING,
                signature_method=PatientConsent.SignatureMethod.NONE,
                signer_relationship=PatientConsent.SignerRelationship.SELF,
                notes="Pendiente de firma en recepción.",
                created_by=admin,
                is_demo=True,
            )

        Appointment.objects.filter(is_demo=True).delete()
        base_day = timezone.localtime().replace(hour=9, minute=0, second=0, microsecond=0)
        demo_appointments = [
            {
                "start_at": base_day - timedelta(days=1) + timedelta(hours=6),
                "duration_minutes": 90,
                "treatment": items[0].treatment,
                "status": Appointment.Status.COMPLETED,
                "notes": "Endodoncia pieza 16. Paciente asistió puntual.",
            },
            {
                "start_at": base_day,
                "duration_minutes": 90,
                "treatment": items[2].treatment,
                "status": Appointment.Status.CONFIRMED,
                "notes": "Prueba de corona de zirconio.",
            },
            {
                "start_at": base_day + timedelta(hours=2, minutes=30),
                "duration_minutes": 45,
                "treatment": items[3].treatment,
                "status": Appointment.Status.SCHEDULED,
                "notes": "Control postoperatorio.",
            },
            {
                "start_at": base_day + timedelta(days=1, hours=1),
                "duration_minutes": 60,
                "treatment": items[1].treatment,
                "status": Appointment.Status.SCHEDULED,
                "notes": "Colocación de perno y muñón.",
            },
            {
                "start_at": base_day + timedelta(days=2, hours=5),
                "duration_minutes": 45,
                "treatment": items[4].treatment,
                "status": Appointment.Status.SCHEDULED,
                "notes": "Profilaxis de control.",
            },
        ]
        for entry in demo_appointments:
            Appointment.objects.create(
                clinic=clinic,
                patient=patient,
                professional=professional,
                created_by=admin,
                is_demo=True,
                **entry,
            )

        self.stdout.write(self.style.SUCCESS("Datos demo cargados correctamente."))
        self.stdout.write(f"  Presupuesto: {budget.code} · total Bs {budget.total:,.2f} · saldo Bs {budget.balance:,.2f}")
        self.stdout.write(f"  Radiografías demo: {len(radiographs)} estudios de {patient.full_name}")
        self.stdout.write("  Notas clínicas demo: 2 notas de evolución")
        self.stdout.write("  Historia clínica demo: 1 registro de Valentina Silva Morán")
        self.stdout.write(
            f"  Consentimientos demo: 2 (1 firmado, 1 pendiente) · "
            f"plantillas base: {len(DEFAULT_CONSENT_TEMPLATES)} borradores"
        )
        self.stdout.write(f"  Citas demo: {len(demo_appointments)} en la agenda")
        self.stdout.write("  Login administrador: admin@denticare.bo / DentiCare2026!")
        self.stdout.write("  Login recepción:     recepcion@denticare.bo / DentiCare2026!")
