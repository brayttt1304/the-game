import { useEffect } from 'react';
import { useGame } from '@/lib/stores/useGame';
import { AlertCircle } from 'lucide-react';

export function ErrorToast() {
  const { error, setError } = useGame();

  useEffect(() => {
    if (error) {
      const timer = setTimeout(() => {
        setError(null);
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [error, setError]);

  if (!error) return null;

  return (
    <div className="fixed top-4 right-4 z-50 animate-in slide-in-from-top-2">
      <div className="bg-red-500 text-white px-4 py-3 rounded-lg shadow-lg flex items-center gap-2 max-w-md">
        <AlertCircle className="h-5 w-5 flex-shrink-0" />
        <p className="text-sm font-medium">{error}</p>
      </div>
    </div>
  );
}
