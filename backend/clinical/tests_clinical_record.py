import os
import shutil
import tempfile
from io import StringIO

from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.test import override_settings
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from accounts.models import Clinic, User
from clinical.consent_seed import ensure_default_consent_templates
from clinical.models import ConsentTemplate, MedicalHistory, PatientConsent
from patients.models import Patient

PNG_BYTES = (
    b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
    b"\x08\x00\x00\x00\x00:~\x9bU\x00\x00\x00\nIDATx\x9cc\x00\x01\x00\x00\x05"
    b"\x00\x01\r\n-\xb4\x00\x00\x00\x00IEND\xaeB`\x82"
)
PDF_BYTES = b"%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n"


class ClinicalRecordBaseTests(APITestCase):
    def setUp(self):
        self.media_dir = tempfile.mkdtemp()
        self.private_dir = tempfile.mkdtemp()
        self.override = override_settings(
            MEDIA_ROOT=self.media_dir,
            PRIVATE_MEDIA_ROOT=self.private_dir,
        )
        self.override.enable()
        self.addCleanup(self.override.disable)
        self.addCleanup(shutil.rmtree, self.media_dir, ignore_errors=True)
        self.addCleanup(shutil.rmtree, self.private_dir, ignore_errors=True)

        self.clinic = Clinic.objects.create(
            name="Clínica Dental San Lucas", branch="Sede Cochabamba"
        )
        self.other_clinic = Clinic.objects.create(
            name="Clínica Dental Norte", branch="Sede La Paz"
        )

        self.admin = User.objects.create_user(
            email="admin@denticare.bo",
            password="DentiCare2026!",
            full_name="Dra. Sofía Jenkins",
            role=User.Role.ADMIN,
            clinic=self.clinic,
        )
        self.dentist = User.objects.create_user(
            email="odontologo@denticare.bo",
            password="DentiCare2026!",
            full_name="Dr. Carlos Rojas",
            role=User.Role.DENTIST,
            clinic=self.clinic,
        )
        self.reception = User.objects.create_user(
            email="recepcion@denticare.bo",
            password="DentiCare2026!",
            full_name="Marcela Quiroz",
            role=User.Role.RECEPTION,
            clinic=self.clinic,
        )
        self.other_dentist = User.objects.create_user(
            email="otro@denticare.bo",
            password="DentiCare2026!",
            full_name="Dra. Elena Vargas",
            role=User.Role.DENTIST,
            clinic=self.other_clinic,
        )

        self.patient = Patient.objects.create(
            clinic=self.clinic,
            first_name="Valentina",
            last_name="Silva Morán",
            document_number="8541236-CB",
            phone="+591 712 34567",
        )
        self.other_patient = Patient.objects.create(
            clinic=self.other_clinic,
            first_name="Mateo",
            last_name="Quiroga",
            document_number="7712345-LP",
        )

        self.templates = {
            template.code: template
            for template in ensure_default_consent_templates(self.clinic, self.admin)
        }
        self.other_template = ConsentTemplate.objects.create(
            clinic=self.other_clinic,
            code="general",
            name="Plantilla de otra clínica",
            procedure_type="General",
            title="Consentimiento de otra clínica",
            body="Texto de {{paciente}} en {{clinica}}.",
            created_by=self.other_dentist,
        )

    def auth(self, user):
        self.client.force_authenticate(user)

    def create_history(self, user=None, patient=None, **extra):
        self.auth(user or self.dentist)
        payload = {
            "patient": (patient or self.patient).id,
            "blood_type": "O+",
            "chief_complaint": "Dolor en pieza 16.",
            "allergies": "Niega alergias.",
            "heart_rate": 74,
            "temperature": "36.5",
        }
        payload.update(extra)
        return self.client.post(reverse("medical-history-list"), payload, format="json")

    def create_consent(self, user=None, template_code="general", patient=None, **extra):
        self.auth(user or self.dentist)
        payload = {
            "patient": (patient or self.patient).id,
            "template": self.templates[template_code].id,
            "notes": "Registrado para firma.",
        }
        payload.update(extra)
        return self.client.post(reverse("patient-consent-list"), payload, format="json")

    def sign_consent(self, consent_id, user=None, **extra):
        self.auth(user or self.dentist)
        data = {
            "signed_by_name": self.patient.full_name,
            "signer_relationship": PatientConsent.SignerRelationship.SELF,
            "signature_image": SimpleUploadedFile(
                "firma.png", PNG_BYTES, content_type="image/png"
            ),
        }
        data.update(extra)
        return self.client.post(
            reverse("patient-consent-sign", args=[consent_id]), data, format="multipart"
        )


class MedicalHistoryApiTests(ClinicalRecordBaseTests):
    def test_dentist_creates_and_updates_history(self):
        response = self.create_history()
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data["patient"], self.patient.id)
        self.assertEqual(response.data["created_by"], self.dentist.id)
        self.assertEqual(response.data["updated_by"], self.dentist.id)
        self.assertEqual(response.data["blood_type_display"], "O+")
        history = MedicalHistory.objects.get(patient=self.patient)
        self.assertEqual(history.clinic, self.clinic)

        self.auth(self.admin)
        response = self.client.patch(
            reverse("medical-history-detail", args=[history.id]),
            {"chief_complaint": "Control post-endodoncia.", "heart_rate": 68},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        history.refresh_from_db()
        self.assertEqual(history.chief_complaint, "Control post-endodoncia.")
        self.assertEqual(history.updated_by, self.admin)
        self.assertEqual(history.created_by, self.dentist)

    def test_reception_can_read_but_not_modify_history(self):
        self.create_history()
        self.auth(self.reception)
        response = self.client.get(
            reverse("medical-history-list"), {"patient": self.patient.id}
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["count"], 1)

        response = self.client.post(
            reverse("medical-history-list"),
            {"patient": self.patient.id, "chief_complaint": "No permitido."},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

        history = MedicalHistory.objects.get(patient=self.patient)
        response = self.client.patch(
            reverse("medical-history-detail", args=[history.id]),
            {"chief_complaint": "No permitido."},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

        response = self.client.delete(
            reverse("medical-history-detail", args=[history.id])
        )
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        self.assertTrue(MedicalHistory.objects.filter(id=history.id).exists())

    def test_history_rejects_duplicate_patient(self):
        self.assertEqual(self.create_history().status_code, status.HTTP_201_CREATED)
        response = self.create_history(chief_complaint="Duplicada")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("patient", response.data)

    def test_history_validates_vital_signs(self):
        response = self.create_history(heart_rate=300)
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("heart_rate", response.data)

        response = self.create_history(temperature="50.0")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("temperature", response.data)

    def test_history_is_scoped_by_clinic(self):
        self.create_history()
        self.auth(self.other_dentist)
        response = self.client.get(reverse("medical-history-list"))
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["count"], 0)

        history = MedicalHistory.objects.get(patient=self.patient)
        response = self.client.get(
            reverse("medical-history-detail", args=[history.id])
        )
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

        response = self.create_history(
            user=self.other_dentist, patient=self.patient, chief_complaint="Cruzada"
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

        response = self.create_history(
            user=self.other_dentist,
            patient=self.other_patient,
            chief_complaint="Propia de su clínica",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)


class ConsentTemplateApiTests(ClinicalRecordBaseTests):
    def test_seed_creates_five_draft_templates(self):
        self.assertEqual(len(self.templates), 5)
        for template in self.templates.values():
            self.assertEqual(template.review_status, ConsentTemplate.ReviewStatus.DRAFT)
            self.assertIn("BORRADOR", template.body)
            self.assertTrue(template.is_active)

    def test_seed_command_is_idempotent(self):
        call_command("seed_consents", "--clinic-id", str(self.clinic.id), stdout=StringIO())
        self.assertEqual(
            ConsentTemplate.objects.filter(clinic=self.clinic).count(), 5
        )

    def test_only_admin_can_create_templates(self):
        payload = {
            "code": "nuevo",
            "name": "Nueva plantilla",
            "procedure_type": "Procedimiento",
            "title": "Título",
            "body": "Texto",
            "version": "1.0",
        }
        self.auth(self.reception)
        response = self.client.post(reverse("consent-template-list"), payload, format="json")
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

        self.auth(self.dentist)
        response = self.client.post(reverse("consent-template-list"), payload, format="json")
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

        self.auth(self.admin)
        response = self.client.post(reverse("consent-template-list"), payload, format="json")
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data["review_status"], "DRAFT")

    def test_templates_are_scoped_by_clinic(self):
        self.auth(self.reception)
        response = self.client.get(reverse("consent-template-list"))
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["count"], 5)
        ids = {row["id"] for row in response.data["results"]}
        self.assertNotIn(self.other_template.id, ids)


class PatientConsentApiTests(ClinicalRecordBaseTests):
    def test_create_consent_stores_immutable_snapshot(self):
        response = self.create_consent()
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        data = response.data
        self.assertEqual(data["status"], PatientConsent.Status.PENDING)
        self.assertEqual(data["signature_method"], PatientConsent.SignatureMethod.NONE)
        self.assertEqual(data["review_status"], ConsentTemplate.ReviewStatus.DRAFT)
        self.assertEqual(data["template_name"], self.templates["general"].name)
        self.assertIn("Valentina Silva Morán", data["body_snapshot"])
        self.assertIn("Clínica Dental San Lucas", data["body_snapshot"])
        self.assertNotIn("{{paciente}}", data["body_snapshot"])
        self.assertIn("BORRADOR", data["body_snapshot"])

        template = self.templates["general"]
        template.body = "Texto modificado con posterioridad."
        template.save(update_fields=["body"])
        consent = PatientConsent.objects.get(id=data["id"])
        self.assertIn("Valentina Silva Morán", consent.body_snapshot)
        self.assertNotIn("Texto modificado", consent.body_snapshot)

    def test_reception_cannot_create_consent(self):
        response = self.create_consent(user=self.reception)
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(PatientConsent.objects.count(), 0)

    def test_create_rejects_template_from_another_clinic(self):
        self.auth(self.dentist)
        response = self.client.post(
            reverse("patient-consent-list"),
            {"patient": self.patient.id, "template": self.other_template.id},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("template", response.data)

    def test_sign_with_pad_stores_private_file_and_serves_only_authenticated(self):
        consent_id = self.create_consent().data["id"]
        response = self.sign_consent(consent_id)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        data = response.data
        self.assertEqual(data["status"], PatientConsent.Status.SIGNED)
        self.assertEqual(data["signature_method"], PatientConsent.SignatureMethod.PAD)
        self.assertEqual(data["signed_by_name"], self.patient.full_name)
        self.assertIsNotNone(data["signed_at"])
        self.assertTrue(data["has_signature_image"])
        self.assertNotIn("/media/consents/", data["signature_image_url"])
        self.assertIn("/api/patient-consents/", data["signature_image_url"])

        consent = PatientConsent.objects.get(id=consent_id)
        self.assertTrue(os.path.exists(consent.signature_image.path))
        self.assertTrue(consent.signature_image.path.startswith(self.private_dir))
        self.assertFalse(consent.signature_image.path.startswith(self.media_dir))

        # Recepción puede consultar el archivo con su sesión.
        self.auth(self.reception)
        response = self.client.get(
            reverse("patient-consent-signature", args=[consent_id])
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response["Content-Type"], "image/png")
        self.assertIn("private", response["Cache-Control"])
        content = b"".join(response.streaming_content)
        self.assertTrue(content.startswith(b"\x89PNG"))

        # Sin autenticación no se entrega.
        self.client.force_authenticate(user=None)
        response = self.client.get(
            reverse("patient-consent-signature", args=[consent_id])
        )
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_sign_requires_signature_or_document(self):
        consent_id = self.create_consent().data["id"]
        self.auth(self.dentist)
        response = self.client.post(
            reverse("patient-consent-sign", args=[consent_id]),
            {"signed_by_name": self.patient.full_name},
            format="multipart",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_sign_rejects_invalid_signature_image(self):
        consent_id = self.create_consent().data["id"]
        response = self.sign_consent(
            consent_id,
            signature_image=SimpleUploadedFile(
                "firma.png", b"esto-no-es-una-imagen", content_type="image/png"
            ),
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("signature_image", response.data)
        self.assertEqual(
            PatientConsent.objects.get(id=consent_id).status,
            PatientConsent.Status.PENDING,
        )

    def test_sign_requires_witness_when_template_requires_it(self):
        consent_id = self.create_consent(template_code="implantes").data["id"]
        response = self.sign_consent(consent_id)
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("witness_name", response.data)

        response = self.sign_consent(
            consent_id, witness_name="Rosa Morán", witness_document_number="4567890-CB"
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["witness_name"], "Rosa Morán")

    def test_signed_consent_is_immutable(self):
        consent_id = self.create_consent().data["id"]
        self.assertEqual(self.sign_consent(consent_id).status_code, status.HTTP_200_OK)

        self.auth(self.admin)
        response = self.client.patch(
            reverse("patient-consent-detail", args=[consent_id]),
            {"notes": "Intento de cambio."},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

        response = self.client.delete(
            reverse("patient-consent-detail", args=[consent_id])
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertTrue(PatientConsent.objects.filter(id=consent_id).exists())

        response = self.sign_consent(consent_id)
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_pending_consent_can_be_edited_and_deleted_only_by_admin(self):
        consent_id = self.create_consent().data["id"]

        response = self.client.patch(
            reverse("patient-consent-detail", args=[consent_id]),
            {"notes": "Observación actualizada."},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["notes"], "Observación actualizada.")

        response = self.client.delete(
            reverse("patient-consent-detail", args=[consent_id])
        )
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

        self.auth(self.admin)
        response = self.client.delete(
            reverse("patient-consent-detail", args=[consent_id])
        )
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertEqual(PatientConsent.objects.count(), 0)

    def test_reception_can_attach_scanned_pdf_to_pending_consent(self):
        consent_id = self.create_consent().data["id"]
        self.auth(self.reception)
        data = {
            "signed_by_name": self.patient.full_name,
            "scanned_document": SimpleUploadedFile(
                "consentimiento-firmado.pdf", PDF_BYTES, content_type="application/pdf"
            ),
        }
        response = self.client.post(
            reverse("patient-consent-attach-document", args=[consent_id]),
            data,
            format="multipart",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["status"], PatientConsent.Status.SIGNED)
        self.assertEqual(response.data["signature_method"], PatientConsent.SignatureMethod.SCAN)
        self.assertEqual(response.data["scanned_document_name"], "consentimiento-firmado.pdf")
        self.assertTrue(response.data["has_scanned_document"])

        response = self.client.get(
            reverse("patient-consent-document", args=[consent_id])
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response["Content-Type"], "application/pdf")
        content = b"".join(response.streaming_content)
        self.assertTrue(content.startswith(b"%PDF-"))

        # Ya firmado no admite otro escaneo.
        response = self.client.post(
            reverse("patient-consent-attach-document", args=[consent_id]),
            data,
            format="multipart",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_attach_document_rejects_fake_pdf(self):
        consent_id = self.create_consent().data["id"]
        self.auth(self.reception)
        response = self.client.post(
            reverse("patient-consent-attach-document", args=[consent_id]),
            {
                "signed_by_name": self.patient.full_name,
                "scanned_document": SimpleUploadedFile(
                    "falso.pdf", b"no es un pdf", content_type="application/pdf"
                ),
            },
            format="multipart",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("scanned_document", response.data)

    def test_void_requires_editor_role_and_reason(self):
        consent_id = self.create_consent().data["id"]
        self.sign_consent(consent_id)

        self.auth(self.reception)
        response = self.client.post(
            reverse("patient-consent-void", args=[consent_id]),
            {"reason": "Paciente solicita anulación."},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

        self.auth(self.dentist)
        response = self.client.post(
            reverse("patient-consent-void", args=[consent_id]),
            {"reason": "abc"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

        response = self.client.post(
            reverse("patient-consent-void", args=[consent_id]),
            {"reason": "Paciente solicita anulación antes del procedimiento."},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["status"], PatientConsent.Status.VOID)
        self.assertEqual(response.data["voided_by"], self.dentist.id)
        self.assertIn("anulación", response.data["void_reason"])

        response = self.client.post(
            reverse("patient-consent-void", args=[consent_id]),
            {"reason": "Segundo intento de anulación."},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_reception_cannot_sign_with_pad(self):
        consent_id = self.create_consent().data["id"]
        response = self.sign_consent(consent_id, user=self.reception)
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_consents_are_scoped_by_clinic(self):
        consent_id = self.create_consent().data["id"]
        self.sign_consent(consent_id)

        self.auth(self.other_dentist)
        response = self.client.get(reverse("patient-consent-list"))
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["count"], 0)

        response = self.client.get(
            reverse("patient-consent-detail", args=[consent_id])
        )
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

        response = self.client.get(
            reverse("patient-consent-signature", args=[consent_id])
        )
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)


class ClinicalNotePermissionTests(ClinicalRecordBaseTests):
    def test_reception_can_read_notes_but_not_create_or_delete(self):
        self.auth(self.dentist)
        response = self.client.post(
            reverse("clinical-note-list"),
            {"patient": self.patient.id, "text": "Nota clínica de prueba."},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        note_id = response.data["id"]

        self.auth(self.reception)
        response = self.client.get(
            reverse("clinical-note-list"), {"patient": self.patient.id}
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["count"], 1)

        response = self.client.post(
            reverse("clinical-note-list"),
            {"patient": self.patient.id, "text": "No permitida."},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

        response = self.client.delete(reverse("clinical-note-detail", args=[note_id]))
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
