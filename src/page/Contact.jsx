import { useState } from "react";
import { FaArrowRight, FaEnvelope, FaInstagram, FaLocationDot } from "react-icons/fa6";
import { isSupabaseConfigured, supabase } from "../lib/supabase";

function Contact() {
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState("");
  const submit = async (event) => {
    event.preventDefault();
    if (!isSupabaseConfigured) { setError("Contact service is not configured yet."); return; }
    setStatus("sending"); setError("");
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    const { error: databaseError } = await supabase.from("customer_messages").insert({
      name: values.name.trim(), email: values.email.trim(), subject: values.topic, message: values.message.trim(),
    });
    if (databaseError) { setError(databaseError.message); setStatus("error"); return; }
    try { await supabase.functions.invoke("send-contact-email", { body: { name: values.name.trim(), email: values.email.trim(), subject: values.topic, message: values.message.trim() } }); }
    catch (emailError) { console.error("Notification email failed:", emailError); }
    setStatus("sent"); form.reset();
  };
  return (
    <div className="contact-page page-shell">
      <header className="page-heading"><div><span className="eyebrow">Talk to us</span><h1>Stay<br />connected.</h1></div><p>Questions, collaborations,<br />or wholesale inquiries.</p></header>
      <div className="contact-layout">
        <aside className="contact-details"><div><FaEnvelope /><span>Email</span><a href="mailto:hello@drealdrip.com">hello@drealdrip.com</a></div><div><FaInstagram /><span>Social</span><a href="https://instagram.com">@drealdrip</a></div><div><FaLocationDot /><span>Based in</span><p>Lagos, Nigeria</p></div></aside>
        <form className="contact-form" onSubmit={submit}>
          <label>Name<input required name="name" placeholder="Your name" /></label>
          <label>Email<input required type="email" name="email" placeholder="you@email.com" /></label>
          <label>Topic<select name="topic" defaultValue=""><option value="" disabled>Select a topic</option><option>Order support</option><option>Collaboration</option><option>Wholesale</option></select></label>
          <label>Message<textarea required name="message" rows="5" placeholder="Tell us what's on your mind" /></label>
          <button className="checkout-button" disabled={status === "sending"}>{status === "sent" ? "Message sent — we'll be in touch" : status === "sending" ? "Sending..." : <>Send message <FaArrowRight /></>}</button>
          {error && <p role="alert" className="form-error">{error}</p>}
        </form>
      </div>
    </div>
  );
}
export default Contact;

