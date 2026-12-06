---
version: alpha
name: "Owj Market Observatory"
description: "Persian real-estate listings and market analytics with a quiet shared product shell."
colors:
  primary: "#66308d"
  secondary: "#01ae9b"
  background: "#f7f8fa"
  surface: "#ffffff"
  text: "#202127"
  textSecondary: "#60646e"
typography:
  sans:
    fontFamily: '"Vazir", Tahoma, sans-serif'
  mono:
    fontFamily: '"Vazir", Tahoma, sans-serif'
rounded:
  DEFAULT: "14px"
omitted:
  - section: components
    reason: "This typography change retains the existing shared component implementations."
---

# Owj Market Observatory Design System

## Overview

The product helps Persian-speaking users inspect saved Tehran property listings,
compare prices, and understand scoring evidence. The product uses a quiet neutral
market workspace with purple and teal accents, Persian labels, RTL content, and
`fa-IR` numbers. Preserve the established shared shell and page layouts while
keeping information-dense screens readable.

Runtime CSS and shared components define the interface. All dashboard screens
and controls use the bundled Vazir font.

## Colors

The Observatory app icon uses the folded teal roof from the Owj product family
above three ascending white bars. Its browser, Apple and Android variants live in
`dashboard/public/assets/owj-market-v1`. The maskable variants keep the mark
inside the central safe circle and carry the plum background to the edge.

The documented palette mirrors `T` in `dashboard/src/shared.jsx`. Purple denotes
the primary brand and teal highlights information and actions. The cross-product
semantic aliases (`--owj-brand-primary`, `--owj-brand-secondary`,
`--owj-mobile-content-max`, and `--owj-touch-target`) live in
`dashboard/src/styles.css`; existing `--market-*` variables remain compatibility
aliases. Existing semantic status colors and page-specific chart colors remain
defined in their runtime owners.

## Typography

`dashboard/src/typography.css` owns `--font-family` and the local variable font
face. It loads Vazir 30.1.0 from `dashboard/src/fonts/Vazir-Variable.woff2`.
The font license ships with the dashboard at `/assets/Vazir-OFL.txt`.
Vite emits the font into `public/assets`; `dashboard/index.html` preloads the same
asset, and the API server serves it as `font/woff2`.

The font family is `"Vazir", Tahoma, sans-serif`. Use the bundled variable weights
from 100 through 900 and preserve existing sizes, weights, and line heights. The
shared CSS aliases `--sans` and `--mono` both resolve to `--font-family`, including
numeric and technical text. Form controls and code elements inherit the font.
Shared JSX and page-level styles consume the token instead of separate font stacks.
Do not add remote font imports or page-specific font families.

## Layout

The mobile content width, gutter, touch target and bottom navigation height are
defined in `dashboard/src/mobileLayout.css`. Below 768px, main content fills the
available width up to `--market-mobile-width` (30rem). Header, footer and dock
share this measure and account for device safe areas. The dock links to listings,
buyer matching and overview. Its More dialog includes the other four destinations.
The desktop header retains the full navigation.

Use the card and sorting controls on smaller screens. Form text is at least 1rem,
and interactive targets occupy at least 44 by 44 CSS pixels. The viewport hook
fits searchable selectors to the visible keyboard area and clears the dock while
typing. Gallery and navigation dialogs can use the full screen.

## Elevation & Depth

Use quiet neutral surface layers, subtle borders, and restrained shared shadows.

## Shapes

Shared panels use the existing 14px radius. Existing control and badge variants
remain defined by their component styles.

## Components

`shared.jsx` owns the shared header, footer, icons, and formatters. Page-specific
loading, error, filtering, navigation, focus, and disabled behavior are retained.
Typography applies equally to these states and to native form controls.

Pricing and location/source panels in `SavedListingDetailPage.jsx` share the
`saved-panel--facts` variant: panel and fact-row backgrounds are `#ffffff`, and
headings, labels, and values are `#000000`. Its scoped styles own this treatment.

`AppNavigation` in `shared.jsx` owns the primary navigation links for the shared
header and dashboard header. The listings link (`/catalog`) is always rendered
outside the scrollable group, including on narrow screens. Loading and error
screens keep `AppHeader` visible, and the current route retains `aria-current`.

## Do's and Don'ts

- Use `var(--font-family)` or inheritance for all application text.
- Keep the original font in the repository and include it in production builds.
- Verify the font loads on both listings and analytics screens at desktop and mobile widths.
- Avoid remote font dependencies and competing page-local font declarations.
