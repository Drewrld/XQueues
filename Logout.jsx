import React, { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { logoutUser } from "../services/api";

function Logout() {
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    const finishLogout = async () => {
      try {
        await logoutUser();
      } catch (logoutError) {
        console.error("Could not revoke the server session during logout.", logoutError);
      } finally {
        localStorage.removeItem("user");
        localStorage.removeItem("currentUser");
        sessionStorage.removeItem("accessToken");
        if (active) navigate("/login", { replace: true });
      }
    };

    finishLogout();
    return () => {
      active = false;
    };
  }, [navigate]);

  return (
    <div className="logout-screen">
      <h2>Logging out...</h2>
    </div>
  );
}

export default Logout;