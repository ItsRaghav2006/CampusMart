import {useLocation} from "react-router-dom";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { io } from "socket.io-client";
import api from "../api/axios";
import { Icon } from "./Marketplace";

export default function NoticeBell() {
  const {pathname,hash}=useLocation();
  const [count, setCount] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    let version = 0;
    async function refresh() {
      const current = ++version;
      try {
        const {data} = await api.get("/orders/notifications/count", {signal:controller.signal});
        if (version === current) setCount(data.unread);
      } catch { /* Last known count is retained during a disconnect. */ }
    }
    const socket = io(new URL(api.defaults.baseURL, location.origin).origin, {auth:{token:localStorage.getItem("token")}});
    const update = () => { void refresh(); window.dispatchEvent(new Event("campusmart:notice")); };
    socket.on("notice", update);
    socket.on("connect", update);
    window.addEventListener("campusmart:notice-read", refresh);
    const timer = setInterval(refresh, 60000);
    void refresh();
    return () => { controller.abort(); clearInterval(timer); socket.disconnect(); window.removeEventListener("campusmart:notice-read",refresh); };
  }, []);
  return <Link className="icon-button notice-shortcut" aria-current={pathname==="/commerce" && hash==="#notifications"?"page":undefined} aria-label={count ? "Notifications, " + count + " unread" : "Notifications"} to="/commerce#notifications">
    <Icon name="bell" />{count > 0 && <small aria-live="polite">{count > 99 ? "99+" : count}</small>}
  </Link>;
}
