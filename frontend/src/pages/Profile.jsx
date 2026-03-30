import { useEffect, useState } from "react";
import api from "../api/axios";
import { toast } from "react-toastify";

function Profile() {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    profile_image: null
  });

  const [previewImage, setPreviewImage] = useState(null);

  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    try {
      const res = await api.get("/auth/profile");

      setFormData({
        name: res.data.name,
        email: res.data.email,
        phone: res.data.phone || "",
        password: "",
        profile_image: res.data.profile_image
      });
    } catch (error) {
      toast.error("Error loading profile");
    }
  };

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
      }

      if (formData.profile_image instanceof File) {
        data.append("profile_image", formData.profile_image);
      }

      const res = await api.put("/auth/profile", data);
      toast.success(res.data.message || "Profile updated successfully!");
      fetchProfile();
      setPreviewImage(null);
    } catch (error) {
      toast.error("Failed to update profile");
    }
  };

  const currentDisplayImage = previewImage || 
    (formData.profile_image && typeof formData.profile_image === "string" 
      ? `http://localhost:5000/${formData.profile_image}` 
      : null);

  return (
    <div className="container mt-8 flex justify-center">
      <div className="glass-panel w-full" style={{ maxWidth: "500px" }}>
        <h2 className="text-center mb-6">My Profile</h2>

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