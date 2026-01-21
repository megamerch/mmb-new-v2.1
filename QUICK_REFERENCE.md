# Quick Reference - Recent Changes

## Delivery Options Update

### Order Creation Flow

**1. Create New Order Page (`/orders/new`)**

**Delivery Options Section:**
- Located after Customer Information, before Delivery Address
- Visual card-based selection with 6 options:
  1. Collect in Person - FREE
  2. DPD Next Day - £7.39
  3. DPD Pre-12 - £11.25
  4. DPD Saturday - £13.95
  5. Add to current order - FREE
  6. FEDEX Next Day - £7.95

- Click any card to select
- Selected option highlighted with green border
- Checkmark shows on selected option
- Responsive grid layout

**Data Flow:**
```
User selects option → deliveryOption state updates
                   → getShippingCost(deliveryOption) calculates cost
                   → subtotal + shippingCost = base amount
                   → (base amount) * 0.2 = VAT
                   → subtotal + VAT + shippingCost = total
                   → Saves to database on checkout
```

**Database Fields Saved:**
- `orders.delivery_option` - Option code (e.g., 'fedex-next-day')
- `orders.shipping_amount` - Numeric cost (e.g., 7.95)
- `orders.vat_amount` - VAT including shipping
- `orders.total_amount` - Complete order total

---

### Order Review Page (`/basket`)

**What Changed:**
- ❌ Removed editable "Delivery Options" panel from sidebar
- ✅ Kept display-only delivery option info in order details
- ✅ Shows selected option name and shipping cost

**Why:**
- Delivery options are selected during order creation
- Order review is for final confirmation, not editing
- Cleaner, simpler review experience

**What Users See:**
- Order details show: "Delivery Option: [Name]"
- Shows shipping cost: "Shipping: £X.XX"
- Order summary includes shipping in total

---

## Technical Implementation

### Components Modified

**1. OrderForm.tsx**
- Added Delivery Options section (visual cards)
- Uses `useShippingOptions()` hook
- Updates `deliveryOption` state on selection
- Calculates totals with `getShippingCost()`

**2. OrderBasket.tsx**
- Removed editable delivery options panel
- Removed `updateDeliveryOption()` function
- Updated `getDeliveryOptionLabel()` with new options
- Display-only delivery info remains

**3. useShippingOptions.ts**
- Added price conversion (string to number)
- Ensures calculations work correctly
- Fetches from `shipping_options` table

### Database

**shipping_options Table:**
```
id | name | code | price | description | is_active | sort_order
```

**Active Options (6 total):**
1. collect-in-person - 0.00
2. dpd-next-day - 7.39
3. dpd-pre12 - 11.25
4. dpd-saturday - 13.95
5. ship-with-current - 0.00
6. fedex-next-day - 7.95

### Price Calculation

**Formula:**
```javascript
subtotal = sum of all order items
shippingCost = getShippingCost(deliveryOption)
vatAmount = (subtotal + shippingCost) * 0.2
totalAmount = subtotal + vatAmount + shippingCost
```

**Example with FEDEX Next Day (£7.95):**
```
Subtotal: £100.00
Shipping: £7.95
Base: £107.95
VAT (20%): £21.59
Total: £129.54
```

---

## User Experience Flow

### Creating an Order

1. **Add Items** - Upload files and configure order items
2. **Customer Info** - Enter company and contact details
3. **Select Delivery** - Choose from 6 visual options ✨ NEW
4. **Delivery Address** - Enter or select saved address
5. **Review Summary** - See total with shipping cost
6. **Continue to Payment** - Creates order and redirects

### Reviewing an Order

1. **Order Details** - See all order information
2. **Delivery Info** - Display-only delivery option and cost
3. **Order Summary** - Total includes shipping
4. **Complete Payment** - Checkout with Stripe

---

## Testing Points

✅ **Order Creation:**
- All 6 shipping options display correctly
- Selected option highlights properly
- Order Summary updates with shipping cost
- VAT calculation includes shipping
- Total is accurate

✅ **Order Review:**
- Delivery option displays correctly
- Shipping cost shows in summary
- No editing options present
- Totals match what was created

✅ **Data Persistence:**
- delivery_option saved to database
- shipping_amount is correct numeric value
- VAT includes shipping cost
- Total amount is accurate

---

## Files Modified

### Frontend
- `/src/components/Orders/OrderForm.tsx` - Added delivery selection UI
- `/src/components/Orders/OrderBasket.tsx` - Removed editable options
- `/src/hooks/useShippingOptions.ts` - Added price conversion

### Database
- `shipping_options` table - Added 2 new options
  - FEDEX Next Day (£7.95)
  - Add to current order (£0.00)

---

## What's Working

✅ 6 shipping options available
✅ Visual card-based selection
✅ Real-time price updates
✅ Correct VAT calculation
✅ Data saves to database
✅ Order review shows correct info
✅ No editing on review page
✅ Stripe checkout includes shipping
✅ All builds successful

---

**Version:** MMB v1.7+
**Last Updated:** 2025-11-01
**Status:** ✅ Production Ready
