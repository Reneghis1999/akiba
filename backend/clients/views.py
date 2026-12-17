from django.db.models import Q
from drf_spectacular.utils import OpenApiParameter, extend_schema, extend_schema_view
from rest_framework import mixins, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from wallets.serializers import WalletSerializer

from . import services
from .models import Client
from .selectors import clients_for
from .serializers import ClientCreateSerializer, ClientSerializer, ClientUpdateSerializer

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
            terms = Q()
            for word in search.split():
                terms &= (
                    Q(first_name__icontains=word) | Q(last_name__icontains=word) | Q(phone_number__icontains=word)
                    | Q(email__icontains=word) | Q(identity_document_number__icontains=word)
                )
            qs = qs.filter(terms)
        if (active := params.get("is_active")) in {"true", "false"}:
            qs = qs.filter(is_active=active == "true")
        if gender := params.get("gender"):
            qs = qs.filter(gender=gender)
        if (agent := params.get("created_by")) and self.request.user.is_admin:
            qs = qs.filter(created_by_id=agent)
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
