# Slikk Reference: Navigation Analysis

## 1. Desktop & Mobile Header Architecture
- **Desktop Shell**: Center-aligned mobile/fluid hybrid container (`480px` centered shell on desktop with `#F3F4F6` background, or full-width responsive header). [CONFIRMED]
- **Sub-page Header**:
  - Left: Rounded light-gray `←` back button (`w-9 h-9 rounded-lg bg-[#F4F4F4]`). [CONFIRMED]
  - Center/Left: Black square tile logo (`36x36px`, italic condensed `"SliKK"` wordmark in white). [CONFIRMED]
  - Delivery Subtext: `Delivery in 60 mins / Add Address >`. [CONFIRMED]
  - Right Icons:
    - Search magnifying glass icon (`w-9 h-9 rounded-full bg-[#F4F4F4]`).
    - Wishlist heart icon with red count badge.
    - Cart icon / shopping bag.

## 2. Bottom Navigation Bar (Homepage View)
- Fixed at the bottom of the viewport (`fixed bottom-0 z-50 bg-white border-t border-[#E5E7EB]`). [CONFIRMED]
- 4 Navigation Items:
  1. **Home**: Solid black `#0A090A` icon and label when active.
  2. **Categories**: Grid/menu icon, muted `#737373` when inactive.
  3. **Discover**: Compass / sparkle icon.
  4. **Wishlist**: Heart outline icon.
- Height: `56px` - `60px` with safe area inset padding.

## 3. Search Interaction
- Clicking the search bar opens a full-screen search view.
- Elements:
  - Top search bar with back button, auto-focused `<input type="search">`, and clear button.
  - Quick keyword suggestions / trending tags (e.g., `T-shirts`, `Dresses`, `Oversized Hoodies`, `Sneakers`).
  - Search results live update or on enter/search press.

## 4. Floating Cart Pill
- When an item is added to the cart, a floating black capsule appears:
  - Text: `View Cart · 1 Item` [CONFIRMED]
  - Left: Small circular thumbnail of the added product.
  - Right: Arrow `→` or total price.
  - Position: Floating centered above bottom navigation (`bottom-16` / `bottom-20`), `z-40`, black background with white text and drop shadow. [CONFIRMED]
