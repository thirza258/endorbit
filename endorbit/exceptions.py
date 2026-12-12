from rest_framework.views import exception_handler


def api_exception_handler(exc, context):
    """Normalise DRF error envelopes for the SPA."""
    response = exception_handler(exc, context)
    if response is None:
        return response

    data = response.data
    message = "Something went wrong."
    if isinstance(data, dict):
        detail = data.get("detail")
        if detail is not None:
            message = str(detail)
        else:
            field, errors = next(iter(data.items()))
            if isinstance(errors, (list, tuple)):
                message = f"{field}: {errors[0]}" if field != "detail" else str(errors[0])
            else:
                message = f"{field}: {errors}"
    elif isinstance(data, list) and data:
        message = str(data[0])

    response.data = {"detail": message, "errors": data}
    return response