# Product Variant Architecture

## Overview
The Madeena Textile stock management system has undergone a major foundational rewrite to shift from a rigid **Product-centric** data model to a flexible **ProductVariant-centric** model. This resolves limitations where variants (e.g., color, size) could not hold independent pricing or stock tracking logic.

## Key Changes

### 1. Database Schema Revamp
*   **Deprecation:** Removed direct `costPrice`, `salePrice`, `unit`, `color`, `size`, and `sku` fields from the root `Product` model.
*   **Introduction:** Introduced the `ProductVariant` model attached to `Product`.
*   **Fields:** 
    *   `ProductVariant` now tracks `sku`, `colorName`, `salePrice`, `costPrice`, `stockUnit`, and `saleUnit`.
    *   `saleToStockFactor` enables automatic conversion (e.g., tracking stock in Rolls but selling in Meters).

### 2. Inventory & Stock 
*   **Stock Ledger:** The `Stock` table no longer uniquely keys on `productId_locationId`. Instead, it uses `variantId_locationId`.
*   **Transfers:** The workflow of `StockOutRequest` and stock sending endpoints were replaced entirely with a unified `StockTransfer` and `StockTransferItem` flow. Transfers are fully variant-aware.
*   **Adjustments:** `StockAdjustment` operations explicitly target `variantId` alongside a predefined `AdjustmentReason` enum (DAMAGE, CORRECTION, RETURN, OTHER) to track exact losses/gains.

### 3. POS & Sales Operations
*   The entire Point of Sale (POS) system UI and backend validation has been modified to select items on a per-variant basis. 
*   A user can ring up "Sample Fabric — Red" (`variantId`) distinct from "Sample Fabric — Blue".

### 4. Dashboards & Analytics
*   The system now correctly sums the total inventory value using `quantity * variant.costPrice` across all permutations.
*   Finance and KPI boards calculate the margin cleanly using the variant's cost vs actual sale price from historical logs.

## API Changes summary
When querying products, always ensure `include: { variants: true }` is utilized in Prisma calls. Avoid pulling `product.costPrice` as it will fail type safety.

*This document was auto-generated to summarize the architecture migration successfully executed in June 2026.*
