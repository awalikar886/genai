# Slikk Reference: Interaction Specification

## 1. Micro-Interactions & Transitions
- **Ticker Marquee**:
  - Continuous CSS keyframe animation (`transform: translateX(0)` to `transform: translateX(-50%)`) at constant speed (`72s linear infinite`).
- **Search Bar Rotating Suggestions**:
  - Placeholder text transitions smoothly every 3 seconds between query suggestions (`Search for "T-Shirt"`, `Search for "Jackets"`, `Search for "Dresses"`).
- **Search Trigger to Overlay**:
  - Clicking search smoothly reveals the dedicated search panel with instant focus on the search input.
- **Product Card Hover**:
  - Desktop hover: subtle image zoom (`transform: scale(1.03)`, `transition: transform 0.3s ease`).
  - Wishlist Heart: Heart button highlights, toggling filled red state with spring bounce (`scale(1.2)` -> `scale(1)`).
  - Quick View Button: Reveals on hover on desktop; immediately opens quick detail view or links to PDP.
- **Size Selector on PDP**:
  - Clicking an in-stock size pill immediately sets background to `#000000` and text to `#FFFFFF`.
  - Strikethrough sizes are disabled and show unavailable status.
- **Add to Bag Action**:
  - Button transitions momentarily to show feedback ("Adding...", then "Added to Bag").
  - Triggers the bottom floating black capsule: `View Cart · X Items` with bounce entrance.
- **Quantity Stepper in Cart**:
  - Minus button decrements quantity (removes item when quantity reaches 0 with confirmation).
  - Plus button increments up to available stock.
  - Price recalculations update instantly in the bill summary.
- **Accordion Expansions**:
  - Specifications / Description tabs switch immediately.
  - Footer accordions expand smoothly showing categories and links.
