import { useState } from "react";
import { apiRequest } from "../services/api";
export default function Login({ setPage, setUser }) {
  const [form, setForm] = useState({ email: "", password: "" });
  const [message, setMessage] = useState("");
  async function submit(e) {
    e.preventDefault();
    try {
      const data = await apiRequest("/auth/login", { method: "POST", body: JSON.stringify(form) });
      localStorage.setItem("votesecure_token", data.token);
      setUser(data.user);
      setMessage("Login successful");
      setPage(data.user.role === "ADMIN" ? "AdminDashboard" : "VoterDashboard");
    } catch (err) { setMessage(err.message); }
  }
  return <section className="form-panel"><h1>Login</h1><p>Sign in to your VoteSecure account.</p>
    <form onSubmit={submit}><label>Email</label><input type="email" required value={form.email} onChange={e => setForm({...form,email:e.target.value})}/>
    <label>Password</label><input type="password" required value={form.password} onChange={e => setForm({...form,password:e.target.value})}/>
    <button className="primary" type="submit">Login</button></form>
    {message && <p className="notice">{message}</p>}<p>New voter? <button className="text-button" onClick={() => setPage("Register")}>Register</button></p>
  </section>;
}
