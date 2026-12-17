from rest_framework.pagination import PageNumberPagination


class StandardPagination(PageNumberPagination):
    """`?page=` and `?page_size=` (10 by default, 100 at most)."""

    page_size = 10
    page_size_query_param = "page_size"
    max_page_size = 100
