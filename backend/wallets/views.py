from django.db.models import Q
from drf_spectacular.utils import OpenApiParameter, extend_schema, extend_schema_view
from rest_framework import mixins, viewsets

from .models import Wallet
from .serializers import WalletSerializer

ORDERINGS = {"balance", "-balance", "created_at", "-created_at", "updated_at", "-updated_at"}


@extend_schema_view(
    list=extend_schema(
        summary="Lister les wallets",
        parameters=[
            OpenApiParameter("search", str, description="Nom ou téléphone du titulaire"),
            OpenApiParameter("ordering", str, enum=sorted(ORDERINGS)),
        ],
    ),
    retrieve=extend_schema(summary="Détail d'un wallet"),
)
@extend_schema(tags=["Wallets"])
class WalletViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    """Read-only: balances change only through deposits and withdrawals."""

    serializer_class = WalletSerializer
    queryset = Wallet.objects.none()

    def get_queryset(self):
        qs = Wallet.objects.select_related("client")
        user = self.request.user
        if not user.is_admin:
            qs = qs.filter(client__created_by=user)
        params = self.request.query_params
        if search := params.get("search", "").strip():
            qs = qs.filter(
                Q(client__first_name__icontains=search) | Q(client__last_name__icontains=search)
                | Q(client__phone_number__icontains=search)
            )
        ordering = params.get("ordering", "-updated_at")
        return qs.order_by(ordering if ordering in ORDERINGS else "-updated_at")
