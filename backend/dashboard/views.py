from drf_spectacular.utils import extend_schema
from rest_framework.response import Response
from rest_framework.views import APIView

from .serializers import DashboardSerializer
from .services import dashboard_for


class DashboardView(APIView):
    """ADMIN: whole platform. AGENT: their portfolio (clients they registered)."""

    @extend_schema(tags=["Dashboard"], summary="Statistiques d'activité", responses=DashboardSerializer)
    def get(self, request):
        return Response(dashboard_for(request.user))
