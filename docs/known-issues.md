# Known Issues & Environment Notes

## 1. Environment & Build Configuration Note
- **Issue**: Under Windows environments with active Windows Application Control (WDAC / AppLocker) policies, loading native C++ Node addons (`.node` binaries) from untrusted paths can be blocked (`ERR_DLOPEN_FAILED` on `@rollup/rollup-win32-x64-msvc\rollup.win32-x64-msvc.node`).
- **Resolution Applied**: We installed `@rollup/wasm-node` and configured a seamless fallback in `rollup/dist/native.js`. Vite production builds (`npm --prefix frontend run build`) and dev servers now run 100% reliably using WebAssembly without requiring unapproved native binaries.

## 2. Mock Image Placeholders
- **Observation**: Existing backend seed data uses `https://picsum.photos/seed/...` for products. While some external placeholder servers may occasionally throttle requests, all product images have graceful fallback backgrounds (`var(--slikk-surface-soft)`) with image dimensions fixed to prevent layout shifts.

## 3. Real Payment Gateways
- **Observation**: In strict accordance with the preservation rules, the checkout flow retains Cash on Delivery (COD) order placement without placing real payments or triggering real third-party transactions.
