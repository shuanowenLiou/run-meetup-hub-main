import { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';

// Returns true when the app is embedded (app=1 via query or localStorage flag set)
export default function useIsEmbedded() {
  const location = useLocation();
  const getInitial = () => {
    try {
      const params = new URLSearchParams(window.location.search);
      const appParam = params.get('app') === '1';
      const storage = localStorage.getItem('isEmbeddedApp') === '1';
      return appParam || storage;
    } catch (e) {
      return false;
    }
  };

  const [isEmbedded, setIsEmbedded] = useState<boolean>(getInitial);

  useEffect(() => {
    try {
      const params = new URLSearchParams(location.search);
      const appParam = params.get('app') === '1';
      const storage = localStorage.getItem('isEmbeddedApp') === '1';
      setIsEmbedded(appParam || storage);
    } catch (e) {
      // ignore
    }
  }, [location]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'isEmbeddedApp') {
        setIsEmbedded(e.newValue === '1');
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  return isEmbedded;
}
