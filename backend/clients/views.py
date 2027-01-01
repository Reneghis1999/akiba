from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema, extend_schema_view
from rest_framework import mixins, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from core.params import search_filter, uuid_param
from documents.http import csv_response, pdf_response
from documents.pdf import statement_pdf
from documents.serializers import StatementQuerySerializer, StatementSerializer
from documents.services import build_statement, statement_csv
from wallets.serializers import WalletSerializer

from . import services
from .models import Client
from .selectors import clients_for, recipients_for
from .serializers import ClientCreateSerializer, ClientSerializer, ClientUpdateSerializer, RecipientSerializer
from .throttling import RecipientPhoneThrottle

ORDERINGS = {"created_at", "-created_at", "last_name", "-last_name", "balance", "-balance"}


@extend_schema_view(
    list=extend_schema(
        summary="Lister les clients",
        parameters=[
            OpenApiParameter("search", str, description="Nom, prénom, téléphone, email ou n° de pièce"),
            OpenApiParameter("is_active", bool),
            OpenApiParameter("gender", str, enum=["MALE", "FEMALE"]),
            OpenApiParameter("created_by", str, description="UUID de l'agent (ADMIN)"),
            OpenApiParameter("ordering", str, enum=sorted(ORDERINGS)),
        ],
    ),
    retrieve=extend_schema(summary="Fiche client"),
    create=extend_schema(summary="Enregistrer un client (ouvre son wallet)", request=ClientCreateSerializer, responses={201: ClientSerializer}),
    partial_update=extend_schema(summary="Modifier coordonnées ou statut", request=ClientUpdateSerializer, responses=ClientSerializer),
)
@extend_schema(tags=["Clients"])
class ClientViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.CreateModelMixin,
    mixins.UpdateModelMixin,
    viewsets.GenericViewSet,
):
    queryset = Client.objects.none()
    http_method_names = ["get", "post", "patch", "head", "options"]

    def get_queryset(self):
        qs = clients_for(self.request.user)
        if self.action != "list":
            return qs
        params = self.request.query_params
        if search := params.get("search", "").strip():
            qs = qs.filter(search_filter(
                search, fields=["first_name", "last_name", "email", "identity_document_number"], phone="phone_number"
            ))
        if (active := params.get("is_active")) in {"true", "false"}:
            qs = qs.filter(is_active=active == "true")
        if gender := params.get("gender"):
            qs = qs.filter(gender=gender)
        if (agent := params.get("created_by")) and self.request.user.is_admin:
            qs = qs.filter(created_by_id=uuid_param(agent, "created_by"))
        ordering = params.get("ordering", "-created_at")
        if ordering in ORDERINGS:
            qs = qs.order_by(ordering.replace("balance", "wallet__balance"), "-created_at")
        return qs

    def get_serializer_class(self):
        if self.action == "create":
            return ClientCreateSerializer
        if self.action == "partial_update":
            return ClientUpdateSerializer
        return ClientSerializer

    def perform_create(self, serializer):
        serializer.instance = services.create_client(created_by=self.request.user, **serializer.validated_data)

    def perform_update(self, serializer):
        serializer.instance = services.update_client(client=serializer.instance, **serializer.validated_data)

    @extend_schema(summary="Wallet du client", responses=WalletSerializer)
    @action(detail=True, methods=["get"])
    def wallet(self, request, pk=None):
        client: Client = self.get_object()
        return Response(WalletSerializer(client.wallet).data)

    @extend_schema(
        summary="Chercher le bénéficiaire d'un transfert",
        description=(
            "Les clients de l'agent par nom ou par téléphone ; tout autre client AKIBA par son numéro complet seulement. "
            "Huit résultats au plus, jamais de solde."
        ),
        parameters=[OpenApiParameter("search", str, required=True)],
        responses=RecipientSerializer(many=True),
        filters=False,
    )
    @action(detail=True, methods=["get"], pagination_class=None, throttle_classes=[RecipientPhoneThrottle])
    def recipients(self, request, pk=None):
        found = recipients_for(request.user, self.get_object(), request.query_params.get("search", ""))
        return Response(RecipientSerializer(found, many=True).data)

    def _statement(self, request):
        query = StatementQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        return build_statement(client=self.get_object(), generated_by=request.user, **query.validated_data)

    @extend_schema(
        summary="Relevé de compte sur une période",
        description="Toutes les opérations de la période, sans pagination, avec solde d'ouverture et de clôture.",
        parameters=[StatementQuerySerializer],
        responses=StatementSerializer,
    )
    @action(detail=True, methods=["get"])
    def statement(self, request, pk=None):
        return Response(StatementSerializer(self._statement(request)).data)

    @extend_schema(
        summary="Relevé de compte en PDF",
        parameters=[StatementQuerySerializer],
        responses={(200, "application/pdf"): OpenApiTypes.BINARY},
    )
    @action(detail=True, methods=["get"], url_path="statement/pdf")
    def statement_pdf(self, request, pk=None):
        statement = self._statement(request)
        return pdf_response(statement_pdf(statement), f"{statement.filename}.pdf")

    @extend_schema(
        summary="Relevé de compte en CSV",
        parameters=[StatementQuerySerializer],
        responses={(200, "text/csv"): OpenApiTypes.STR},
    )
    @action(detail=True, methods=["get"], url_path="statement/csv")
    def statement_csv(self, request, pk=None):
        statement = self._statement(request)
        return csv_response(statement_csv(statement), f"{statement.filename}.csv")
