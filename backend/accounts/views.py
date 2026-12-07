from rest_framework import viewsets
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from rest_framework_simplejwt.views import TokenObtainPairView

from .models import Clinic, Professional
from .serializers import ClinicSerializer, ProfessionalSerializer, UserSerializer


class LoginSerializer(TokenObtainPairSerializer):
    def validate(self, attrs):
        data = super().validate(attrs)
        data["user"] = UserSerializer(self.user).data
        return data


class LoginView(TokenObtainPairView):
    serializer_class = LoginSerializer


class MeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(UserSerializer(request.user).data)


class ClinicViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Clinic.objects.filter(is_active=True)
    serializer_class = ClinicSerializer


class ProfessionalViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Professional.objects.select_related("user", "clinic").all()
    serializer_class = ProfessionalSerializer
