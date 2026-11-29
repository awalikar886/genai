# Slikk Reference: Product Listing & Cards Analysis

## 1. Product Card Anatomy & Proportions
- **Card Ratio**: Tall vertical portrait format (`~1:1.87` total ratio; image container occupies approx `75%` height, metadata occupies `25%`). [CONFIRMED]
- **Image Container**:
  - Image object fit: `cover` with subtle rounded corners (`border-radius: 8px`). [CONFIRMED]
  - Border: Subtle `1px solid #D7D7D7`. [CONFIRMED]
  - **Quick View Icon**: Top-right corner circular button (`28x28px`, `#A3A3A3` / semi-transparent background with eye icon). [CONFIRMED]
  - **Wishlist Heart Icon**: Bottom-right corner circular button (`bg-[#6F6F6F]/50 backdrop-blur rounded-full p-2`), white heart outline (red filled when wishlisted). [CONFIRMED]
  - **Try & Buy Badge**: Bottom-left corner badge (`bg-[#0A090A] text-white text-[12px] font-semibold rounded-tr-lg px-3 py-1`). [CONFIRMED]

## 2. Card Metadata Stack
- **Brand Name**: Uppercase bold/semibold typography (`11.75px` - `12px`, `#0A090A`). [CONFIRMED]
- **Product Title**: Single-line truncated (`line-clamp-1 truncate`, `11.75px`, `opacity: 0.9`). [CONFIRMED]
- **Promotional Badge (Optional)**: Deep burgundy pill (`bg-[#9F2B48]`, white text `"Mega Savings"`). [CONFIRMED]
- **Pricing Row**:
  - **Selling Price**: Bold INR price (`14.1px`, `font-semibold`, e.g. `₹1,885`). [CONFIRMED]
  - **Original MRP**: Strike-through text (`line-through opacity-60`, e.g. `₹2,300`). [CONFIRMED]
  - **Discount Ribbon**: Bright green `% Off` badge (`#47802B` bold text over lime background/ribbon, e.g. `18% OFF`). [CONFIRMED]

## 3. Product Grid & Controls
- **Grid Layout**:
  - Mobile: 2-column grid with `8px - 12px` gap. [CONFIRMED]
  - Desktop: 4-column responsive grid with `16px - 20px` gap. [INFERRED from responsive behavior]
- **Sorting & Filter Controls**:
  - Quick filter chips: Category pills, Price range, Sort by (Popularity, Price: Low to High, Price: High to Low, Rating).
  - Filter modal/drawer: `Save & Filter` primary black button at bottom.
- **Empty & Loading States**:
  - Shimmer / skeleton cards matching the 75%/25% image-metadata ratio.
  - Clear empty search state with friendly illustration and "Clear filters" action.
