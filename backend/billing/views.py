from django.db import transaction
from django.shortcuts import get_object_or_404
from rest_framework import filters, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response

from .models import Budget, BudgetItem, Installment, Payment
from .serializers import (
    AddBudgetItemSerializer,
    AddPaymentSerializer,
    BudgetDetailSerializer,
    BudgetListSerializer,
)


class BudgetViewSet(viewsets.ReadOnlyModelViewSet):
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = [
        "code",
        "patient__first_name",
        "patient__last_name",
        "patient__document_number",
        "professional__user__full_name",
    ]
    ordering_fields = ["created_at", "issue_date", "updated_at"]
    ordering = ["-created_at"]

    def get_serializer_class(self):
        if self.action == "list":
            return BudgetListSerializer
        return BudgetDetailSerializer

    def get_queryset(self):
        queryset = (
            Budget.objects.select_related("patient", "clinic", "professional__user")
            .prefetch_related(
                "items__treatment",
                "installments__payments",
                "payments",
                "lab_orders",
            )
            .all()
        )
        status_param = self.request.query_params.get("status")
        if status_param:
            queryset = queryset.filter(status=status_param)
        patient = self.request.query_params.get("patient")
        if patient:
            queryset = queryset.filter(patient_id=patient)
        return queryset

    def _detail_response(self, budget, http_status=status.HTTP_200_OK):
        budget = self.get_queryset().get(pk=budget.pk)
        return Response(BudgetDetailSerializer(budget).data, status=http_status)

    @action(detail=True, methods=["post"], url_path="items")
    def add_item(self, request, pk=None):
        budget = self.get_object()
        payload = AddBudgetItemSerializer(data=request.data)
        payload.is_valid(raise_exception=True)
        data = payload.validated_data
        treatment = data.pop("treatment")
        last_order = budget.items.order_by("-order").values_list("order", flat=True).first() or 0
        BudgetItem.objects.create(
            budget=budget,
            treatment=treatment,
            unit_price=treatment.price,
            order=last_order + 1,
            **data,
        )
        budget.save(update_fields=["updated_at"])
        return self._detail_response(budget, status.HTTP_201_CREATED)

    @action(detail=True, methods=["patch"], url_path=r"items/(?P<item_id>\d+)")
    def update_item(self, request, pk=None, item_id=None):
        budget = self.get_object()
        item = get_object_or_404(BudgetItem, pk=item_id, budget=budget)
        new_status = request.data.get("status")
        valid_statuses = {choice for choice, _ in BudgetItem.Status.choices}
        if new_status not in valid_statuses:
            raise ValidationError({"status": "Estado clínico inválido."})
        item.status = new_status
        item.save(update_fields=["status"])
        budget.save(update_fields=["updated_at"])
        return self._detail_response(budget)

    @action(detail=True, methods=["post"], url_path="payments")
    @transaction.atomic
    def add_payment(self, request, pk=None):
        budget = self.get_object()
        payload = AddPaymentSerializer(data=request.data, context={"budget": budget})
        payload.is_valid(raise_exception=True)
        data = payload.validated_data
        Payment.objects.create(budget=budget, recorded_by=request.user, **data)
        budget.save(update_fields=["updated_at"])
        return self._detail_response(budget, status.HTTP_201_CREATED)
