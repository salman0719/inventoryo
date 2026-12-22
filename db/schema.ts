import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

/**
 * Approved at Gate C: docs/decisions/0007-gate-c-approval.md, summarised in
 * docs/database-schema.md and docs/technical-architecture.md.
 *
 * Rules encoded here, not in the application:
 * - every business-owned row carries business_id, and parent references are
 *   composite (business_id, parent_id) so a cross-tenant reference is impossible;
 * - stock is never a column: it is the sum of stock_movements deltas (see the
 *   product_stock view added by the RLS migration);
 * - there is at most one open purchase order per supplier.
 *
 * References to auth.users (business_members.user_id, stock_movements.created_by,
 * purchase_receipts.received_by) are added by the RLS migration rather than here,
 * because Drizzle must not try to create or own the auth schema.
 */

export const businesses = pgTable(
  "businesses",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    businessType: text("business_type").notNull(),
    currencyCode: text("currency_code").notNull().default("AUD"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    check(
      "businesses_business_type_check",
      sql`${t.businessType} in ('cafe', 'retail', 'other')`,
    ),
    check(
      "businesses_currency_code_check",
      sql`char_length(${t.currencyCode}) = 3`,
    ),
  ],
);

export const businessMembers = pgTable(
  "business_members",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    businessId: uuid("business_id")
      .notNull()
      .references(() => businesses.id, { onDelete: "cascade" }),
    userId: uuid("user_id").notNull(),
    role: text("role").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("business_members_business_user_key").on(
      t.businessId,
      t.userId,
    ),
    index("business_members_user_idx").on(t.userId),
    check(
      "business_members_role_check",
      sql`${t.role} in ('owner', 'staff', 'viewer')`,
    ),
  ],
);

/**
 * Invite by link (decision 0019). Only the SHA-256 of a token is stored, a row is
 * single use, and the business is fixed when the link is minted, so a forwarded link
 * cannot be retargeted. `created_by` and `used_by` reference auth.users in the
 * migration, not here, for the same reason as business_members. Direct writes are
 * revoked; the `private.business_invite_*` functions are the only paths.
 */
export const businessInvites = pgTable(
  "business_invites",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    businessId: uuid("business_id")
      .notNull()
      .references(() => businesses.id, { onDelete: "cascade" }),
    role: text("role").notNull(),
    tokenHash: text("token_hash").notNull(),
    /** The one address the link is for (0020); null only on a pre-0030 link. */
    email: text("email"),
    createdBy: uuid("created_by"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    usedBy: uuid("used_by"),
  },
  (t) => [
    uniqueIndex("business_invites_token_hash_key").on(t.tokenHash),
    index("business_invites_business_idx").on(t.businessId),
    check("business_invites_role_check", sql`${t.role} in ('staff', 'viewer')`),
    check(
      "business_invites_token_hash_check",
      sql`${t.tokenHash} ~ '^[0-9a-f]{64}$'`,
    ),
    check(
      "business_invites_email_check",
      sql`${t.email} is null or (${t.email} = lower(btrim(${t.email})) and ${t.email} ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$')`,
    ),
  ],
);

export const categories = pgTable(
  "categories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    businessId: uuid("business_id")
      .notNull()
      .references(() => businesses.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    // Referenced by products' composite foreign key.
    uniqueIndex("categories_business_id_key").on(t.businessId, t.id),
    uniqueIndex("categories_business_name_key").on(
      t.businessId,
      sql`lower(${t.name})`,
    ),
  ],
);

export const suppliers = pgTable(
  "suppliers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    businessId: uuid("business_id")
      .notNull()
      .references(() => businesses.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    contactName: text("contact_name"),
    email: text("email"),
    phone: text("phone"),
    address: text("address"),
    notes: text("notes"),
    /** Typical calendar days from ordering to delivery; null when unknown. */
    leadTimeDays: integer("lead_time_days"),
    isArchived: boolean("is_archived").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    // Referenced by products' and purchase_orders' composite foreign keys.
    uniqueIndex("suppliers_business_id_key").on(t.businessId, t.id),
    index("suppliers_business_name_idx").on(t.businessId, t.name),
    check(
      "suppliers_lead_time_days_check",
      sql`${t.leadTimeDays} is null or ${t.leadTimeDays} between 0 and 365`,
    ),
  ],
);

export const products = pgTable(
  "products",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    businessId: uuid("business_id")
      .notNull()
      .references(() => businesses.id, { onDelete: "cascade" }),
    categoryId: uuid("category_id"),
    name: text("name").notNull(),
    sku: text("sku").notNull(),
    /** A manufacturer barcode; not unique because pack sizes can share one. */
    barcode: text("barcode"),
    description: text("description"),
    unitOfMeasure: text("unit_of_measure").notNull().default("ea"),
    costPrice: numeric("cost_price", { precision: 12, scale: 2 })
      .notNull()
      .default("0"),
    sellingPrice: numeric("selling_price", { precision: 12, scale: 2 }),
    reorderLevel: numeric("reorder_level", { precision: 12, scale: 3 })
      .notNull()
      .default("0"),
    /** Reorder suggestions aim for this level; null means twice the reorder level. */
    targetStockLevel: numeric("target_stock_level", {
      precision: 12,
      scale: 3,
    }),
    imagePath: text("image_path"),
    isArchived: boolean("is_archived").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("products_business_sku_key").on(t.businessId, t.sku),
    uniqueIndex("products_business_id_key").on(t.businessId, t.id),
    index("products_business_barcode_idx")
      .on(t.businessId, t.barcode)
      .where(sql`${t.barcode} is not null`),
    index("products_business_archived_name_idx").on(
      t.businessId,
      t.isArchived,
      t.name,
    ),
    check("products_cost_price_check", sql`${t.costPrice} >= 0`),
    check(
      "products_selling_price_check",
      sql`${t.sellingPrice} is null or ${t.sellingPrice} >= 0`,
    ),
    check("products_reorder_level_check", sql`${t.reorderLevel} >= 0`),
    check(
      "products_target_stock_level_check",
      sql`${t.targetStockLevel} is null or ${t.targetStockLevel} >= 0`,
    ),
    foreignKey({
      name: "products_category_fk",
      columns: [t.businessId, t.categoryId],
      foreignColumns: [categories.businessId, categories.id],
    }).onDelete("restrict"),
  ],
);

/**
 * Which suppliers can supply a product, and on what terms.
 *
 * This table is the single source of truth for a product's supplier: the default
 * row replaces the old `products.supplier_id`, and the per-supplier code and lead
 * time live here rather than on the product or the supplier. A product with no
 * default is representable here (the product form refuses to create one that way)
 * so that a supplier can be removed without deleting the product.
 */
export const productSuppliers = pgTable(
  "product_suppliers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    businessId: uuid("business_id")
      .notNull()
      .references(() => businesses.id, { onDelete: "cascade" }),
    productId: uuid("product_id").notNull(),
    supplierId: uuid("supplier_id").notNull(),
    /** The code this supplier uses for the product; the product SKU stays ours. */
    supplierSku: text("supplier_sku"),
    /** Overrides the supplier's default lead time for this product. */
    leadTimeDays: integer("lead_time_days"),
    isDefault: boolean("is_default").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("product_suppliers_business_product_supplier_key").on(
      t.businessId,
      t.productId,
      t.supplierId,
    ),
    // One default per product.
    uniqueIndex("product_suppliers_one_default")
      .on(t.businessId, t.productId)
      .where(sql`${t.isDefault}`),
    // One supplier cannot use the same code for two of our products. The same
    // code at another supplier is a different code.
    uniqueIndex("product_suppliers_code_key")
      .on(t.businessId, t.supplierId, sql`lower(${t.supplierSku})`)
      .where(sql`${t.supplierSku} is not null`),
    index("product_suppliers_business_supplier_idx").on(
      t.businessId,
      t.supplierId,
    ),
    check(
      "product_suppliers_lead_time_days_check",
      sql`${t.leadTimeDays} is null or ${t.leadTimeDays} between 0 and 365`,
    ),
    foreignKey({
      name: "product_suppliers_product_fk",
      columns: [t.businessId, t.productId],
      foreignColumns: [products.businessId, products.id],
    }).onDelete("cascade"),
    foreignKey({
      name: "product_suppliers_supplier_fk",
      columns: [t.businessId, t.supplierId],
      foreignColumns: [suppliers.businessId, suppliers.id],
    }).onDelete("restrict"),
  ],
);

export const stockMovements = pgTable(
  "stock_movements",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    businessId: uuid("business_id")
      .notNull()
      .references(() => businesses.id, { onDelete: "cascade" }),
    productId: uuid("product_id").notNull(),
    movementType: text("movement_type").notNull(),
    quantityDelta: numeric("quantity_delta", {
      precision: 12,
      scale: 3,
    }).notNull(),
    reason: text("reason"),
    referenceType: text("reference_type"),
    referenceId: uuid("reference_id"),
    unitCost: numeric("unit_cost", { precision: 12, scale: 2 }),
    createdBy: uuid("created_by"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("stock_movements_business_product_created_idx").on(
      t.businessId,
      t.productId,
      t.createdAt,
    ),
    check(
      "stock_movements_type_check",
      sql`${t.movementType} in ('opening', 'received', 'stock_in', 'stock_out', 'adjustment')`,
    ),
    check("stock_movements_delta_check", sql`${t.quantityDelta} <> 0`),
    // One adjustment per product per stocktake: the second lock behind the
    // session's status check, at the ledger itself.
    uniqueIndex("stock_movements_stocktake_line_key")
      .on(t.businessId, t.referenceId, t.productId)
      .where(sql`${t.referenceType} = 'stocktake'`),
    foreignKey({
      name: "stock_movements_product_fk",
      columns: [t.businessId, t.productId],
      foreignColumns: [products.businessId, products.id],
    }),
  ],
);

export const purchaseOrders = pgTable(
  "purchase_orders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    businessId: uuid("business_id")
      .notNull()
      .references(() => businesses.id, { onDelete: "cascade" }),
    supplierId: uuid("supplier_id").notNull(),
    orderNumber: text("order_number").notNull(),
    status: text("status").notNull().default("draft"),
    orderedAt: timestamp("ordered_at", { withTimezone: true }),
    expectedDeliveryAt: date("expected_delivery_at"),
    notes: text("notes"),
    /** Set when a partly received order is closed without the balance. */
    closedShortAt: timestamp("closed_short_at", { withTimezone: true }),
    closeReason: text("close_reason"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("purchase_orders_business_number_key").on(
      t.businessId,
      t.orderNumber,
    ),
    uniqueIndex("purchase_orders_business_id_key").on(t.businessId, t.id),
    // Gate A rule: one open order per supplier, enforced here rather than hoped for.
    uniqueIndex("purchase_orders_one_open_per_supplier")
      .on(t.businessId, t.supplierId)
      .where(sql`${t.status} in ('draft', 'ordered', 'partially_received')`),
    check(
      "purchase_orders_status_check",
      sql`${t.status} in ('draft', 'ordered', 'partially_received', 'received', 'cancelled')`,
    ),
    foreignKey({
      name: "purchase_orders_supplier_fk",
      columns: [t.businessId, t.supplierId],
      foreignColumns: [suppliers.businessId, suppliers.id],
    }),
  ],
);

export const purchaseOrderLines = pgTable(
  "purchase_order_lines",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    businessId: uuid("business_id")
      .notNull()
      .references(() => businesses.id, { onDelete: "cascade" }),
    purchaseOrderId: uuid("purchase_order_id").notNull(),
    productId: uuid("product_id").notNull(),
    quantityOrdered: numeric("quantity_ordered", {
      precision: 12,
      scale: 3,
    }).notNull(),
    receivedQuantity: numeric("received_quantity", { precision: 12, scale: 3 })
      .notNull()
      .default("0"),
    unitCost: numeric("unit_cost", { precision: 12, scale: 2 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("purchase_order_lines_order_product_key").on(
      t.purchaseOrderId,
      t.productId,
    ),
    uniqueIndex("purchase_order_lines_business_id_key").on(t.businessId, t.id),
    check("purchase_order_lines_ordered_check", sql`${t.quantityOrdered} > 0`),
    check(
      "purchase_order_lines_received_check",
      sql`${t.receivedQuantity} >= 0 and ${t.receivedQuantity} <= ${t.quantityOrdered}`,
    ),
    foreignKey({
      name: "purchase_order_lines_order_fk",
      columns: [t.businessId, t.purchaseOrderId],
      foreignColumns: [purchaseOrders.businessId, purchaseOrders.id],
    }).onDelete("cascade"),
    foreignKey({
      name: "purchase_order_lines_product_fk",
      columns: [t.businessId, t.productId],
      foreignColumns: [products.businessId, products.id],
    }),
  ],
);

export const purchaseReceipts = pgTable(
  "purchase_receipts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    businessId: uuid("business_id")
      .notNull()
      .references(() => businesses.id, { onDelete: "cascade" }),
    purchaseOrderId: uuid("purchase_order_id").notNull(),
    receivedAt: timestamp("received_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    notes: text("notes"),
    receivedBy: uuid("received_by"),
    idempotencyKey: uuid("idempotency_key").notNull(),
    /** Issued from business_receipt_counters inside the receiving transaction. */
    receiptNumber: text("receipt_number").notNull(),
    /** Optional driver or supplier contact who handed the goods over (D9). */
    deliveredBy: text("delivered_by"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("purchase_receipts_business_idempotency_key").on(
      t.businessId,
      t.idempotencyKey,
    ),
    uniqueIndex("purchase_receipts_business_number_key").on(
      t.businessId,
      t.receiptNumber,
    ),
    check(
      "purchase_receipts_number_check",
      sql`${t.receiptNumber} ~ '^RCPT-[0-9]{4,}$'`,
    ),
    check(
      "purchase_receipts_delivered_by_check",
      sql`${t.deliveredBy} is null or (${t.deliveredBy} = btrim(${t.deliveredBy}) and char_length(${t.deliveredBy}) between 1 and 120)`,
    ),
    uniqueIndex("purchase_receipts_business_id_key").on(t.businessId, t.id),
    foreignKey({
      name: "purchase_receipts_order_fk",
      columns: [t.businessId, t.purchaseOrderId],
      foreignColumns: [purchaseOrders.businessId, purchaseOrders.id],
    }),
  ],
);

export const purchaseReceiptLines = pgTable(
  "purchase_receipt_lines",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    businessId: uuid("business_id")
      .notNull()
      .references(() => businesses.id, { onDelete: "cascade" }),
    receiptId: uuid("receipt_id").notNull(),
    purchaseOrderLineId: uuid("purchase_order_line_id").notNull(),
    /** Arrived: accepted + damaged + rejected. */
    quantityReceived: numeric("quantity_received", {
      precision: 12,
      scale: 3,
    }).notNull(),
    /** The part that reaches the ledger. */
    quantityAccepted: numeric("quantity_accepted", {
      precision: 12,
      scale: 3,
    })
      .notNull()
      .default("0"),
    quantityDamaged: numeric("quantity_damaged", {
      precision: 12,
      scale: 3,
    })
      .notNull()
      .default("0"),
    quantityRejected: numeric("quantity_rejected", {
      precision: 12,
      scale: 3,
    })
      .notNull()
      .default("0"),
    discrepancyReason: text("discrepancy_reason"),
    unitCost: numeric("unit_cost", { precision: 12, scale: 2 }),
  },
  (t) => [
    check(
      "purchase_receipt_lines_quantity_check",
      sql`${t.quantityReceived} > 0`,
    ),
    check(
      "purchase_receipt_lines_breakdown_check",
      sql`${t.quantityReceived} = ${t.quantityAccepted} + ${t.quantityDamaged} + ${t.quantityRejected}`,
    ),
    check(
      "purchase_receipt_lines_parts_check",
      sql`${t.quantityAccepted} >= 0 and ${t.quantityDamaged} >= 0 and ${t.quantityRejected} >= 0`,
    ),
    // Referenced by the evidence join's composite foreign key.
    uniqueIndex("purchase_receipt_lines_business_id_key").on(
      t.businessId,
      t.id,
    ),
    foreignKey({
      name: "purchase_receipt_lines_receipt_fk",
      columns: [t.businessId, t.receiptId],
      foreignColumns: [purchaseReceipts.businessId, purchaseReceipts.id],
    }).onDelete("cascade"),
    foreignKey({
      name: "purchase_receipt_lines_order_line_fk",
      columns: [t.businessId, t.purchaseOrderLineId],
      foreignColumns: [purchaseOrderLines.businessId, purchaseOrderLines.id],
    }),
  ],
);

/**
 * The receipt number's source (S1, decision D1). One row per business holding the
 * last number handed out; `private.receive_purchase_order` increments it with
 * `UPDATE … RETURNING` inside the receiving transaction, so two receivers queue on
 * the row instead of drawing the same number, and no number is ever reused.
 *
 * No application writes: only the receiving function touches it. The demo reset
 * deletes the row with the receipts it numbers.
 */
export const businessReceiptCounters = pgTable(
  "business_receipt_counters",
  {
    businessId: uuid("business_id")
      .primaryKey()
      .references(() => businesses.id, { onDelete: "cascade" }),
    lastNumber: integer("last_number").notNull().default(0),
  },
  (t) => [
    check(
      "business_receipt_counters_last_number_check",
      sql`${t.lastNumber} >= 0`,
    ),
  ],
);

/**
 * Photos of what arrived, attached to the order rather than to a receipt, so one
 * delivery photo can prove several receipts (R4, R10). Private bucket objects; the
 * path carries the tenant and the order and the checks below say so, which is what
 * stops a row pointing at another business's object.
 *
 * `size_bytes` and the dimensions are the downscaled limits from R11, enforced
 * again here because the browser is not the authority. The application role may
 * insert and delete (staff only their own), never update; a photo a receipt cites
 * is held by the evidence foreign key.
 */
export const purchaseOrderAttachments = pgTable(
  "purchase_order_attachments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    businessId: uuid("business_id")
      .notNull()
      .references(() => businesses.id, { onDelete: "cascade" }),
    purchaseOrderId: uuid("purchase_order_id").notNull(),
    /** The line the photo was taken for; null means the delivery as a whole. */
    purchaseOrderLineId: uuid("purchase_order_line_id"),
    storagePath: text("storage_path").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    width: integer("width").notNull(),
    height: integer("height").notNull(),
    caption: text("caption"),
    /** FK to auth.users is added by the migration, as elsewhere in this file. */
    createdBy: uuid("created_by"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("purchase_order_attachments_business_id_key").on(
      t.businessId,
      t.id,
    ),
    uniqueIndex("purchase_order_attachments_storage_path_key").on(
      t.storagePath,
    ),
    index("purchase_order_attachments_order_idx").on(
      t.businessId,
      t.purchaseOrderId,
      t.createdAt,
    ),
    index("purchase_order_attachments_line_idx").on(
      t.businessId,
      t.purchaseOrderLineId,
    ),
    check(
      "purchase_order_attachments_mime_type_check",
      sql`${t.mimeType} in ('image/jpeg', 'image/png', 'image/webp')`,
    ),
    check(
      "purchase_order_attachments_size_check",
      sql`${t.sizeBytes} between 1 and 307200`,
    ),
    check(
      "purchase_order_attachments_dimensions_check",
      sql`${t.width} between 1 and 1600 and ${t.height} between 1 and 1600`,
    ),
    check(
      "purchase_order_attachments_caption_check",
      sql`${t.caption} is null or (${t.caption} = btrim(${t.caption}) and char_length(${t.caption}) between 1 and 200)`,
    ),
    check(
      "purchase_order_attachments_path_check",
      sql`${t.storagePath} ~ ('^' || ${t.businessId}::text || '/purchase-orders/' || ${t.purchaseOrderId}::text || '/[0-9a-f-]{36}\\.(jpg|png|webp)$')`,
    ),
    foreignKey({
      name: "purchase_order_attachments_order_fk",
      columns: [t.businessId, t.purchaseOrderId],
      foreignColumns: [purchaseOrders.businessId, purchaseOrders.id],
    }).onDelete("cascade"),
    foreignKey({
      name: "purchase_order_attachments_line_fk",
      columns: [t.businessId, t.purchaseOrderLineId],
      foreignColumns: [purchaseOrderLines.businessId, purchaseOrderLines.id],
    }).onDelete("cascade"),
  ],
);

/**
 * Which photo proves which receipt line (R5). Linking, not copying: one object can
 * support several receipts, and the attachment side of the foreign key is RESTRICT
 * so a cited photo cannot be deleted out from under its receipt (R10).
 *
 * Written only by `private.receive_purchase_order`, in the same transaction as the
 * line it belongs to.
 */
export const purchaseReceiptLineEvidence = pgTable(
  "purchase_receipt_line_evidence",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    businessId: uuid("business_id")
      .notNull()
      .references(() => businesses.id, { onDelete: "cascade" }),
    receiptLineId: uuid("receipt_line_id").notNull(),
    attachmentId: uuid("attachment_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("purchase_receipt_line_evidence_line_attachment_key").on(
      t.receiptLineId,
      t.attachmentId,
    ),
    index("purchase_receipt_line_evidence_attachment_idx").on(
      t.businessId,
      t.attachmentId,
    ),
    foreignKey({
      name: "purchase_receipt_line_evidence_line_fk",
      columns: [t.businessId, t.receiptLineId],
      foreignColumns: [
        purchaseReceiptLines.businessId,
        purchaseReceiptLines.id,
      ],
    }).onDelete("cascade"),
    foreignKey({
      name: "purchase_receipt_line_evidence_attachment_fk",
      columns: [t.businessId, t.attachmentId],
      foreignColumns: [
        purchaseOrderAttachments.businessId,
        purchaseOrderAttachments.id,
      ],
    }).onDelete("restrict"),
  ],
);

/**
 * The delivery's own photos (max three), printed once after the lines (R5). A line
 * photo proves one line; this proves the delivery as a whole, so it is cited here
 * rather than from a line, and a photo can only be cited once.
 *
 * Written only by `private.receive_purchase_order`, in the same transaction as the
 * receipt.
 */
export const purchaseReceiptPhotos = pgTable(
  "purchase_receipt_photos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    businessId: uuid("business_id")
      .notNull()
      .references(() => businesses.id, { onDelete: "cascade" }),
    receiptId: uuid("receipt_id").notNull(),
    attachmentId: uuid("attachment_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("purchase_receipt_photos_receipt_attachment_key").on(
      t.receiptId,
      t.attachmentId,
    ),
    index("purchase_receipt_photos_attachment_idx").on(
      t.businessId,
      t.attachmentId,
    ),
    foreignKey({
      name: "purchase_receipt_photos_receipt_fk",
      columns: [t.businessId, t.receiptId],
      foreignColumns: [purchaseReceipts.businessId, purchaseReceipts.id],
    }).onDelete("cascade"),
    foreignKey({
      name: "purchase_receipt_photos_attachment_fk",
      columns: [t.businessId, t.attachmentId],
      foreignColumns: [
        purchaseOrderAttachments.businessId,
        purchaseOrderAttachments.id,
      ],
    }).onDelete("restrict"),
  ],
);

/**
 * Branding and receipt options, one row per business (decision D6). The logo is the
 * business mark and is meant to carry to emails and shared pages, so it lives here
 * rather than inside a receipt-only card or on `businesses`.
 *
 * A business without a row falls back to the wordmark and the defaults; the
 * settings screen creates it on first save. `receipt_show_amounts` can hide money
 * for an owner but can never show it to staff or a viewer: that is the role rule
 * (decision 0018), enforced in the payload, not here.
 */
export const businessDocumentSettings = pgTable(
  "business_document_settings",
  {
    businessId: uuid("business_id")
      .primaryKey()
      .references(() => businesses.id, { onDelete: "cascade" }),
    logoPath: text("logo_path"),
    documentAddress: text("document_address"),
    abn: text("abn"),
    documentEmail: text("document_email"),
    receiptFooter: text("receipt_footer"),
    receiptShowAmounts: boolean("receipt_show_amounts").notNull().default(true),
    receiptIncludeEvidence: boolean("receipt_include_evidence")
      .notNull()
      .default(true),
    receiptShowSignatures: boolean("receipt_show_signatures")
      .notNull()
      .default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    check(
      "business_document_settings_logo_check",
      sql`${t.logoPath} is null or (${t.logoPath} like ${t.businessId}::text || '/branding/%' and ${t.logoPath} ~ '\\.(png|webp)$')`,
    ),
    check(
      "business_document_settings_abn_check",
      sql`${t.abn} is null or ${t.abn} ~ '^[0-9]{11}$'`,
    ),
    check(
      "business_document_settings_email_check",
      sql`${t.documentEmail} is null or (${t.documentEmail} = lower(btrim(${t.documentEmail})) and ${t.documentEmail} ~ '^[^@[:space:]]+@[^@[:space:]]+\\.[^@[:space:]]+$')`,
    ),
    check(
      "business_document_settings_address_check",
      sql`${t.documentAddress} is null or char_length(${t.documentAddress}) <= 500`,
    ),
    check(
      "business_document_settings_footer_check",
      sql`${t.receiptFooter} is null or char_length(${t.receiptFooter}) <= 400`,
    ),
  ],
);

/**
 * A counted sheet: the filters used to build its lines, and a snapshot of on-hand
 * per line. Completing it posts one ledger adjustment per product whose count
 * differs from the live sum, so the delta is `counted - current`, never
 * `counted - expected`.
 *
 * Writes go through `private.create_stocktake`, `private.save_stocktake_counts`
 * and `private.complete_stocktake`; the application role reads the tables only.
 */
export const stocktakeSessions = pgTable(
  "stocktake_sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    businessId: uuid("business_id")
      .notNull()
      .references(() => businesses.id, { onDelete: "cascade" }),
    reference: text("reference").notNull(),
    status: text("status").notNull().default("draft"),
    scope: jsonb("scope").notNull().default({}),
    /** FK to auth.users is added by the migration, as elsewhere in this file. */
    startedBy: uuid("started_by").notNull(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("stocktake_sessions_business_reference_key").on(
      t.businessId,
      t.reference,
    ),
    uniqueIndex("stocktake_sessions_business_id_key").on(t.businessId, t.id),
    index("stocktake_sessions_business_created_idx").on(
      t.businessId,
      t.createdAt,
    ),
    check(
      "stocktake_sessions_status_check",
      sql`${t.status} in ('draft', 'completed', 'cancelled')`,
    ),
    check(
      "stocktake_sessions_reference_check",
      sql`${t.reference} ~ '^ST-[0-9]{4,}$'`,
    ),
    check(
      "stocktake_sessions_completed_check",
      sql`(${t.status} = 'completed') = (${t.completedAt} is not null)`,
    ),
  ],
);

export const stocktakeLines = pgTable(
  "stocktake_lines",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    businessId: uuid("business_id").notNull(),
    sessionId: uuid("session_id").notNull(),
    productId: uuid("product_id").notNull(),
    /** On hand when the line was created: the audit baseline, not the delta's input. */
    expectedQuantity: numeric("expected_quantity", {
      precision: 12,
      scale: 3,
    }).notNull(),
    countedQuantity: numeric("counted_quantity", { precision: 12, scale: 3 }),
    /** Filled at finalise: the live ledger sum then, and what it received. */
    onHandBefore: numeric("on_hand_before", { precision: 12, scale: 3 }),
    appliedDelta: numeric("applied_delta", { precision: 12, scale: 3 }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("stocktake_lines_session_product_key").on(
      t.businessId,
      t.sessionId,
      t.productId,
    ),
    check(
      "stocktake_lines_quantities_check",
      sql`${t.expectedQuantity} >= 0 and (${t.countedQuantity} is null or ${t.countedQuantity} >= 0)`,
    ),
    foreignKey({
      name: "stocktake_lines_session_fk",
      columns: [t.businessId, t.sessionId],
      foreignColumns: [stocktakeSessions.businessId, stocktakeSessions.id],
    }).onDelete("cascade"),
    foreignKey({
      name: "stocktake_lines_product_fk",
      columns: [t.businessId, t.productId],
      foreignColumns: [products.businessId, products.id],
    }),
  ],
);

/**
 * One row per completed CSV import: the history the import screen shows, and the
 * idempotency lock that stops a double submit writing twice.
 *
 * Read-only for the application role; `private.import_products` and
 * `private.import_suppliers` are the only writers. `summary` holds the names
 * created by the run (categories, suppliers), never copies of names that already
 * existed. `created_by` references auth.users
 * in the migration rather than here, as elsewhere in this file.
 */
export const csvImports = pgTable(
  "csv_imports",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    businessId: uuid("business_id")
      .notNull()
      .references(() => businesses.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    filename: text("filename").notNull(),
    idempotencyKey: uuid("idempotency_key").notNull(),
    totalRows: integer("total_rows").notNull(),
    importedRows: integer("imported_rows").notNull().default(0),
    updatedRows: integer("updated_rows").notNull().default(0),
    skippedRows: integer("skipped_rows").notNull().default(0),
    openingMovements: integer("opening_movements").notNull().default(0),
    summary: jsonb("summary").notNull().default({}),
    createdBy: uuid("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("csv_imports_business_idempotency_key").on(
      t.businessId,
      t.idempotencyKey,
    ),
    uniqueIndex("csv_imports_business_id_key").on(t.businessId, t.id),
    index("csv_imports_business_created_idx").on(t.businessId, t.createdAt),
    check(
      "csv_imports_kind_check",
      sql`${t.kind} in ('products', 'suppliers')`,
    ),
    check(
      "csv_imports_filename_check",
      sql`char_length(${t.filename}) between 1 and 200`,
    ),
    check(
      "csv_imports_total_rows_check",
      sql`${t.totalRows} between 1 and 500`,
    ),
    check("csv_imports_imported_rows_check", sql`${t.importedRows} >= 0`),
    check("csv_imports_updated_rows_check", sql`${t.updatedRows} >= 0`),
    check("csv_imports_skipped_rows_check", sql`${t.skippedRows} >= 0`),
    check(
      "csv_imports_opening_movements_check",
      sql`${t.openingMovements} >= 0`,
    ),
  ],
);

/**
 * Who changed what. Append-only: the application role may insert and read, never
 * update or delete. An event is written inside the transaction that makes the
 * change, so the two cannot exist apart.
 *
 * `entity_id` is deliberately not a foreign key — it points at products, suppliers,
 * orders or receipts depending on `entity_type`. `detail` holds ids, never copies of
 * names, so a rename does not rewrite history.
 */
export const activityLog = pgTable(
  "activity_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    businessId: uuid("business_id")
      .notNull()
      .references(() => businesses.id, { onDelete: "cascade" }),
    /** FK to auth.users is added by the migration, as elsewhere in this file. */
    actorUserId: uuid("actor_user_id").notNull(),
    action: text("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: uuid("entity_id"),
    summary: text("summary").notNull(),
    detail: jsonb("detail").notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("activity_log_business_created_idx").on(t.businessId, t.createdAt),
    check(
      "activity_log_action_check",
      sql`${t.action} in (
        'product.created','product.updated','product.archived','product.restored',
        'supplier.created','supplier.updated','supplier.archived','supplier.restored',
        'purchase_order.created','purchase_order.ordered','purchase_order.cancelled',
        'purchase_order.closed_short','receipt.recorded','stocktake.completed',
        'import.completed'
      )`,
    ),
    check(
      "activity_log_entity_type_check",
      sql`${t.entityType} in ('product','supplier','purchase_order','receipt','stocktake','import')`,
    ),
    check(
      "activity_log_summary_check",
      sql`length(btrim(${t.summary})) between 1 and 300`,
    ),
  ],
);

/**
 * Who may review registrations. Deliberately tiny and platform-wide: an admin is
 * not a tenant role, so this table has no business_id and never appears in a
 * business's own screens.
 *
 * References to auth.users are added by the registration migration, for the same
 * reason as business_members: Drizzle must not own the auth schema.
 */
export const platformAdmins = pgTable("platform_admins", {
  userId: uuid("user_id").primaryKey(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/**
 * A registration waiting for a human. The row is written by the applicant after
 * their address is confirmed, and only a platform admin can move it off `pending`
 * (see `private.approve_signup_request`). No business exists until approval, which
 * is what makes an unapproved account harmless even if it signs in.
 */
export const signupRequests = pgTable(
  "signup_requests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull(),
    email: text("email").notNull(),
    fullName: text("full_name").notNull(),
    businessName: text("business_name").notNull(),
    businessType: text("business_type").notNull(),
    status: text("status").notNull().default("pending"),
    businessId: uuid("business_id").references(() => businesses.id, {
      onDelete: "set null",
    }),
    adminNote: text("admin_note"),
    decidedBy: uuid("decided_by"),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("signup_requests_user_key").on(t.userId),
    index("signup_requests_status_created_idx").on(t.status, t.createdAt),
    check(
      "signup_requests_status_check",
      sql`${t.status} in ('pending', 'approved', 'rejected')`,
    ),
    check(
      "signup_requests_business_type_check",
      sql`${t.businessType} in ('cafe', 'retail', 'other')`,
    ),
  ],
);
