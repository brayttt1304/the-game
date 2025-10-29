import { useEffect, useState } from "react";
import { useGame } from "./lib/stores/useGame";
import { Menu } from "./components/Menu";
import { Lobby } from "./components/Lobby";
import { GameBoard } from "./components/GameBoard";
import { Auth } from "./components/Auth";
import { ErrorToast } from "./components/ErrorToast";
import "@fontsource/inter";

function App() {
  const { phase, user, fetchCurrentUser } = useGame();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchCurrentUser().finally(() => setLoading(false));
  }, [fetchCurrentUser]);

  if (loading) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-gradient-to-br from-blue-500 via-purple-500 to-pink-500">
        <div className="text-white text-xl">Loading...</div>
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <Auth />
        <ErrorToast />
      </>
    );
  }

  return (
    <>
      {phase === 'menu' && <Menu />}
      {phase === 'lobby' && <Lobby />}
      {phase === 'playing' && <GameBoard />}
      <ErrorToast />
    </>
  );
}

export default App;
