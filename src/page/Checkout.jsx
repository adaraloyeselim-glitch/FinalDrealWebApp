import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { isSupabaseConfigured, supabase } from "../lib/supabase";
import { FaArrowRight } from "react-icons/fa6";

const defaultBank = {
  bank_name: "OPay",
  account_name: "DREAL DRIP LTD",
  account_number: "9019409304",
  instructions: "Transfer the exact total shown above, then submit your payment reference and receipt below."
};

export default function Checkout({ cart, clearCart }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [order, setOrder] = useState(null);
  const [bank, setBank] = useState(defaultBank);
  const [customerEmail, setCustomerEmail] = useState("");
  const [paymentStatus, setPaymentStatus] = useState("awaiting_payment");
  const [proofSubmitted, setProofSubmitted] = useState(false);
  const money = (value) => `₦${Number(value || 0).toLocaleString()}`;
  const total = cart.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0);
  const applyBankDetails = (details) => setBank({
    ...defaultBank,
    bank_name: details?.bank_name?.trim() || defaultBank.bank_name,
    account_name: details?.account_name?.trim() || defaultBank.account_name,
    account_number: details?.account_number?.trim() || defaultBank.account_number,
    instructions: details?.instructions?.trim() || defaultBank.instructions
  });

  useEffect(() => {
    const saved = sessionStorage.getItem("drealdrip_order");
    if (!saved || !isSupabaseConfigured) return;
    try {
      const savedOrder = JSON.parse(saved);
      setOrder(savedOrder); setCustomerEmail(savedOrder.email || "");
      supabase.from("bank_settings").select("*").eq("id", 1).single().then(({ data }) => applyBankDetails(data));
    } catch { sessionStorage.removeItem("drealdrip_order"); }
  }, []);

  useEffect(() => {
    if (!order?.reference || !customerEmail || !isSupabaseConfigured) return;
    let active = true;
    const checkStatus = async () => {
      const { data } = await supabase.rpc("lookup_manual_order", { order_reference: order.reference, customer_email: customerEmail });
      if (!active || !data) return;
      setPaymentStatus(data.payment_status);
      if (data.payment_status === "paid") sessionStorage.removeItem("drealdrip_order");
    };
    checkStatus();
    const timer = window.setInterval(checkStatus, 4000);
    return () => { active = false; window.clearInterval(timer); };
  }, [order?.reference, customerEmail]);

  const submitOrder = async (event) => {
    event.preventDefault(); if (busy) return;
    setBusy(true); setError("");
    const customer = Object.fromEntries(new FormData(event.currentTarget));
    if (!isSupabaseConfigured) { setError("Checkout service is not configured yet. Add the Supabase URL and public key to .env."); setBusy(false); return; }
    const { data, error: rpcError } = await supabase.rpc("create_manual_order", {
      customer, items: cart.map(({ id, quantity, size, color }) => ({ product_id: id, quantity, size: size || null, color: color || null }))
    });
    if (rpcError || !data?.reference) { setError(rpcError?.message || "Could not create your order."); setBusy(false); return; }
    const { data: bankData } = await supabase.from("bank_settings").select("*").eq("id", 1).single();
    const createdOrder = { ...data, email: customer.email.trim() };
    sessionStorage.setItem("drealdrip_order", JSON.stringify(createdOrder));
    setCustomerEmail(customer.email.trim()); applyBankDetails(bankData); setOrder(createdOrder); clearCart(); setBusy(false);
  };

  const submitProof = async (event) => {
    event.preventDefault(); if (busy) return;
    setBusy(true); setError("");
    const form = new FormData(event.currentTarget);
    let receiptPath = null;
    const file = form.get("receipt");
    if (file && file.name) {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-");
      receiptPath = `payments/${order.reference}-${Date.now()}-${safeName}`;
      const { error: uploadError } = await supabase.storage.from("payment-receipts").upload(receiptPath, file, { contentType: file.type });
      if (uploadError) { setError(uploadError.message); setBusy(false); return; }
    }
    const { error: rpcError } = await supabase.rpc("submit_manual_payment", {
      order_reference: order.reference,
      customer_email: customerEmail,
      transfer_reference: String(form.get("payment_reference") || "Manual bank transfer"),
      receipt_path: receiptPath,
      notes: String(form.get("notes") || "")
    });
    if (rpcError) { setError(rpcError.message); setBusy(false); return; }
    setProofSubmitted(true); setPaymentStatus("awaiting_verification"); setBusy(false);
  };

  if (order) return <div className="page-shell checkout-page"><header className="page-heading"><div><span className="eyebrow">Order {order.reference}</span><h1>Bank transfer.</h1></div></header><div className="cart-layout"><section className="bank-transfer-panel"><span className="status-pill">Awaiting payment</span><h2>Transfer to this account</h2>{bank ? <><div><span>Bank name</span><strong>{bank.bank_name || "Pending"}</strong></div><div><span>Account name</span><strong>{bank.account_name || "Pending"}</strong></div><div><span>Account number</span><strong>{bank.account_number || "Pending"}</strong></div></> : <p>Loading your payment details...</p>}<div><span>Amount to transfer</span><strong>{money(order.total)}</strong></div><div><span>Order reference</span><strong>{order.reference}</strong></div><p>{bank?.instructions}</p></section><section className="payment-proof-panel">{paymentStatus === "paid" || proofSubmitted || paymentStatus === "awaiting_verification" ? <><span className="status-pill status-warning">Payment submitted</span><h2>Awaiting admin verification.</h2><p>Your transfer details are now in our dashboard. We will confirm your order shortly.</p></> : <form className="contact-form checkout-form" onSubmit={submitProof}><h2>Confirm your transfer</h2><label>Payment or transaction reference<input required name="payment_reference" /></label><label>Payment receipt or screenshot<input required type="file" name="receipt" accept="image/*,.pdf" /></label><label>Transfer note<textarea name="notes" rows="3" /></label>{error && <p role="alert" className="form-error checkout-address">{error}</p>}<button className="checkout-button" disabled={busy}>{busy ? "Submitting..." : "Submit payment proof"}</button></form>}</section>

            <section className={`transfer-confirmation ${paymentStatus === "paid" ? "order-confirmed" : ""}`}><span className={`status-pill ${paymentStatus === "paid" ? "status-confirmed" : "status-warning"}`}>{paymentStatus === "paid" ? "Order confirmed" : "Not yet confirmed"}</span>{paymentStatus === "paid" ? <><h2>Payment confirmed.</h2><p>Your DREAL DRIP order has been confirmed. We have received your transfer and your order is now being processed.</p></> : <><h2>We are checking your payment.</h2><p>Your order is on our dashboard. Do not leave or refresh if you have just transferred the money. Your payment will be confirmed shortly.</p><p className="confirmation-note">Go back to the shop while your payment is getting confirmed. It might take a while. Keep your order reference: <strong>{order.reference}</strong></p></>}<button className="checkout-button" onClick={() => navigate("/shop")}>Go back to shop <FaArrowRight /></button></section></div></div>;

  return <div className="cart-page page-shell"><header className="page-heading"><div><span className="eyebrow">Manual bank transfer</span><h1>Checkout.</h1></div><span>{money(total)}</span></header>{cart.length ? <div className="cart-layout"><form className="contact-form checkout-form" onSubmit={submitOrder}><p className="checkout-address">Enter your details to create your order and view the bank account.</p><label>Full name<input required name="name" autoComplete="name" /></label><label>Email<input required type="email" name="email" autoComplete="email" /></label><label>Phone<input required name="phone" autoComplete="tel" /></label><label>Delivery city<input required name="city" /></label><label className="checkout-address">Delivery address<textarea required name="address" rows="3" /></label><label>State<input required name="state" /></label>{error && <p role="alert" className="form-error checkout-address">{error}</p>}<button className="checkout-button" disabled={busy}>{busy ? "Creating order..." : <>View bank details <FaArrowRight /></>}</button></form><aside className="order-summary"><span className="eyebrow">Order summary</span><div><span>Items</span><strong>{cart.length}</strong></div><div><span>Subtotal</span><strong>{money(total)}</strong></div><hr /><div className="summary-total"><span>Total</span><strong>{money(total)}</strong></div></aside></div> : <div className="empty-cart"><h2>Your cart is empty.</h2><button className="checkout-button" onClick={() => navigate("/shop")}>Shop collection</button></div>}</div>;
}

