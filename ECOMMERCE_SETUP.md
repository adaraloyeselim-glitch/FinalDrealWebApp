# Manual bank transfer setup

## 1. Configure Supabase

1. Create the Supabase project and run the migrations in this folder from oldest to newest with the Supabase CLI.
2. Copy `.env.example` to `.env` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
3. Restart Vite after changing frontend environment values.

```bash
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase db push
```

## 2. Create the administrator

Create the administrator through Supabase Authentication, then add the same Auth user UUID to the `admin_users` table in the SQL editor. Supabase Auth user and administrator access are separate.

## 3. Configure bank details

Sign in at `/admin`, open **Bank details**, and enter the receiving account. No bank account should be hardcoded in the React code.

## 4. Receipts and storage

The `payment-receipts` bucket is private. The migration grants customers upload access for files under `payments/` and signed receipt viewing only to administrators. Do not create public policies for receipt files.

## 5. Checkout testing

1. Place an order with test items and verify that products, customer, order, and items are created server-side using trusted prices.
2. Transfer a test amount and submit a payment reference plus an image/PDF receipt.
3. The order should move from `awaiting_payment` to `awaiting_verification`.
4. In `/admin`, open **Payments**, view the receipt, and confirm or reject it.
5. Confirmed payments should create processing orders and reduce stock exactly once.
6. Rejected payments should expose the rejection reason to the customer and allow a new submission.

## 6. Security notes

- Customers do not set prices. The database RPC reads trusted product prices.
- Only administrators can confirm or reject payments.
- Payment receipts remain private.
- Never put Supabase service-role keys in the frontend.
- The public anon key is safe for browser use when RLS and RPC privileges are correctly configured.
