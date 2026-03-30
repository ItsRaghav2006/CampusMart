import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import Home from "./pages/Home";
import Login from "./pages/Login";
import Register from "./pages/Register";
import NotFound from "./pages/NotFound";
import Navbar from "./components/Navbar";
import ProtectedRoute from "./components/ProtectedRoute";
import Dashboard from "./pages/Dashboard";
import AdminDashboard from "./pages/AdminDashboard";
import UserDashboard from "./pages/UserDashboard";
import RoleProtectedRoute from "./components/RoleProtectedRoute";
import AddProduct from "./pages/AddProduct";
import SellerOrders from "./pages/SellerOrders";
import ProductDetails from "./pages/ProductDetails";
import Profile from "./pages/Profile";
import EditProduct from "./pages/EditProduct";
import ManageCategories from "./pages/ManageCategories";
import AdminProducts from "./pages/AdminProducts";
import AdminOrders from "./pages/AdminOrders";
import AdminUsers from "./pages/AdminUsers";


function App() {
  return (
    <Router>
  <ToastContainer theme="dark" position="bottom-right" autoClose={3000} />
  <Navbar />
  <div className="container">
  <Routes>
    <Route path="/" element={<Home />} />
    <Route path="/login" element={<Login />} />
    <Route path="/register" element={<Register />} />

    <Route
      path="/admin"
      element={
      <RoleProtectedRoute allowedRoles={["admin"]}>
        <AdminDashboard />
      </RoleProtectedRoute>
     }
    />

    <Route
      path="/dashboard"
      element={
        <RoleProtectedRoute allowedRoles={["student"]}>
          <UserDashboard />
        </RoleProtectedRoute>
      }
    />

    <Route path="*" element={<NotFound />} />
    <Route
      path="/add-product"
      element={
        <RoleProtectedRoute allowedRoles={["student"]}>
          <AddProduct />
        </RoleProtectedRoute>
      }
    />
    <Route
  path="/seller-orders"
  element={
    <RoleProtectedRoute allowedRoles={["student"]}>
      <SellerOrders />
    </RoleProtectedRoute>
  }
  />
  <Route path="/product/:id" element={<ProductDetails />} />

  <Route
    path="/profile"
    element={
      <ProtectedRoute>
        <Profile />
      </ProtectedRoute>
    }
  />
  <Route path="/edit-product/:id" element={<EditProduct />} />
  <Route path="/admin/categories" element={<ManageCategories />} />
  <Route path="/admin/products" element={<AdminProducts />} />
  <Route path="/admin/orders" element={<AdminOrders />} />
  <Route path="/admin/users" element={<AdminUsers />} />
  </Routes>
  </div>
</Router>
  );
}

export default App;