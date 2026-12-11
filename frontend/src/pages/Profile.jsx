import {PageHeading,PasswordInput} from "../components/Workspace";
import Reputation from "../components/Reputation";
import { useCallback, useContext, useState } from "react";
import { useRequestEffect } from "../api/useRequestEffect";
import { useNavigate } from "react-router-dom";
import { AuthContext } from "../context/auth";
import api, { assetUrl } from "../api/axios";
import { toast } from "react-toastify";

function Profile() {
  const { user, updateUser, logout } = useContext(AuthContext);
  const navigate = useNavigate();
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [emailVerified, setEmailVerified] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    currentPassword: "",
    profile_image: null
  });

  const [original, setOriginal] = useState({});
  const [previewImage, setPreviewImage] = useState(null);

  const fetchProfile = useCallback(async (signal) => {
    try {
      const res = await api.get("/auth/profile", { signal });
      setOriginal(res.data);
      setEmailVerified(res.data.emailVerified);

      setFormData({
        name: res.data.name,
        email: res.data.email,
        phone: res.data.phone || "",
        password: "",
        currentPassword: "",
        profile_image: res.data.profile_image
      });
    } catch {
      if (signal?.aborted) return;
      setLoadFailed(true);
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useRequestEffect(fetchProfile);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setFormData({
        ...formData,
        profile_image: file
      });
      // Set preview
      const reader = new FileReader();
      reader.onloadend = () => {
        setPreviewImage(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const data = new FormData();
      if (e.currentTarget.id === "password-form") {
        data.append("password", formData.password);
        data.append("currentPassword", formData.currentPassword);
      } else {
        if (formData.name !== original.name) data.append("name", formData.name);
        if (formData.phone !== (original.phone || "")) data.append("phone", formData.phone);
        if (formData.profile_image instanceof File) data.append("profile_image", formData.profile_image);
      }

      const res = await api.put("/auth/profile", data);
      toast.success(res.data.message || "Profile updated successfully!");
      if (res.data.signInRequired) {
        logout();
        navigate("/login", { replace: true });
        return;
      }
      updateUser(res.data.user);
      fetchProfile();
      setPreviewImage(null);
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to update profile");
    }
  };

  const resend = async () => {
    setSending(true);
    try {
      const { data } = await api.post("/auth/resend-verification", { email: user.email }, { anonymous: true });
      toast.info(data.message);
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not request verification");
    } finally {
      setSending(false);
    }
  };

  if (loading) return <p role="status">Loading profile…</p>;
  if (loadFailed) return <p role="alert">Could not load your profile. Refresh to try again.</p>;

  const currentDisplayImage = previewImage ||
    (formData.profile_image && typeof formData.profile_image === "string"
      ? assetUrl(formData.profile_image)
      : null);

  return (
    <main className="workspace-page profile-workspace">
      <PageHeading title="Profile"/>
      <section className="profile-layout">
        <div className="profile-identity">
          <div className="profile-avatar">{currentDisplayImage ? <img src={currentDisplayImage} alt=""/> : formData.name?.[0]?.toUpperCase()}</div>
          <strong>{original.name}</strong><p>{original.email}</p>
          <p role="status" className="state-pill">{emailVerified ? "Email verified" : "Email verification required"}</p>
          {!emailVerified && <button type="button" className="utility-button" onClick={resend} disabled={sending}>Resend verification email</button>}
          {user.emailVerified && <Reputation subject={user._id}/>}
        </div>
        <form className="workspace-surface" onSubmit={handleSubmit}><h2>Account details</h2>
          <div className="form-group">
            <label htmlFor="profile-image">Profile Picture</label>
            <input
              id="profile-image" type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleImageChange}
              style={{ background: 'transparent', padding: '0.5rem 0' }}
            />
          </div>

          <div className="form-group">
            <label htmlFor="Profile-name">Full Name</label>
            <input
              autoComplete="name" id="Profile-name" type="text"
              name="name"
              value={formData.name}
              onChange={handleChange}
              required
            />
          </div>


          <div className="form-group">
            <label htmlFor="Profile-phone">Phone Number</label>
            <input
              id="Profile-phone" type="tel" autoComplete="tel" maxLength={25} pattern="[+0-9 \(\)\-]*" title="Use digits, spaces, parentheses, + or -"
              name="phone"
              value={formData.phone}
              onChange={handleChange}
              placeholder="+91 9876543210"
            />
          </div>

          {original.profile_image && <button type="button" className="btn btn-secondary" onClick={async ()=>{
            try {await api.delete("/auth/profile/image");updateUser({...user,profile_image:""});setPreviewImage(null);await fetchProfile();toast.success("Profile picture removed.");}
            catch {toast.error("Could not remove profile picture.");}
          }}>Remove profile picture</button>}
          <button className="btn">Update Profile</button>
        </form>
        </section>
        <form className="workspace-surface profile-password" id="password-form" onSubmit={handleSubmit}>
          <h2>Change password</h2>
          <div className="form-group">
            <label htmlFor="Profile-currentPassword">Current Password (required to change password)</label>
            <PasswordInput id="Profile-currentPassword" autoComplete="current-password" name="currentPassword" value={formData.currentPassword} onChange={handleChange} required />
          </div>
          <div className="form-group mb-6">
            <label htmlFor="Profile-password">New Password</label>
            <PasswordInput
              id="Profile-password"
              name="password"
              autoComplete="new-password" minLength={10} required
              value={formData.password}
              onChange={handleChange}
            />
          </div>

          <button type="submit" className="w-full btn" style={{ padding: '0.8rem' }}>
            Change password
          </button>
        </form>
      </main>
  );
}

export default Profile;
