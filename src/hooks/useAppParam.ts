import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

// Hook: detect query param app=1 on any route change
export default function useAppParam() {
  const location = useLocation();

  useEffect(() => {
    try {
      const params = new URLSearchParams(location.search);
      const isApp = params.get('app') === '1';
      // store as string because localStorage stores strings
      localStorage.setItem('isEmbeddedApp', isApp ? '1' : '0');
      // no native notification anymore; only store flag in localStorage
    } catch (e) {
      // ignore parsing errors
      console.warn('useAppParam parse error', e);
    }
  }, [location]);
}
