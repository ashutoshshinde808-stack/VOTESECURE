import { useState } from "react";
import { apiRequest } from "../services/api";
export default function Register({ setPage }) {
  const [form, setForm] = useState({ full_name: "", email: "", mobile: "", password: "" });
  const [message, setMessage] = useState("");
  async function submit(e) {
    e.preventDefault();
    try {
      const data = await apiRequest("/auth/register", { method: "POST", body: JSON.stringify(form) });
      setMessage(data.message + ". You can now log in.");
    } catch (err) { setMessage(err.message); }
  }
  return <section className="form-panel"><h1>Create account</h1><p>Registration is for voter accounts only.</p>
    <form onSubmit={submit}><label>Full name</label><input required value={form.full_name} onChange={e => setForm({...form,full_name:e.target.value})}/>
    <label>Email</label><input type="email" required value={form.email} onChange={e => setForm({...form,email:e.target.value})}/>
    <label>Mobile (optional)</label><input value={form.mobile} onChange={e => setForm({...form,mobile:e.target.value})}/>
    <label>Password (minimum 8 characters)</label><input type="password" minLength="8" required value={form.password} onChange={e => setForm({...form,password:e.target.value})}/>
    <button className="primary" type="submit">Register</button></form>
    {message && <p className="notice">{message}</p>}<p>Already registered? <button className="text-button" onClick={() => setPage("Login")}>Login</button></p>
  </section>;
}
