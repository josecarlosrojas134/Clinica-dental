from django.urls import path

from .views import BudgetViewSet

urlpatterns = [
    path(
        "<int:pk>/items/",
        BudgetViewSet.as_view({"post": "add_item"}),
        name="budget-add-item",
    ),
    path(
        "<int:pk>/items/<int:item_id>/",
        BudgetViewSet.as_view({"patch": "update_item"}),
        name="budget-update-item",
    ),
    path(
        "<int:pk>/payments/",
        BudgetViewSet.as_view({"post": "add_payment"}),
        name="budget-add-payment",
    ),
]
