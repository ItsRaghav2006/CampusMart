import axios from "axios";

const baseURL = (import.meta.env.VITE_API_URL || (import.meta.env.PROD ? "/api" : "http://localhost:5000/api")).replace(/\/+$/, "");
const api = axios.create({ baseURL });

export function assetUrl(relative) {
  const asset = relative.replaceAll("\\", "/");
  const match = /^uploads\/([a-f0-9-]+\.(?:webp|jpe?g|png))$/i.exec(asset);
  return match ? baseURL.replace(/\/api(?:\/v\d+)?$/, "") + "/uploads/" + match[1] : undefined;
}

api.interceptors.request.use(config => {
  const token = localStorage.getItem("token");
  if (token && !config.anonymous) config.headers.Authorization = "Bearer " + token;
  return config;
});

api.interceptors.response.use(undefined, error => {
  const token = localStorage.getItem("token");
  if (error.response?.status === 401 && error.config?.headers?.Authorization === "Bearer " + token) {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    window.dispatchEvent(new Event("campusmart:session-expired"));
  }
  return Promise.reject(error);
});

export default api;
