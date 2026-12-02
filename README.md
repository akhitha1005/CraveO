# CraveO — Cravings Delivered to Your Doorstep

A full-stack online food delivery platform connecting **Customers**, **Restaurant Owners**, **Delivery Partners**, and **Platform Administrators**, built with React, TypeScript, Tailwind CSS, Recharts, Express, and Gemini AI tool-calling.

## System Architecture

- **Frontend (`src/`)**: React 19 SPA with React Router DOM, Context providers (`AuthContext`, `CartContext`, `ToastContext`), Recharts dashboards, and Lucide icons.
- **Backend (`server.ts`, `src/server/`)**: Express REST API server with Vite middleware in dev (`tsx server.ts`) and static build serving in production (`node server.ts`).
- **Database (`src/server/db.ts`)**: Persistent relational store (`./data/craveo-db.json`) modeling 21 entities: `Users`, `Customers`, `Restaurants`, `DeliveryPartners`, `FoodCategories`, `FoodItems`, `Carts`, `CartItems`, `Orders`, `OrderItems`, `Payments`, `DeliveryDetails`, `Addresses`, `Reviews`, `Notifications`, `Wishlists`, `WishlistItems`, `Coupons`, `SupportTickets`, `ChatSessions`, and `ChatMessages`.
- **Authentication & RBAC (`src/server/auth.ts`)**: `crypto.scryptSync` password hashing with per-user salts, HMAC-SHA256 signed Bearer tokens held in memory, and strict backend role verification (`requireAuth`, `requireRole`).
- **AI Concierge (`src/server/routes/chatRoutes.ts`)**: Server-side `@google/genai` (`gemini-4-hydrogen`) assistant with controlled backend function declarations (`search_restaurants_and_food`, `get_active_coupons`, `get_my_orders`, `get_my_order_history_recommendations`, `cancel_my_order`, `get_payment_and_delivery_info`).

## Demo Accounts (Password: `CraveO@123`)

- **Customer**: `aarav@craveo.in`
- **Restaurant Owner**: `chef@spicegarden.in`
- **Delivery Partner**: `rahul.delivery@craveo.in`
- **Administrator**: `admin@craveo.in`

## Local Setup

1. Install dependencies: `npm install`
2. Set `GEMINI_API_KEY` in your environment (or Secrets panel) for the AI Concierge.
3. Start development server on port 3000: `npm run dev`
4. Type-check & build for production: `npm run lint && npm run build`
