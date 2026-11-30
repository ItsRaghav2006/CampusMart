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

  const [previewImage, setPreviewImage] = useState(null);

  const fetchProfile = useCallback(async (signal) => {
    try {
      const res = await api.get("/auth/profile", { signal });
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
      data.append("name", formData.name);
      data.append("phone", formData.phone);
      
      if (formData.password) {
        data.append("password", formData.password);
        data.append("currentPassword", formData.currentPassword);
      }

      if (formData.profile_image instanceof File) {
        data.append("profile_image", formData.profile_image);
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
    <div className="container mt-8 flex justify-center">
      <div className="glass-panel w-full" style={{ maxWidth: "500px" }}>
        <h2 className="text-center mb-6">My Profile</h2>
        {user.emailVerified && <Reputation subject={user._id} />}
        <p role="status">{emailVerified ? "Campus email verified" : "Campus email verification required to buy, list or moderate."}</p>
        {!emailVerified && <button type="button" className="btn btn-secondary" onClick={resend} disabled={sending}>Resend verification email</button>}

        <div className="flex flex-col items-center mb-8">
          <div 
            style={{
              width: "120px",
              height: "120px",
              borderRadius: "50%",
              overflow: "hidden",
              border: "4px solid var(--primary)",
              marginBottom: "1rem",
              background: "var(--bg-dark)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "3rem",
              boxShadow: "var(--shadow-card)"
            }}
          >
            {currentDisplayImage ? (
              <img
                src={currentDisplayImage}
                alt="Profile"
                style={{ width: "100%", height: "100%", objectFit: "cover" }}
              />
            ) : (
              "👤"
            )}
          </div>
          <div style={{ fontSize: "24px", fontWeight: "bold", color: "var(--text-main)", marginBottom: "4px" }}>
            {formData.name || "User Name"}
          </div>
          <div style={{ fontSize: "16px", color: "var(--text-muted)" }}>
            {formData.email || "user@example.com"}
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Profile Picture</label>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleImageChange}
              style={{ background: 'transparent', padding: '0.5rem 0' }}
            />
          </div>

          <div className="form-group">
            <label>Full Name</label>
            <input
              type="text"
              name="name"
              value={formData.name}
              onChange={handleChange}
              required
            />
          </div>


          <div className="form-group">
            <label>Phone Number</label>
            <input
              type="text"
              name="phone"
              value={formData.phone}
              onChange={handleChange}
              placeholder="+91 9876543210"
            />
          </div>

          <div className="form-group">
            <label>Current Password (required to change password)</label>
            <input type="password" name="currentPassword" value={formData.currentPassword} onChange={handleChange} required={Boolean(formData.password)} />
          </div>
          <div className="form-group mb-6">
            <label>New Password (Optional)</label>
            <input
              type="password"
              name="password"
              placeholder="Leave blank to keep current password"
              value={formData.password}
              onChange={handleChange}
            />
          </div>

          <button type="submit" className="w-full btn" style={{ padding: '0.8rem' }}>
            Update Profile
          </button>
        </form>
      </div>
    </div>
  );
}

export default Profile;
