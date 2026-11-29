# Slikk Reference: Product Detail Page (PDP) Analysis

## 1. Gallery Section
- **Multi-image Layout**: Horizontal scroll track (`height: 300px` - `380px`) with peeking adjacent thumbnail (`225 x 300px`, `3:4` aspect ratio). [CONFIRMED]
- **Image Overlays**:
  - Bottom-left: Black capsule badge (`TRY & BUY`). [CONFIRMED]
  - Top-right: Burgundy badge (`Mega Savings`). [CONFIRMED]
- **Action Icons**: Circular light-gray floating buttons for Share and Wishlist. [CONFIRMED]

## 2. Product Information & Pricing
- **Brand Name**: Prominent bold sans-serif heading (`18px - 20px`, `font-bold`). [CONFIRMED]
- **Product Title**: Muted subtitle (`14px - 15px`, `#737373`). [CONFIRMED]
- **Price Block**:
  - Strike-through MRP (`MRP: ₹3,649`, `line-through opacity-60`).
  - Selling Price (`₹1,500`, bold display).
  - Discount Pill (`59% OFF`, bold emerald green `#47802B`). [CONFIRMED]
- **Coupon Callout Strip**:
  - Full-width mint-green pill (`#E6FAF3` background, `#065F46` dark emerald text). [CONFIRMED]
  - Left: Circular emerald lightning / coupon icon.
  - Text: `Get at ₹1,300 with coupon` + `Details >`. [CONFIRMED]

## 3. Variant & Size Selection
- **Heading**: `SIZE: L` + right-aligned `Size Chart` link in royal blue (`#2563EB`). [CONFIRMED]
- **Size Pills**:
  - Circular buttons (`40x40px`, `rounded-full`). [CONFIRMED]
  - Selected Size: Solid black `#000000` fill with bold white text. [CONFIRMED]
  - Available Unselected Size: White fill with subtle gray border `#E5E7EB` and black text. [CONFIRMED]
  - Out of Stock Size: Strikethrough diagonal slash across pill with muted gray border and gray text. [CONFIRMED]
- **Auxiliary Helper**: `Did not find your size? View Similar` link. [CONFIRMED]

## 4. Delivery & Feature Guarantees
- **Express Delivery Banner**:
  - Icon: Lightning bolt / delivery truck.
  - Text: `Delivery in 60 mins` to current location.
  - Features: `Try & Buy available • 7-day easy returns & exchange`. [CONFIRMED]

## 5. Specifications & Description
- **Tab Header**: 2 rounded tabs (`Specifications` active white tab vs `Description` gray tab on `#E5E7EB` strip). [CONFIRMED]
- **Specifications Grid**: 3-column attribute matrix (`Gender`, `Color`, `Category`, `Product Type`, `Material`, `Fit`, `Pattern`) with `View More v` expander. [CONFIRMED]

## 6. Sticky Bottom Action Bar
- Dual button sticky footer container (`bg-white border-t border-[#E5E7EB] p-3`):
  1. `Buy Now`: Outlined white button with black border and black text (`216 x 45px`). [CONFIRMED]
  2. `Add to Bag`: Solid black `#000000` button with white text (`216 x 45px`). [CONFIRMED]
- Triggers the floating `View Cart · 1 Item` pill upon adding. [CONFIRMED]
