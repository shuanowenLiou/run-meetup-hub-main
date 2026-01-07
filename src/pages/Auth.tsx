import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

const LOGIN_URL = "https://www.marathonsworld.com/artapp/login.php?lang=1&redirect=1";
const SIGNUP_URL = "https://www.marathonsworld.com/artapp/login.php?lang=1&redirect=1";

const Auth = () => {
  const navigate = useNavigate();
  const apiUrl = `${import.meta.env.VITE_API_URL}/auth_session.php`;
  // 登入後自動取得 user，若已登入則導回首頁
  useEffect(() => {
   fetch(apiUrl, { credentials: 'include' })
      .then(res => res.json())
      .then(data => {
        if (data.user) {
          navigate("/");
        }
      });
  }, [navigate]);
  
  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--gradient-hero)] px-4">
      <Card className="w-full max-w-md p-8">
        <div className="text-center mb-6">
          <h1 className="text-3xl font-bold text-foreground mb-2">跑團平台</h1>
          <p className="text-muted-foreground">請使用MW帳號登入</p>
        </div>
        <div className="flex flex-col gap-4">
          <Button 
		  	    className="w-full" 
			      onClick={() => {
				      window.location.href = LOGIN_URL;
			      }}
		      >
            登入
          </Button>
          <Button 
            className="w-full" 
            variant="outline" 
            onClick={() => {
              window.location.href = SIGNUP_URL;
            }}
          >
            註冊
          </Button>
        </div>
      </Card>
    </div>
  );
};

export default Auth;
