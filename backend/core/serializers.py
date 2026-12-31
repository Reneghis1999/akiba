from rest_framework import serializers


class ErrorSerializer(serializers.Serializer):
    """Refusal with a message for the operator and a stable machine code."""

    detail = serializers.CharField(help_text="Message affichable, en français.")
    code = serializers.CharField(required=False, help_text="Code stable, par exemple `insufficient_funds`.")


class HealthSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=["ok", "degraded"])
    database = serializers.ChoiceField(choices=["ok", "unavailable"])
