from django.db.models import Q
from drf_spectacular.utils import OpenApiParameter, extend_schema, extend_schema_view
from rest_framework import generics, mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from core.permissions import IsAdmin
from dashboard.serializers import AgentActivitySerializer

from . import services
from .models import User
from .serializers import (
    AgentCreateSerializer,
    AgentUpdateSerializer,
    LoginSerializer,
    LogoutSerializer,
    OwnPasswordSerializer,
    PasswordResetSerializer,
    RefreshSerializer,
    TokenPairSerializer,
    UserSerializer,
)
from .throttling import LoginAccountHourlyThrottle, LoginAccountThrottle, LoginAddressThrottle, OwnPasswordThrottle


@extend_schema(tags=["Authentification"], summary="Connexion (email + mot de passe)")
class LoginView(TokenObtainPairView):
    serializer_class = LoginSerializer
    throttle_classes = [LoginAccountThrottle, LoginAccountHourlyThrottle, LoginAddressThrottle]


@extend_schema(tags=["Authentification"], summary="Renouveler le jeton d'accès")
class RefreshView(TokenRefreshView):
    serializer_class = RefreshSerializer


class LogoutView(APIView):
    """Blacklists the refresh token. Works even if the access token expired."""

    authentication_classes = []
    permission_classes = [AllowAny]

    @extend_schema(tags=["Authentification"], summary="Déconnexion", request=LogoutSerializer, responses={204: None})
    def post(self, request):
        serializer = LogoutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            RefreshToken(serializer.validated_data["refresh"]).blacklist()
        except TokenError:
            pass  # already invalid: the session is over either way
        return Response(status=status.HTTP_204_NO_CONTENT)


@extend_schema(tags=["Authentification"], summary="Utilisateur connecté")
class MeView(generics.RetrieveAPIView):
    permission_classes = [IsAuthenticated]  # also answers someone who still has to choose a password
    serializer_class = UserSerializer

    def get_object(self):
        return self.request.user


class OwnPasswordView(APIView):
    """Changes one's own password. Every other session ends; this one goes on with the new tokens."""

    permission_classes = [IsAuthenticated]
    throttle_classes = [OwnPasswordThrottle]

    @extend_schema(
        tags=["Authentification"],
        summary="Changer son propre mot de passe (ferme ses autres sessions)",
        request=OwnPasswordSerializer,
        responses=TokenPairSerializer,
    )
    def post(self, request):
        serializer = OwnPasswordSerializer(request.user, data=request.data)
        serializer.is_valid(raise_exception=True)
        return Response(services.change_own_password(user=request.user, password=serializer.validated_data["password"]))


@extend_schema_view(
    list=extend_schema(
        summary="Lister les utilisateurs",
        parameters=[
            OpenApiParameter("search", str, description="Nom, prénom ou email"),
            OpenApiParameter("role", str, enum=["ADMIN", "AGENT"]),
            OpenApiParameter("is_active", bool),
        ],
    ),
    retrieve=extend_schema(summary="Détail d'un utilisateur"),
    create=extend_schema(summary="Créer un agent", request=AgentCreateSerializer, responses={201: UserSerializer}),
    partial_update=extend_schema(summary="Modifier nom, prénom et email", request=AgentUpdateSerializer, responses=UserSerializer),
)
@extend_schema(tags=["Agents (ADMIN)"])
class UserViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.CreateModelMixin,
    mixins.UpdateModelMixin,
    viewsets.GenericViewSet,
):
    """ADMIN only. No delete: accounts with history are deactivated, never removed."""

    permission_classes = [IsAdmin]
    queryset = User.objects.none()
    http_method_names = ["get", "post", "patch", "head", "options"]

    def get_queryset(self):
        qs = User.objects.all().order_by("-created_at")
        params = self.request.query_params
        if search := params.get("search", "").strip():
            qs = qs.filter(
                Q(first_name__icontains=search) | Q(last_name__icontains=search) | Q(email__icontains=search)
            )
        if role := params.get("role"):
            qs = qs.filter(role=role)
        if (active := params.get("is_active")) in {"true", "false"}:
            qs = qs.filter(is_active=active == "true")
        return qs

    def get_serializer_class(self):
        if self.action == "create":
            return AgentCreateSerializer
        if self.action == "partial_update":
            return AgentUpdateSerializer
        return UserSerializer

    @extend_schema(summary="Activer un compte", request=None, responses=UserSerializer)
    @action(detail=True, methods=["post"])
    def activate(self, request, pk=None):
        user = services.set_active(user=self.get_object(), active=True, actor=request.user)
        return Response(UserSerializer(user).data)

    @extend_schema(summary="Désactiver un compte (révoque ses sessions)", request=None, responses=UserSerializer)
    @action(detail=True, methods=["post"])
    def deactivate(self, request, pk=None):
        user = services.set_active(user=self.get_object(), active=False, actor=request.user)
        return Response(UserSerializer(user).data)

    @extend_schema(
        summary="Donner un nouveau mot de passe (révoque ses sessions)",
        request=PasswordResetSerializer,
        responses=UserSerializer,
    )
    @action(detail=True, methods=["post"])
    def password(self, request, pk=None):
        target = self.get_object()
        serializer = PasswordResetSerializer(target, data=request.data)
        serializer.is_valid(raise_exception=True)
        user = services.reset_password(user=target, password=serializer.validated_data["password"], actor=request.user)
        return Response(UserSerializer(user).data)

    @extend_schema(summary="Activité d'un utilisateur", responses=AgentActivitySerializer)
    @action(detail=True, methods=["get"])
    def activity(self, request, pk=None):
        from dashboard.services import agent_activity

        return Response(agent_activity(self.get_object()))
