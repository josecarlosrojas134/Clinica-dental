from rest_framework import serializers

from .models import Clinic, Professional, User


class UserSerializer(serializers.ModelSerializer):
    role_display = serializers.CharField(source="get_role_display", read_only=True)
    professional = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            "id",
            "email",
            "full_name",
            "role",
            "role_display",
            "phone",
            "avatar_url",
            "clinic",
            "professional",
        ]

    def get_professional(self, obj):
        professional = getattr(obj, "professional", None)
        if not professional:
            return None
        return {
            "id": professional.id,
            "specialty": professional.specialty,
            "license_number": professional.license_number,
            "clinic": professional.clinic_id,
        }


class ClinicSerializer(serializers.ModelSerializer):
    class Meta:
        model = Clinic
        fields = ["id", "name", "branch", "address", "phone", "email", "is_active"]


class ProfessionalSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(source="user.full_name", read_only=True)
    email = serializers.EmailField(source="user.email", read_only=True)
    clinic = ClinicSerializer(read_only=True)

    class Meta:
        model = Professional
        fields = ["id", "full_name", "email", "clinic", "specialty", "license_number", "color"]
