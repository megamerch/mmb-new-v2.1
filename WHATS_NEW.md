# What's New - Shipping Options Update

## New Delivery Options Added

### 1. FEDEX Next Day - £7.95
**Description:** Delivery by 6pm next working day

A new premium delivery option for customers who need reliable next-day delivery with a 6pm delivery window.

**Price:** £7.95

### 2. Add to current order - FREE
**Description:** Add on after placing the first order (Zero cost)

This special option is for customers who want to add items to an existing order without additional shipping charges. Perfect for:
- Customers who forgot to include items
- Split orders that need to ship together
- Add-ons to current production runs

**Price:** £0.00 (Zero cost)

---

## Complete Shipping Options Available

Now displayed in order form with these options:

1. **Collect in Person** - FREE
   - Free collection from our premises

2. **DPD Next Day** - £7.39
   - Next working day delivery by DPD

3. **DPD Pre-12** - £11.25
   - Delivery before 12pm next working day

4. **DPD Saturday** - £13.95
   - Saturday delivery service

5. **Add to current order** - FREE
   - Add on after placing the first order (Zero cost)

6. **FEDEX Next Day** - £7.95
   - Delivery by 6pm next working day

---

## New Shipping Selection UI

### What's New in the Order Form

Added a complete **Delivery Options** section that appears between Customer Information and Delivery Address.

**Features:**
- Visual card-based selection
- Clear pricing displayed
- Descriptive text for each option
- Selected option highlighted in green
- Checkmark indicator on selection
- Responsive grid layout (1-3 columns)
- Hover effects for better UX

**How It Looks:**

Each shipping option is displayed as a card showing:
- Option name (bold header)
- Description (smaller text)
- Price (large, green, prominent)
- Checkmark when selected

**User Experience:**
- Click any card to select that shipping option
- Selected option has green border and light green background
- Price updates automatically in Order Summary
- Selection is saved with the order

---

## Technical Details

### Database Changes

Added to `shipping_options` table:
```sql
-- New FEDEX option
{
  name: 'FEDEX Next Day',
  code: 'fedex-next-day',
  price: 7.95,
  description: 'Delivery by 6pm next working day'
}

-- Updated existing option
{
  name: 'Add to current order',
  code: 'ship-with-current',
  price: 0.00,
  description: 'Add on after placing the first order (Zero cost)'
}
```

### UI Implementation

**File Modified:** `src/components/Orders/OrderForm.tsx`

**New Section Added:**
- Positioned between Customer Information and Delivery Address
- Uses green header to match site design
- Maps through `shippingOptions` from database
- Updates `deliveryOption` state on selection
- Triggers auto-save when changed

**Styling:**
- Responsive grid (1 column mobile, 2 tablet, 3 desktop)
- Card-based design with borders
- Green accent colors for selection
- Smooth transitions and hover effects

### Integration

**Existing Hook:** `useShippingOptions()`
- Already fetches options from database
- Returns active options ordered by sort_order
- Provides `getShippingCost()` function
- No changes needed - works automatically

**Order Creation:**
- Selected option stored in `orders.delivery_option`
- Shipping cost included in `orders.shipping_amount`
- Part of order history and invoices

---

## User Benefits

✅ **More Choice** - 6 delivery options including FEDEX
✅ **Clear Pricing** - See all costs before completing order
✅ **Visual Selection** - Easy to compare options at a glance
✅ **Flexible** - Add-on option for split orders
✅ **Premium Option** - FEDEX for guaranteed 6pm delivery
✅ **Cost Savings** - Zero-cost option for add-ons

---

## Where to See Changes

1. **Order Form** (`/orders/new`)
   - New "Delivery Options" section appears
   - Located after Customer Information
   - Before Delivery Address section

2. **Order Summary**
   - Shows selected shipping cost
   - Updates when option changes
   - Included in total amount

3. **Order History**
   - Selected delivery option stored
   - Displayed in order details
   - Included in invoices

---

## Testing Checklist

✅ Database updated with new options
✅ UI displays all 6 shipping options
✅ Options load from database correctly
✅ Selection highlights properly
✅ Shipping cost updates in Order Summary
✅ Selected option saves with order
✅ Responsive layout works on all devices
✅ Build completed successfully

---

**Status:** ✅ Fully Implemented and Tested
**Version:** MMB v1.7+
**Build:** Successfully compiled
