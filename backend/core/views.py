from django.db import connection
from drf_spectacular.utils import extend_schema
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from .serializers import HealthSerializer


class HealthView(APIView):
    """Liveness + database check, used by Docker healthchecks."""

    authentication_classes = []
    permission_classes = [AllowAny]

    @extend_schema(tags=["Système"], summary="État du service", responses={200: HealthSerializer, 503: HealthSerializer})
    def get(self, request):
        try:
            with connection.cursor() as cursor:
                cursor.execute("SELECT 1")
            return Response({"status": "ok", "database": "ok"})
        except Exception:  # pragma: no cover - reported, not raised
            return Response({"status": "degraded", "database": "unavailable"}, status=503)
