import { BrowserRouter as Router, Routes, Route, NavLink } from "react-router-dom";
import { createElement, lazy, Suspense } from "react";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import Navbar from "./components/Navbar";
import {Footer} from "./components/Marketplace";
import ProtectedRoute from "./components/ProtectedRoute";
import RoleProtectedRoute from "./components/RoleProtectedRoute";
const Commerce = lazy(() => import("./pages/Commerce"));
const Discovery = lazy(() => import("./pages/Discovery"));
const Intelligence = lazy(() => import("./pages/Intelligence"));
import Home from "./pages/Home";
const MyListings = lazy(() => import("./pages/MyListings"));
const Login = lazy(() => import("./pages/Login"));
const Register = lazy(() => import("./pages/Register"));
const AccountLink = lazy(() => import("./pages/AccountLink"));
const NotFound = lazy(() => import("./pages/NotFound"));
const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));
const UserDashboard = lazy(() => import("./pages/UserDashboard"));
const AddProduct = lazy(() => import("./pages/AddProduct"));
const SellerOrders = lazy(() => import("./pages/SellerOrders"));
const ProductDetails = lazy(() => import("./pages/ProductDetails"));
const Profile = lazy(() => import("./pages/Profile"));
const EditProduct = lazy(() => import("./pages/EditProduct"));
const ManageCategories = lazy(() => import("./pages/ManageCategories"));
const AdminProducts = lazy(() => import("./pages/AdminProducts"));
const AdminOrders = lazy(() => import("./pages/AdminOrders"));
const AdminUsers = lazy(() => import("./pages/AdminUsers"));

function AdminWorkspace({children}) {
  const pages=[["/admin","Overview"],["/admin/products","Listings"],["/admin/categories","Categories"],["/admin/users","Users"],["/admin/orders","Orders"],["/admin/trust","Trust review"],["/admin/operations","Disputes and pickup locations"]];
  return <div className="admin-stage"><nav className="admin-nav" aria-label="Administration">{pages.map(([to,label])=><NavLink key={to} to={to} end={to==="/admin"}>{label}</NavLink>)}</nav><div className="admin-content">{children}</div></div>;
}

function App() {
  const adminRoutes = [
    ["/admin", AdminDashboard], ["/admin/categories", ManageCategories], ["/admin/products", AdminProducts],
    ["/admin/trust", Intelligence], ["/admin/operations", Commerce], ["/admin/orders", AdminOrders], ["/admin/users", AdminUsers]
  ];
  return (
    <Router>
      <ToastContainer theme="dark" position="bottom-right" autoClose={3000} />
      <Navbar />
      <div className="app-content" id="main-content" tabIndex={-1}>
        <Suspense fallback={<p role="status">Loading page?</p>}><Routes>
          <Route path="/" element={<Home />} />
          <Route path="/discover" element={<Discovery />} />
          <Route path="/seller/analytics" element={<RoleProtectedRoute allowedRoles={["student","admin"]} requireVerified><Intelligence /></RoleProtectedRoute>} />
          <Route path="/intelligence" element={<RoleProtectedRoute allowedRoles={["student","admin"]} requireVerified><Intelligence /></RoleProtectedRoute>} />
          <Route path="/commerce" element={<RoleProtectedRoute allowedRoles={["student","admin"]} requireVerified><Commerce /></RoleProtectedRoute>} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          {["verify-email", "request-password-reset", "reset-password"].map(mode => (
            <Route key={mode} path={"/" + mode} element={<AccountLink key={mode} mode={mode} />} />
          ))}
          {adminRoutes.map(([path, Page]) => (
            <Route key={path} path={path} element={<RoleProtectedRoute allowedRoles={["admin"]} requireVerified><AdminWorkspace>{createElement(Page)}</AdminWorkspace></RoleProtectedRoute>} />
          ))}
          <Route path="/dashboard" element={<RoleProtectedRoute allowedRoles={["student"]}><UserDashboard /></RoleProtectedRoute>} />
          <Route path="/add-product" element={<RoleProtectedRoute allowedRoles={["student"]} requireVerified><AddProduct /></RoleProtectedRoute>} />
          <Route path="/my-listings" element={<RoleProtectedRoute allowedRoles={["student"]} requireVerified><MyListings /></RoleProtectedRoute>} />
          <Route path="/seller-orders" element={<RoleProtectedRoute allowedRoles={["student"]}><SellerOrders /></RoleProtectedRoute>} />
          <Route path="/product/:id" element={<ProductDetails />} />
          <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
          <Route path="/edit-product/:id" element={<RoleProtectedRoute allowedRoles={["student", "admin"]} requireVerified><EditProduct /></RoleProtectedRoute>} />
          <Route path="*" element={<NotFound />} />
        </Routes></Suspense>
      </div>
      <Footer />
    </Router>
  );
}

export default App;
