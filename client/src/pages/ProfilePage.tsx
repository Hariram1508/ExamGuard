import { useState, type FormEvent } from "react";
import { KeyRound, Save, UserCircle } from "lucide-react";
import api from "../api";
import { useAuth } from "../context/AuthContext";

export function ProfilePage() {
  const { user, updateUser } = useAuth();
  const [name, setName] = useState(user?.name || "");
  const [profileMsg, setProfileMsg] = useState("");
  const [profileErr, setProfileErr] = useState("");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [pwMsg, setPwMsg] = useState("");
  const [pwErr, setPwErr] = useState("");

  const saveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setProfileMsg("");
    setProfileErr("");
    try {
      const res = await api.patch("/auth/profile", { name });
      updateUser(res.data.user);
      setProfileMsg("Profile updated successfully.");
    } catch (err: any) {
      setProfileErr(err.response?.data?.message || "Unable to update profile");
    }
  };

  const changePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPwMsg("");
    setPwErr("");
    try {
      const res = await api.patch("/auth/password", { currentPassword, newPassword });
      setPwMsg(res.data.message);
      setCurrentPassword("");
      setNewPassword("");
    } catch (err: any) {
      setPwErr(err.response?.data?.message || "Unable to change password");
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold">Profile &amp; Security</h1>
        <p className="mt-2 text-sm text-slate-500">Manage your account details and password.</p>
      </div>

      <form onSubmit={saveProfile} className="rounded-2xl bg-white p-6 shadow-soft">
        <h2 className="flex items-center gap-2 text-lg font-extrabold">
          <UserCircle size={20} className="text-indigo-600" /> Account information
        </h2>
        <div className="mt-4 space-y-4">
          <label className="block text-sm font-bold">
            Full name
            <input
              className="field"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              minLength={2}
            />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <small className="text-xs font-bold text-slate-400">Email</small>
              <p className="mt-1 text-sm font-semibold">{user?.email}</p>
            </div>
            <div>
              <small className="text-xs font-bold text-slate-400">Role</small>
              <p className="mt-1 text-sm font-bold capitalize text-indigo-600">{user?.role}</p>
            </div>
          </div>
          {profileMsg && <p className="text-xs font-bold text-emerald-600">{profileMsg}</p>}
          {profileErr && <p className="text-xs font-bold text-rose-600">{profileErr}</p>}
          <button className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-indigo-700">
            <Save size={15} /> Save profile
          </button>
        </div>
      </form>

      <form onSubmit={changePassword} className="rounded-2xl bg-white p-6 shadow-soft">
        <h2 className="flex items-center gap-2 text-lg font-extrabold">
          <KeyRound size={20} className="text-indigo-600" /> Change password
        </h2>
        <div className="mt-4 space-y-4">
          <label className="block text-sm font-bold">
            Current password
            <input
              type="password"
              className="field"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
            />
          </label>
          <label className="block text-sm font-bold">
            New password (8+ characters)
            <input
              type="password"
              className="field"
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
          </label>
          {pwMsg && <p className="text-xs font-bold text-emerald-600">{pwMsg}</p>}
          {pwErr && <p className="text-xs font-bold text-rose-600">{pwErr}</p>}
          <button className="rounded-xl bg-[#111d42] px-5 py-2.5 text-sm font-bold text-white hover:bg-indigo-900">
            Update password
          </button>
        </div>
      </form>
    </div>
  );
}
