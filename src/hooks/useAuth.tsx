import React, { createContext, useContext, useState, useEffect } from "react";

type AuthContextType = {
  user: any | null;
  loading: boolean;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  signOut: async () => {},
  refresh: async () => {},
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchSession = async () => {
    setLoading(true);
    const apiUrl = `${import.meta.env.VITE_API_URL}/auth_session.php`;
    try {
      const response = await fetch(apiUrl, {
        method: "GET",
        credentials: "include",
      });

      if (!response.ok) {
        console.error("取得登入資訊失敗，HTTP：", response.status);
        setUser(null);
        return;
      }

      const data = await response.json().catch(() => ({}));
      if (data.status === "success") {
        setUser(data.user ?? null);
      } else {
        setUser(null);
      }
    } catch (err) {
      console.error("取得登入資訊錯誤:", err);
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSession();
  }, []);

  const signOut = async () => {
    try {
      const apiUrl = `${import.meta.env.VITE_API_URL}/logout.php`;
      const response = await fetch(apiUrl, {
        method: "POST",
        credentials: "include",
      });

      if (!response.ok) {
        console.error(`登出失敗，HTTP：${response.status}`);
        return;
      }

      const data = await response.json().catch(() => ({}));
      if (data.status === "success") {
        setUser(null);
      } else {
        console.error("登出失敗：", data.message || "未知錯誤");
      }
    } catch (error) {
      console.error("登出請求發生錯誤：", error);
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, signOut, refresh: fetchSession }}>
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  return useContext(AuthContext);
}

