from rest_framework import serializers

from .models import Treatment


class TreatmentSerializer(serializers.ModelSerializer):
    category_display = serializers.CharField(source="get_category_display", read_only=True)

    class Meta:
        model = Treatment
        fields = [
            "id",
            "code",
            "name",
            "description",
            "category",
            "category_display",
            "price",
            "duration_minutes",
            "technique",
            "is_active",
        ]
