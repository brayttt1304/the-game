import { useGame } from "./lib/stores/useGame";
import { Menu } from "./components/Menu";
import { Lobby } from "./components/Lobby";
import { GameBoard } from "./components/GameBoard";
import { ErrorToast } from "./components/ErrorToast";
import "@fontsource/inter";

function App() {
  const { phase } = useGame();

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
