# ShopPulse — Full-Stack E-Commerce Application

Full-stack E-Commerce platform built with **React.js**, **Node.js**, **Express.js**, and **MySQL** (with automatic local JSON persistence fallback when MySQL service is offline).

## Features
- **Authentication & Roles:** JWT registration & login (`Customer` and `Admin` roles, bcrypt password hashing).
- **Product Storefront:** Search, category filters, price/rating sorting, stock indicators, and wishlist toggling.
- **Shopping Cart & Checkout:** Persistent cart drawer with quantity updates and atomic order checkout with stock decrement.
- **Order Tracking:** Customer order history (`Pending`, `Processing`, `Shipped`, `Delivered`, `Cancelled`).
- **Admin Dashboard:** Live KPI cards (Revenue, Orders, Low Stock, Customers), Product Add/Edit/Delete, and Order Status updates.

## Demo Accounts
- **Customer:** `demo@shoppulse.dev` / `demo123`
- **Admin:** `admin@shoppulse.dev` / `admin123`

## How to Run

### 1. Backend (`http://127.0.0.1:5000`)
```powershell
cd backend
npm install
# Optional: copy .env.example to .env and configure MySQL credentials
npm start
```

### 2. Frontend (`http://localhost:5175`)
```powershell
cd frontend
npm install
npm run dev
```
