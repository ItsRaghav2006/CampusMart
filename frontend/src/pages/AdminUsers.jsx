import {DataTable, PageHeading} from "../components/Workspace";
import { useCallback, useState } from "react";
import { useRequestEffect } from "../api/useRequestEffect";
import api from "../api/axios";
import { toast } from "react-toastify";

function AdminUsers() {
  const [users, setUsers] = useState(null);
  const [loadFailed,setLoadFailed]=useState(false);

  const fetchUsers = useCallback(async (signal) => {
    try {
      const res = await api.get("/auth/admin/users", { signal });
      setUsers(res.data);
    } catch {
      if (signal?.aborted) return;
      setLoadFailed(true);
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
  if (!window.confirm("Grant this account administrator permissions?")) return;
  try {
    await api.put(`/auth/admin/make-admin/${id}`);
    toast.success("User is now admin");
    fetchUsers();
  } catch {
    toast.error("Error updating role");
  }
};

  const [query,setQuery]=useState("");
  const visible=users?.filter(user=>(user.name+" "+user.email).toLowerCase().includes(query.trim().toLowerCase()));
  return <main className="workspace-page"><PageHeading title="Users"/>
    <div className="workspace-toolbar"><label>Search users<input type="search" value={query} onChange={e=>setQuery(e.target.value)}/></label></div>
    {loadFailed ? <p role="alert">Could not load users.</p> : !visible ? <p role="status">Loading users?</p> : !visible.length ? <p role="status">No matching users.</p> :
      <DataTable caption="User accounts" columns={["Name","Email","Role","Joined","Actions"]}>
        {visible.map(user=><tr key={user._id}><th scope="row">{user.name}</th><td>{user.email}</td><td><span className="state-pill">{user.role==="admin"?"Administrator":"Member"}</span></td><td>{new Date(user.createdAt).toLocaleDateString()}</td>
          <td>{user.role!=="admin" && <div className="inline-actions"><button className="utility-button" onClick={()=>handleMakeAdmin(user._id)}>Make admin</button><button className="utility-button danger-action" onClick={()=>handleDelete(user._id)}>Delete</button></div>}</td></tr>)}
      </DataTable>}
  </main>;
}

export default AdminUsers;
