from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema, extend_schema_view
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from core.dates import day_bounds
from core.params import date_param, search_filter, uuid_param
from documents.http import pdf_response
from documents.pdf import receipt_pdf

from .models import TRANSFERS, Transaction, TransactionType
from .serializers import (
    OperationPreviewSerializer,
    OperationSerializer,
    PreviewRequestSerializer,
    TransactionSerializer,
    TransferSerializer,
)
from .services import perform_operation, preview_operation

IDEMPOTENCY_HEADER = OpenApiParameter(
    "Idempotency-Key", str, location=OpenApiParameter.HEADER, required=False,
    description="UUID unique par opération. Rejouer la même clé renvoie la transaction déjà créée.",
)


@extend_schema_view(
    list=extend_schema(
        summary="Historique des transactions",
        parameters=[
            OpenApiParameter("search", str, description="Référence, nom ou téléphone du client"),
            OpenApiParameter("type", str, enum=[*TransactionType.values, "TRANSFER"], description="TRANSFER : envoyés et reçus"),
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
        qs = Transaction.objects.select_related("wallet__client", "counterparty_wallet__client", "performed_by")
        if not user.is_admin:
            # An agent sees the complete history of the clients in their portfolio.
            qs = qs.filter(wallet__client__created_by=user)
        if self.action != "list":
            return qs
        params = self.request.query_params
        if search := params.get("search", "").strip():
            qs = qs.filter(search_filter(
                search,
                fields=[
                    "reference", "wallet__client__first_name", "wallet__client__last_name",
                    "counterparty_wallet__client__first_name", "counterparty_wallet__client__last_name",
                ],
                phone="wallet__client__phone_number",
            ))
        if (kind := params.get("type")) == "TRANSFER":
            qs = qs.filter(transaction_type__in=TRANSFERS)
        elif kind in TransactionType.values:
            qs = qs.filter(transaction_type=kind)
        if client := params.get("client"):
            qs = qs.filter(wallet__client_id=uuid_param(client, "client"))
        if (agent := params.get("performed_by")) and user.is_admin:
            qs = qs.filter(performed_by_id=uuid_param(agent, "performed_by"))
        if after := params.get("created_after"):
            qs = qs.filter(created_at__gte=day_bounds(date_param(after, "created_after"))[0])
        if before := params.get("created_before"):
            qs = qs.filter(created_at__lt=day_bounds(date_param(before, "created_before"))[1])
        return qs.order_by("-created_at")

    @extend_schema(
        summary="Aperçu d'une opération avant confirmation",
        description="Applique les mêmes contrôles que l'opération réelle et renvoie le solde avant et après. N'enregistre rien.",
        request=PreviewRequestSerializer,
        responses=OperationPreviewSerializer,
    )
    @action(detail=False, methods=["post"])
    def preview(self, request):
        serializer = PreviewRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        return Response(OperationPreviewSerializer(preview_operation(actor=request.user, **serializer.validated_data)).data)

    @extend_schema(
        summary="Reçu PDF d'une transaction enregistrée",
        responses={(200, "application/pdf"): OpenApiTypes.BINARY},
    )
    @action(detail=True, methods=["get"])
    def receipt(self, request, pk=None):
        record = self.get_object()
        return pdf_response(receipt_pdf(record), f"recu-{record.reference}.pdf")

    def _operate(self, request, transaction_type: str, serializer_class=OperationSerializer):
        serializer = serializer_class(data=request.data)
        serializer.is_valid(raise_exception=True)
        key = request.headers.get("Idempotency-Key")
        result = perform_operation(
            actor=request.user,
            **serializer.validated_data,
            transaction_type=transaction_type,
            idempotency_key=uuid_param(key, "Idempotency-Key") if key else None,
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

    @extend_schema(
        summary="Transfert entre deux clients",
        description="Débite le client et crédite le bénéficiaire ensemble, sous une même référence. Renvoie le côté de l'expéditeur.",
        request=TransferSerializer, responses={201: TransactionSerializer, 200: TransactionSerializer}, parameters=[IDEMPOTENCY_HEADER],
    )
    @action(detail=False, methods=["post"])
    def transfer(self, request):
        return self._operate(request, TransactionType.TRANSFER_OUT, TransferSerializer)
