"""OpenAPI post-processing: documents errors and permissions on every endpoint.

Each operation gets the error responses it can really return and a sentence
saying who may call it, so nothing has to be repeated in the views.
"""

ERROR = {"$ref": "#/components/schemas/Error"}
FIELD_ERRORS = {
    "oneOf": [
        ERROR,
        {
            "type": "object",
            "description": "Erreurs par champ.",
            "additionalProperties": {"type": "array", "items": {"type": "string"}},
        },
    ]
}
BUSINESS_CODES = {
    "/transactions/deposit/": "invalid_amount, amount_above_limit, client_inactive, amount_too_large",
    "/transactions/withdraw/": "invalid_amount, amount_above_limit, client_inactive, insufficient_funds",
    "/transactions/preview/": "invalid_amount, amount_above_limit, client_inactive, insufficient_funds, amount_too_large",
    "/users/{id}/deactivate/": "self_deactivation, last_admin",
}


def _response(description: str, schema: dict = ERROR) -> dict:
    return {"description": description, "content": {"application/json": {"schema": schema}}}


def add_errors_and_permissions(result, generator, request, public):
    schemas = result.setdefault("components", {}).setdefault("schemas", {})
    schemas.setdefault(
        "Error",
        {
            "type": "object",
            "description": "Refus avec un message affichable et un code stable.",
            "properties": {"detail": {"type": "string"}, "code": {"type": "string"}},
            "required": ["detail"],
        },
    )
    for path, operations in result.get("paths", {}).items():
        for method, operation in operations.items():
            if method not in {"get", "post", "patch"}:
                continue
            responses = operation["responses"]
            admin_only = path.startswith("/api/v1/users/")
            if operation.get("security"):
                responses.setdefault("401", _response("Jeton absent ou expiré, ou compte désactivé."))
                access = "ADMIN uniquement." if admin_only else "ADMIN : toutes les données. AGENT : ses propres clients uniquement."
                if path.endswith(("/auth/me/", "/auth/password/")):
                    access = "tout utilisateur connecté."
                operation["description"] = f"{operation.get('description', '').strip()}\n\n**Accès** : {access}".strip()
            if admin_only:
                responses.setdefault("403", _response("Réservé aux administrateurs."))
            if "{id}" in path:
                responses.setdefault("404", _response("Introuvable, ou hors du périmètre de l'agent."))
            if "requestBody" in operation or operation.get("parameters") or path in BUSINESS_CODES:
                codes = next((c for suffix, c in BUSINESS_CODES.items() if path.endswith(suffix)), None)
                text = "Donnée invalide." + (f" Codes métier : {codes}." if codes else "")
                if method != "get" or any(p.get("in") == "query" for p in operation.get("parameters", [])):
                    responses.setdefault("400", _response(text, FIELD_ERRORS))
            if path.endswith(("/deposit/", "/withdraw/")):
                responses.setdefault("409", _response("Clé d'idempotence déjà utilisée pour une autre opération (`idempotency_conflict`)."))
            if path.endswith("/auth/login/"):
                responses["401"] = _response("Email ou mot de passe incorrect, ou compte désactivé.")
                responses["429"] = _response("Trop de tentatives sur ce compte ou depuis cette connexion.")
    return result
