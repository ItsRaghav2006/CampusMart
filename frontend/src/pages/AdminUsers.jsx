import { useCallback, useState } from "react";
import { useRequestEffect } from "../api/useRequestEffect";
import api from "../api/axios";
import { toast } from "react-toastify";

function AdminUsers() {
  const [users, setUsers] = useState([]);

  const fetchUsers = useCallback(async (signal) => {
    try {
      const res = await api.get("/auth/admin/users", { signal });
      setUsers(res.data);
    } catch {
      if (signal?.aborted) return;
      toast.error("Failed to fetch users");
    }
  }, []);

  useRequestEffect(fetchUsers);

  const handleDelete = async (id) => {
  if (!window.confirm("Delete this user?")) return;

  try {
    await api.delete(`/auth/admin/user/${id}`);
    toast.success("User deleted");
    fetchUsers();
  } catch {
    toast.error("Error deleting user");
  }
};

const handleMakeAdmin = async (id) => {
  try {
    await api.put(`/auth/admin/make-admin/${id}`);
    toast.success("User is now admin");
    fetchUsers();
  } catch {
    toast.error("Error updating role");
  }
};

  return (
    <div className="container mt-8">
      <h2 className="section-title mb-6">All Users</h2>

      {users.length === 0 ? (
        <p className="text-muted">No users found</p>
      ) : (
        <div className="grid grid-cols-3 gap-4">
          {users.map((user) => (
            <div className="card">

            <div className="card-content p-3">
              
              <h4 className="card-title mb-1">{user.name}</h4>

              <p className="text-muted text-sm">📧 {user.email}</p>

              <p className="mt-1 text-sm">
                Role:
                <span
                  className="badge"
                  style={{
                    background: user.role === "admin" ? "#6f42c1" : "#6c757d",
                    padding: "3px 8px",
                    marginLeft: "6px"
                  }}
                >
                  {user.role}
                </span>
              </p>

              <p className="text-xs text-muted mt-1">
                Joined: {new Date(user.createdAt).toLocaleDateString()}
              </p>
                  
              <div
                style={{
                  borderTop: "1px solid var(--border-color)",
                  marginTop: "12px",
                  paddingTop: "10px"
                }}
              >
                <div className="flex gap-2 justify-between">

                  {user.role !== "admin" && (
                    <button
                      onClick={() => handleMakeAdmin(user._id)}
                      className="btn btn-sm"
                      style={{
                        flex: 1,
                        fontSize: "12px",
                        padding: "6px"
                      }}
                    >
                      Make Admin
                    </button>
                  )}

                  <button
                    onClick={() => handleDelete(user._id)}
                    className="btn btn-danger btn-sm"
                    style={{
                      flex: 1,
                      fontSize: "12px",
                      padding: "6px"
                    }}
                  >
                    Delete
                  </button>

                </div>
              </div>

            </div>
          </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default AdminUsers;
