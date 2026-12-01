import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import { createElement } from "react";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import Navbar from "./components/Navbar";
import ProtectedRoute from "./components/ProtectedRoute";
import RoleProtectedRoute from "./components/RoleProtectedRoute";
import Commerce from "./pages/Commerce";
import Discovery from "./pages/Discovery";
import Intelligence from "./pages/Intelligence";
import Home from "./pages/Home";
import Login from "./pages/Login";
import Register from "./pages/Register";
import AccountLink from "./pages/AccountLink";
import NotFound from "./pages/NotFound";
import AdminDashboard from "./pages/AdminDashboard";
import UserDashboard from "./pages/UserDashboard";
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
  const adminRoutes = [
    ["/admin", AdminDashboard], ["/admin/categories", ManageCategories], ["/admin/products", AdminProducts],
    ["/admin/orders", AdminOrders], ["/admin/users", AdminUsers]
  ];
  return (
    <Router>
      <ToastContainer theme="dark" position="bottom-right" autoClose={3000} />
      <Navbar />
      <div className="container">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/discover" element={<Discovery />} />
          <Route path="/intelligence" element={<RoleProtectedRoute allowedRoles={["student","admin"]} requireVerified><Intelligence /></RoleProtectedRoute>} />
          <Route path="/commerce" element={<RoleProtectedRoute allowedRoles={["student","admin"]} requireVerified><Commerce /></RoleProtectedRoute>} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          {["verify-email", "request-password-reset", "reset-password"].map(mode => (
            <Route key={mode} path={"/" + mode} element={<AccountLink key={mode} mode={mode} />} />
          ))}
          {adminRoutes.map(([path, Page]) => (
            <Route key={path} path={path} element={<RoleProtectedRoute allowedRoles={["admin"]} requireVerified>{createElement(Page)}</RoleProtectedRoute>} />
          ))}
          <Route path="/dashboard" element={<RoleProtectedRoute allowedRoles={["student"]}><UserDashboard /></RoleProtectedRoute>} />
          <Route path="/add-product" element={<RoleProtectedRoute allowedRoles={["student"]} requireVerified><AddProduct /></RoleProtectedRoute>} />
          <Route path="/seller-orders" element={<RoleProtectedRoute allowedRoles={["student"]}><SellerOrders /></RoleProtectedRoute>} />
          <Route path="/product/:id" element={<ProductDetails />} />
          <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
          <Route path="/edit-product/:id" element={<RoleProtectedRoute allowedRoles={["student", "admin"]} requireVerified><EditProduct /></RoleProtectedRoute>} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </div>
    </Router>
  );
}

export default App;
