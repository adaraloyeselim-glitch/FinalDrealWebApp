import { useEffect, useState } from "react";
import { FaArrowRight, FaBoxOpen, FaEnvelope, FaPen, FaTrash } from "react-icons/fa6";
import { isSupabaseConfigured, supabase } from "../lib/supabase";

const emptyProduct = { name: "", description: "", price: 0, category: "DROP — 001", edition: "", image_url: "", sizes: "S,M,L,XL", colors: "Black", stock: 0, active: true };

export default function Admin() {
  const [session, setSession] = useState(null); const [email, setEmail] = useState(""); const [password, setPassword] = useState("");
  const [error, setError] = useState(""); const [notice, setNotice] = useState(""); const [tab, setTab] = useState("payments");
  const [products, setProducts] = useState([]); const [orders, setOrders] = useState([]); const [messages, setMessages] = useState([]);
  const [submissions, setSubmissions] = useState([]); const [draft, setDraft] = useState(emptyProduct); const [editingId, setEditingId] = useState(null);
  const [bank, setBank] = useState({ id: 1, bank_name: "OPay", account_name: "DREAL DRIP LTD", account_number: "9019409304", instructions: "Transfer the exact total, then submit your payment reference and receipt below." });

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    return supabase.auth.onAuthStateChange((_event, nextSession) => setSession(nextSession)).data.subscription.unsubscribe;
  }, []);

  const loadAdminData = async () => {
    const [productResult, orderResult, messageResult, submissionResult, bankResult] = await Promise.all([
      supabase.from("products").select("*").order("created_at"),
      supabase.from("orders").select("*, order_items(*)").order("created_at", { ascending: false }),
      supabase.from("customer_messages").select("*").order("created_at", { ascending: false }),
      supabase.from("payment_submissions").select("*").order("submitted_at", { ascending: false }),
      supabase.from("bank_settings").select("*").eq("id", 1).maybeSingle()
    ]);
    setProducts(productResult.data || []); setOrders(orderResult.data || []); setMessages(messageResult.data || []); setSubmissions(submissionResult.data || []);
    if (bankResult.data) setBank(bankResult.data);
    setError(productResult.error?.message || orderResult.error?.message || messageResult.error?.message || submissionResult.error?.message || bankResult.error?.message || "");
  };
  useEffect(() => {
    if (!session) return undefined;
    loadAdminData();
    const refreshTimer = window.setInterval(loadAdminData, 5000);
    return () => window.clearInterval(refreshTimer);
  }, [session]);

  const login = async (event) => { event.preventDefault(); setError(""); const { error: loginError } = await supabase.auth.signInWithPassword({ email, password }); if (loginError) setError(loginError.message); };
  const saveProduct = async (event) => { event.preventDefault(); setError(""); const payload = { ...draft, price: Number(draft.price), stock: Number(draft.stock), sizes: draft.sizes.split(',').map(v => v.trim()).filter(Boolean), colors: draft.colors.split(',').map(v => v.trim()).filter(Boolean) }; const result = editingId ? await supabase.from("products").update(payload).eq("id", editingId) : await supabase.from("products").insert(payload); if (result.error) setError(result.error.message); else { setDraft(emptyProduct); setEditingId(null); loadAdminData(); } };
  const uploadImage = async (event) => { const file = event.target.files?.[0]; if (!file) return; const path = `${Date.now()}-${file.name}`; const { error: uploadError } = await supabase.storage.from("product-images").upload(path, file, { cacheControl: "3600", upsert: false }); if (uploadError) return setError(uploadError.message); setDraft(current => ({ ...current, image_url: supabase.storage.from("product-images").getPublicUrl(path).data.publicUrl })); };
  const editProduct = (product) => { setEditingId(product.id); setDraft({ ...emptyProduct, ...product, sizes: (product.sizes || []).join(','), colors: (product.colors || []).join(',') }); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const deleteProduct = async (id) => { await supabase.from("products").delete().eq("id", id); loadAdminData(); };
  const saveBank = async (event) => { event.preventDefault(); const { error: saveError } = await supabase.from("bank_settings").upsert({ ...bank, id: 1, updated_at: new Date().toISOString() }); if (saveError) setError(saveError.message); else { setNotice("Bank details saved."); setError(""); } };
  const confirmPayment = async (orderId) => { setError(""); const { error: actionError } = await supabase.rpc("confirm_manual_payment", { order_id: orderId }); if (actionError) setError(actionError.message); else { setNotice("Payment confirmed and order moved to processing."); loadAdminData(); } };
  const rejectPayment = async (orderId) => { const reason = window.prompt("Reason for rejecting this payment:"); if (!reason) return; const { error: actionError } = await supabase.rpc("reject_manual_payment", { order_id: orderId, reason }); if (actionError) setError(actionError.message); else { setNotice("Payment rejected. The customer can submit proof again."); loadAdminData(); } };
  const updateStatus = async (orderId, manual_order_status, delivery_status) => { await supabase.from("orders").update({ manual_order_status, delivery_status }).eq("id", orderId); loadAdminData(); };
  const viewReceipt = async (path) => { const { data, error: receiptError } = await supabase.storage.from("payment-receipts").createSignedUrl(path, 3600); if (receiptError) setError(receiptError.message); else window.open(data.signedUrl, '_blank', 'noopener'); };
  const awaiting = orders.filter(order => ["awaiting_payment", "awaiting_verification"].includes(order.manual_payment_status));

  if (!isSupabaseConfigured) return <div className="page-shell admin-page"><h1>Admin unavailable</h1><p>Add the Supabase environment values to continue.</p></div>;
  if (!session) return <div className="admin-login page-shell"><form onSubmit={login}><span className="eyebrow">Dreal Drip</span><h1>Admin access</h1><label>Email<input type="email" value={email} onChange={e => setEmail(e.target.value)} required /></label><label>Password<input type="password" value={password} onChange={e => setPassword(e.target.value)} required /></label>{error && <p className="form-error">{error}</p>}<button className="checkout-button">Sign in <FaArrowRight /></button></form></div>;

  return <div className="admin-page page-shell"><header className="admin-header"><div><span className="eyebrow">Dreal Drip management</span><h1>Dashboard</h1></div><button onClick={() => supabase.auth.signOut()}>Sign out</button></header>
    <nav className="admin-tabs"><button className={tab === "payments" ? "active" : ""} onClick={() => setTab("payments")}>Payments ({awaiting.length})</button><button className={tab === "products" ? "active" : ""} onClick={() => setTab("products")}>Products</button><button className={tab === "orders" ? "active" : ""} onClick={() => setTab("orders")}>Orders ({orders.length})</button><button className={tab === "bank" ? "active" : ""} onClick={() => setTab("bank")}>Bank details</button><button className={tab === "messages" ? "active" : ""} onClick={() => setTab("messages")}>Messages ({messages.length})</button></nav>
    {error && <p role="alert" className="form-error">{error}</p>} {notice && <p className="form-success">{notice}</p>}
    {tab === "payments" && <section className="admin-list admin-orders">{awaiting.length ? awaiting.map(order => { const submission = submissions.find(item => item.order_id === order.id); return <article key={order.id}><div><span>{order.order_reference}</span><h3>{order.customer_snapshot?.name || "Customer"}</h3><p>{order.customer_snapshot?.email} · ₦{Number(order.total).toLocaleString()}</p><p>Transfer ref: {submission?.payment_reference || "—"}</p><p>Status: {order.manual_payment_status === "awaiting_payment" ? "Waiting for customer transfer" : "Submitted for verification"}</p><p>Submitted: {submission ? new Date(submission.submitted_at).toLocaleString() : "Not submitted — transfer confirmed manually"}</p><ul>{order.order_items?.map(item => <li key={item.id}>{item.quantity} × {item.product_name}</li>)}</ul></div><div className="payment-actions">{submission?.receipt_path && <button onClick={() => viewReceipt(submission.receipt_path)}>View receipt</button>}<button className="confirm-action" onClick={() => confirmPayment(order.id)}>Confirm transfer</button><button onClick={() => rejectPayment(order.id)}>Reject transfer</button></div></article>; }) : <p>No transfer orders are awaiting confirmation.</p>}</section>}
    {tab === "bank" && <section className="admin-grid"><form className="admin-product-form" onSubmit={saveBank}><h2>Bank transfer account</h2><label>Bank name<input value={bank.bank_name || ""} onChange={e => setBank({ ...bank, bank_name: e.target.value })} required /></label><label>Account name<input value={bank.account_name || ""} onChange={e => setBank({ ...bank, account_name: e.target.value })} required /></label><label>Account number<input value={bank.account_number || ""} onChange={e => setBank({ ...bank, account_number: e.target.value })} required /></label><label>Instructions<textarea value={bank.instructions || ""} onChange={e => setBank({ ...bank, instructions: e.target.value })} /></label><button className="checkout-button">Save bank details</button></form></section>}
    {tab === "products" && <section className="admin-grid"><form className="admin-product-form" onSubmit={saveProduct}><h2>{editingId ? "Edit product" : "Add product"}</h2>{Object.keys(emptyProduct).filter(key => !["sizes", "colors", "active", "image_url"].includes(key)).map(key => <label key={key}>{key.replace("_", " ")}<input type={key === "price" || key === "stock" ? "number" : "text"} value={draft[key]} onChange={e => setDraft({ ...draft, [key]: e.target.value })} required={key === "name" || key === "price"} /></label>)}<label>Sizes<input value={draft.sizes} onChange={e => setDraft({ ...draft, sizes: e.target.value })} /></label><label>Colours<input value={draft.colors} onChange={e => setDraft({ ...draft, colors: e.target.value })} /></label><label>Product image<input type="file" accept="image/*" onChange={uploadImage} /></label><button className="checkout-button">{editingId ? "Save changes" : "Add product"} <FaBoxOpen /></button></form><div className="admin-list">{products.map(product => <article key={product.id}><img src={product.image_url} alt="" /><div><h3>{product.name}</h3><p>₦{Number(product.price).toLocaleString()} · Stock: {product.stock}</p></div><div className="admin-row-actions"><button onClick={() => editProduct(product)} aria-label={`Edit ${product.name}`}><FaPen /></button><button onClick={() => deleteProduct(product.id)} aria-label={`Delete ${product.name}`}><FaTrash /></button></div></article>)}</div></section>}
    {tab === "orders" && <section className="admin-list admin-orders">{orders.map(order => <article key={order.id}><div><span>{order.order_reference}</span><h3>{order.customer_snapshot?.name || "Customer"}</h3><p>{order.manual_payment_status || order.payment_status} · {order.manual_order_status || order.delivery_status}</p><p>₦{Number(order.total).toLocaleString()}</p></div><select value={order.manual_order_status || "pending_verification"} onChange={e => updateStatus(order.id, e.target.value, e.target.value === "processing" ? "processing" : e.target.value)}><option value="pending_verification">Pending verification</option><option value="processing">Processing</option><option value="shipped">Shipped</option><option value="delivered">Delivered</option><option value="cancelled">Cancelled</option></select></article>)}</section>}
    {tab === "messages" && <section className="admin-list">{messages.map(message => <article key={message.id}><FaEnvelope /><div><h3>{message.subject}</h3><p>{message.name} · {message.email}</p><p>{message.message}</p></div></article>)}</section>}
  </div>;
}

