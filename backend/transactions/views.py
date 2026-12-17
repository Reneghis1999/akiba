from datetime import date
from uuid import UUID

from django.db.models import Q
from drf_spectacular.utils import OpenApiParameter, extend_schema, extend_schema_view
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response

from core.dates import day_bounds

from .models import Transaction, TransactionType
from .serializers import OperationSerializer, TransactionSerializer
from .services import perform_operation

IDEMPOTENCY_HEADER = OpenApiParameter(
    "Idempotency-Key", str, location=OpenApiParameter.HEADER, required=False,
    description="UUID unique par opération. Rejouer la même clé renvoie la transaction déjà créée.",
)


def _parse_date(value: str, name: str) -> date:
    try:
        return date.fromisoformat(value)
    except ValueError:
        raise ValidationError({name: ["Date attendue au format AAAA-MM-JJ."]})


@extend_schema_view(
    list=extend_schema(
        summary="Historique des transactions",
        parameters=[
            OpenApiParameter("search", str, description="Référence, nom ou téléphone du client"),
            OpenApiParameter("type", str, enum=TransactionType.values),
            OpenApiParameter("client", str, description="UUID du client"),
            OpenApiParameter("performed_by", str, description="UUID de l'agent (ADMIN)"),
            OpenApiParameter("created_after", str, description="Date de début incluse (AAAA-MM-JJ, Africa/Lome)"),
            OpenApiParameter("created_before", str, description="Date de fin incluse (AAAA-MM-JJ, Africa/Lome)"),
        ],
    ),
    retrieve=extend_schema(summary="Détail d'une transaction"),
)
@extend_schema(tags=["Transactions"])
class TransactionViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    serializer_class = TransactionSerializer
    queryset = Transaction.objects.none()

    def get_queryset(self):
        user = self.request.user
        qs = Transaction.objects.select_related("wallet__client", "performed_by")
        if not user.is_admin:
            # An agent sees the complete history of the clients in their portfolio.
            qs = qs.filter(wallet__client__created_by=user)
        if self.action != "list":
            return qs
        params = self.request.query_params
        if search := params.get("search", "").strip():
            qs = qs.filter(
                Q(reference__icontains=search) | Q(wallet__client__first_name__icontains=search)
                | Q(wallet__client__last_name__icontains=search) | Q(wallet__client__phone_number__icontains=search)
            )
        if (kind := params.get("type")) in TransactionType.values:
            qs = qs.filter(transaction_type=kind)
        if client := params.get("client"):
            qs = qs.filter(wallet__client_id=self._uuid(client, "client"))
        if (agent := params.get("performed_by")) and user.is_admin:
            qs = qs.filter(performed_by_id=self._uuid(agent, "performed_by"))
        if after := params.get("created_after"):
            qs = qs.filter(created_at__gte=day_bounds(_parse_date(after, "created_after"))[0])
        if before := params.get("created_before"):
            qs = qs.filter(created_at__lt=day_bounds(_parse_date(before, "created_before"))[1])
        return qs.order_by("-created_at")

    @staticmethod
    def _uuid(value: str, name: str) -> UUID:
        try:
            return UUID(value)
        except ValueError:
            raise ValidationError({name: ["Identifiant invalide."]})

    def _operate(self, request, transaction_type: str):
        serializer = OperationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        key = request.headers.get("Idempotency-Key")
        result = perform_operation(
            actor=request.user,
            client_id=serializer.validated_data["client_id"],
            amount=serializer.validated_data["amount"],
            transaction_type=transaction_type,
            idempotency_key=self._uuid(key, "Idempotency-Key") if key else None,
        )
        response = Response(
            TransactionSerializer(result.transaction).data,
            status=status.HTTP_200_OK if result.replayed else status.HTTP_201_CREATED,
        )
        if result.replayed:
            response["Idempotent-Replayed"] = "true"
        return response

    @extend_schema(summary="Dépôt", request=OperationSerializer, responses={201: TransactionSerializer, 200: TransactionSerializer}, parameters=[IDEMPOTENCY_HEADER])
    @action(detail=False, methods=["post"])
    def deposit(self, request):
        return self._operate(request, TransactionType.DEPOSIT)

    @extend_schema(summary="Retrait", request=OperationSerializer, responses={201: TransactionSerializer, 200: TransactionSerializer}, parameters=[IDEMPOTENCY_HEADER])
    @action(detail=False, methods=["post"])
    def withdraw(self, request):
        return self._operate(request, TransactionType.WITHDRAWAL)
