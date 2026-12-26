"""Phase 13 unified commerce schema: expanded catalogue, customer profiles, addresses, favorites, multi-item orders."""
from __future__ import annotations

from alembic import op
import sqlalchemy as sa

revision = "0011_phase13_unified_commerce"
down_revision = "0010_phase11b_distributed_state"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "commerce_restaurants",
        sa.Column("restaurant_id", sa.String(length=64), primary_key=True),
        sa.Column("name", sa.String(length=160), nullable=False),
        sa.Column("cuisines_json", sa.Text(), nullable=False),
        sa.Column("image_url", sa.Text(), nullable=False),
        sa.Column("lat", sa.Float(), nullable=False),
        sa.Column("lon", sa.Float(), nullable=False),
        sa.Column("campus_zone_id", sa.String(length=64), nullable=False),
        sa.Column("address", sa.Text(), nullable=False),
        sa.Column("estimated_kpt_mins", sa.Float(), nullable=False),
        sa.Column("operating_hours", sa.String(length=64), nullable=False),
        sa.Column("price_for_two_paise", sa.Integer(), nullable=False),
        sa.Column("rating_demo", sa.Float(), nullable=False),
        sa.Column("promo_badge", sa.String(length=128), nullable=False),
        sa.Column("is_veg_only", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("available", sa.Boolean(), nullable=False, server_default=sa.text("true")),
    )

    op.create_table(
        "commerce_menu_items",
        sa.Column("item_id", sa.String(length=80), primary_key=True),
        sa.Column(
            "restaurant_id",
            sa.String(length=64),
            sa.ForeignKey("commerce_restaurants.restaurant_id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("name", sa.String(length=180), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("category", sa.String(length=64), nullable=False),
        sa.Column("price_paise", sa.Integer(), nullable=False),
        sa.Column("image_url", sa.Text(), nullable=False),
        sa.Column("estimated_kpt_mins", sa.Float(), nullable=False),
        sa.Column("freshness_limit_mins", sa.Float(), nullable=False),
        sa.Column("freshness_profile", sa.String(length=48), nullable=False),
        sa.Column("dietary_type", sa.String(length=16), nullable=False),
        sa.Column("available", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("variants_json", sa.Text(), nullable=False),
        sa.Column("addons_json", sa.Text(), nullable=False),
        sa.Column("rating_demo", sa.Float(), nullable=False),
    )
    op.create_index("ix_commerce_menu_items_restaurant", "commerce_menu_items", ["restaurant_id"])

    op.create_table(
        "customer_profiles",
        sa.Column("customer_id", sa.String(length=64), primary_key=True),
        sa.Column("email", sa.String(length=180), nullable=False, unique=True),
        sa.Column("full_name", sa.String(length=160), nullable=False),
        sa.Column("phone", sa.String(length=32), nullable=True),
        sa.Column("dietary_preference", sa.String(length=24), nullable=False, server_default="ALL"),
        sa.Column("updated_at_epoch", sa.Float(), nullable=False),
    )

    op.create_table(
        "customer_addresses",
        sa.Column("address_id", sa.String(length=64), primary_key=True),
        sa.Column("customer_id", sa.String(length=64), nullable=False),
        sa.Column("label", sa.String(length=64), nullable=False),
        sa.Column("display_address", sa.Text(), nullable=False),
        sa.Column("lat", sa.Float(), nullable=False),
        sa.Column("lon", sa.Float(), nullable=False),
        sa.Column("campus_zone_id", sa.String(length=64), nullable=False),
        sa.Column("is_default", sa.Boolean(), nullable=False, server_default=sa.text("false")),
    )
    op.create_index("ix_customer_addresses_customer", "customer_addresses", ["customer_id"])

    op.create_table(
        "customer_favorites",
        sa.Column("customer_id", sa.String(length=64), nullable=False),
        sa.Column("restaurant_id", sa.String(length=64), nullable=False),
        sa.Column("created_at_epoch", sa.Float(), nullable=False),
        sa.PrimaryKeyConstraint("customer_id", "restaurant_id"),
    )

    op.create_table(
        "unified_orders",
        sa.Column("order_id", sa.String(length=64), primary_key=True),
        sa.Column("customer_id", sa.String(length=64), nullable=False),
        sa.Column("restaurant_id", sa.String(length=64), nullable=False),
        sa.Column("restaurant_name", sa.String(length=160), nullable=False),
        sa.Column("status", sa.String(length=32), nullable=False),
        sa.Column("delivery_mode", sa.String(length=24), nullable=False),
        sa.Column("payment_method", sa.String(length=32), nullable=False),
        sa.Column("payment_status", sa.String(length=32), nullable=False),
        sa.Column("idempotency_key", sa.String(length=128), nullable=True, unique=True),
        sa.Column("subtotal_paise", sa.Integer(), nullable=False),
        sa.Column("discount_paise", sa.Integer(), nullable=False),
        sa.Column("delivery_fee_paise", sa.Integer(), nullable=False),
        sa.Column("platform_fee_paise", sa.Integer(), nullable=False),
        sa.Column("tax_paise", sa.Integer(), nullable=False),
        sa.Column("total_paise", sa.Integer(), nullable=False),
        sa.Column("assigned_rider_id", sa.String(length=64), nullable=True),
        sa.Column("batch_id", sa.String(length=64), nullable=True),
        sa.Column("strategy_selected", sa.String(length=64), nullable=False),
        sa.Column("predicted_prep_mins", sa.Float(), nullable=False),
        sa.Column("predicted_eta_mins", sa.Float(), nullable=False),
        sa.Column("freshness_score", sa.Float(), nullable=False),
        sa.Column("route_distance_km", sa.Float(), nullable=False),
        sa.Column("pooling_eligible", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("scheduled_target_iso", sa.String(length=64), nullable=True),
        sa.Column("kitchen_release_iso", sa.String(length=64), nullable=True),
        sa.Column("destination_json", sa.Text(), nullable=False),
        sa.Column("payload_json", sa.Text(), nullable=False),
        sa.Column("created_at_epoch", sa.Float(), nullable=False),
        sa.Column("updated_at_epoch", sa.Float(), nullable=False),
    )
    op.create_index("ix_unified_orders_customer", "unified_orders", ["customer_id"])
    op.create_index("ix_unified_orders_status", "unified_orders", ["status"])

    op.create_table(
        "unified_order_items",
        sa.Column("line_id", sa.String(length=64), primary_key=True),
        sa.Column(
            "order_id",
            sa.String(length=64),
            sa.ForeignKey("unified_orders.order_id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("item_id", sa.String(length=80), nullable=False),
        sa.Column("item_name", sa.String(length=180), nullable=False),
        sa.Column("quantity", sa.Integer(), nullable=False),
        sa.Column("unit_price_paise", sa.Integer(), nullable=False),
        sa.Column("line_total_paise", sa.Integer(), nullable=False),
        sa.Column("variant_name", sa.String(length=64), nullable=True),
        sa.Column("addons_json", sa.Text(), nullable=False),
        sa.Column("special_instructions", sa.Text(), nullable=True),
    )
    op.create_index("ix_unified_order_items_order", "unified_order_items", ["order_id"])

    op.create_table(
        "payment_simulations",
        sa.Column("payment_id", sa.String(length=64), primary_key=True),
        sa.Column(
            "order_id",
            sa.String(length=64),
            sa.ForeignKey("unified_orders.order_id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("method", sa.String(length=32), nullable=False),
        sa.Column("amount_paise", sa.Integer(), nullable=False),
        sa.Column("status", sa.String(length=32), nullable=False),
        sa.Column("simulated_ref", sa.String(length=64), nullable=False),
        sa.Column("created_at_epoch", sa.Float(), nullable=False),
    )


def downgrade() -> None:
    op.drop_table("payment_simulations")
    op.drop_table("unified_order_items")
    op.drop_table("unified_orders")
    op.drop_table("customer_favorites")
    op.drop_table("customer_addresses")
    op.drop_table("customer_profiles")
    op.drop_table("commerce_menu_items")
    op.drop_table("commerce_restaurants")
