from django.contrib import admin

from .models import Budget, BudgetItem, Installment, LabOrder, Payment


class BudgetItemInline(admin.TabularInline):
    model = BudgetItem
    extra = 0
    fields = ["order", "tooth", "treatment", "quantity", "unit_price", "discount_percent", "status", "technique"]
    autocomplete_fields = ["treatment"]


class InstallmentInline(admin.TabularInline):
    model = Installment
    extra = 0
    fields = ["order", "number", "label", "due_date", "amount", "notes"]


class PaymentInline(admin.TabularInline):
    model = Payment
    extra = 0
    fields = ["paid_at", "installment", "amount", "method", "reference", "notes"]
    readonly_fields = ["created_at"]


class LabOrderInline(admin.TabularInline):
    model = LabOrder
    extra = 0
    fields = ["code", "lab_name", "description", "status", "sent_date", "due_date", "cost"]


@admin.register(Budget)
class BudgetAdmin(admin.ModelAdmin):
    list_display = ["code", "patient", "professional", "status", "issue_date", "valid_until"]
    list_filter = ["status", "issue_date", "coverage_name"]
    search_fields = ["code", "patient__first_name", "patient__last_name", "patient__document_number"]
    autocomplete_fields = ["patient", "professional"]
    readonly_fields = ["gross_total", "discount_total", "total", "paid_total", "balance"]
    inlines = [BudgetItemInline, InstallmentInline, PaymentInline, LabOrderInline]

    @admin.display(description="Total bruto")
    def gross_total(self, obj):
        return obj.gross_total

    @admin.display(description="Descuentos")
    def discount_total(self, obj):
        return obj.discount_total

    @admin.display(description="Total")
    def total(self, obj):
        return obj.total

    @admin.display(description="Pagado")
    def paid_total(self, obj):
        return obj.paid_total

    @admin.display(description="Saldo")
    def balance(self, obj):
        return obj.balance


@admin.register(BudgetItem)
class BudgetItemAdmin(admin.ModelAdmin):
    list_display = ["budget", "tooth", "treatment", "unit_price", "discount_percent", "status"]
    list_filter = ["status", "tooth"]
    search_fields = ["budget__code", "treatment__name", "treatment__code"]
    autocomplete_fields = ["treatment", "budget"]


@admin.register(Installment)
class InstallmentAdmin(admin.ModelAdmin):
    list_display = ["budget", "number", "label", "due_date", "amount"]
    search_fields = ["budget__code", "label"]
    autocomplete_fields = ["budget"]


@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):
    list_display = ["budget", "paid_at", "amount", "method", "reference", "recorded_by"]
    list_filter = ["method", "paid_at"]
    search_fields = ["budget__code", "reference"]
    autocomplete_fields = ["budget", "installment"]


@admin.register(LabOrder)
class LabOrderAdmin(admin.ModelAdmin):
    list_display = ["code", "lab_name", "budget", "status", "sent_date", "due_date", "cost"]
    list_filter = ["status", "lab_name"]
    search_fields = ["code", "lab_name", "description", "budget__code"]
    autocomplete_fields = ["budget", "item"]
