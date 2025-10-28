import { useEffect, useState } from 'react';
import { useGame } from '@/lib/stores/useGame';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Trophy, RotateCcw, Clock } from 'lucide-react';
import { Chat } from './Chat';

const GRID_SIZE = 15;

export function GameBoard() {
  const { room, ws, playerId, setRoom, setError, reset } = useGame();
  const [hoveredCell, setHoveredCell] = useState<{ row: number; col: number } | null>(null);

  useEffect(() => {
    if (!ws) return;

    ws.onmessage = (event) => {
      const message = JSON.parse(event.data);
      
      if (message.type === 'gameState') {
        setRoom(message.room);
      } else if (message.type === 'error') {
        setError(message.message);
      }
    };
  }, [ws, setRoom, setError]);

  const handleCellClick = (row: number, col: number) => {
    if (!ws || !room || room.winner) return;

    const currentPlayer = room.players[room.currentPlayerIndex];
    if (currentPlayer.id !== playerId) {
      setError('Not your turn!');
      setTimeout(() => setError(null), 2000);
      return;
    }

    const cellOccupied = room.grid.some(c => c.row === row && c.col === col);
    if (cellOccupied) {
      setError('Cell already occupied!');
      setTimeout(() => setError(null), 2000);
      return;
    }

    ws.send(JSON.stringify({
      type: 'placeSymbol',
      row,
      col,
      playerId
    }));
  };

  const handleReset = () => {
    if (!ws) return;
    
    ws.send(JSON.stringify({
      type: 'resetGame'
    }));
  };

  const handleBackToMenu = () => {
    if (ws) {
      ws.close();
    }
    reset();
  };

  const getCellContent = (row: number, col: number) => {
    const cell = room?.grid.find(c => c.row === row && c.col === col);
    if (!cell) return null;

    const player = room?.players.find(p => p.id === cell.playerId);
    return player;
  };

  const currentPlayer = room?.players[room.currentPlayerIndex];
  const isMyTurn = currentPlayer?.id === playerId;

  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 p-4 flex flex-col items-center justify-center gap-4">
      <div className="w-full max-w-6xl flex gap-4 flex-wrap lg:flex-nowrap">
        <div className="flex-1 flex items-center justify-center">
          <Card className="p-4 bg-white/95 backdrop-blur">
            <div 
              className="grid gap-1 p-2"
              style={{ 
                gridTemplateColumns: `repeat(${GRID_SIZE}, minmax(0, 1fr))`,
                aspectRatio: '1/1'
              }}
            >
              {Array.from({ length: GRID_SIZE }).map((_, row) =>
                Array.from({ length: GRID_SIZE }).map((_, col) => {
                  const player = getCellContent(row, col);
                  const isHovered = hoveredCell?.row === row && hoveredCell?.col === col;
                  
                  return (
                    <button
                      key={`${row}-${col}`}
                      className={`
                        aspect-square rounded border-2 transition-all
                        ${player ? 'border-gray-300' : 'border-gray-200 hover:border-gray-400'}
                        ${isHovered && !player && isMyTurn ? 'bg-gray-100 scale-105' : 'bg-white'}
                        ${!player && isMyTurn ? 'cursor-pointer' : 'cursor-default'}
                        flex items-center justify-center text-xs sm:text-sm md:text-base lg:text-lg font-bold
                      `}
                      style={{
                        backgroundColor: player ? `${player.color}20` : undefined,
                        color: player ? player.color : undefined
                      }}
                      onClick={() => handleCellClick(row, col)}
                      onMouseEnter={() => setHoveredCell({ row, col })}
                      onMouseLeave={() => setHoveredCell(null)}
                      disabled={!!player || !isMyTurn || !!room?.winner}
                    >
                      {player && player.symbol}
                    </button>
                  );
                })
              )}
            </div>
          </Card>
        </div>

        <div className="w-full lg:w-80 space-y-4 flex flex-col max-h-[calc(100vh-2rem)]">
          <Card className="p-4 bg-white/95 backdrop-blur flex-shrink-0">
            <h2 className="text-xl font-bold mb-3 flex items-center gap-2">
              <Trophy className="h-5 w-5" />
              Players
            </h2>
            <div className="space-y-2">
              {room?.players.map((player, index) => {
                const isCurrent = room.currentPlayerIndex === index;
                const isWinner = room.winner?.id === player.id;
                
                return (
                  <div
                    key={player.id}
                    className={`
                      p-3 rounded-lg transition-all
                      ${isCurrent && !room.winner ? 'ring-2 ring-offset-2 scale-105' : ''}
                      ${isWinner ? 'ring-4 ring-yellow-400' : ''}
                    `}
                    style={{
                      backgroundColor: `${player.color}20`,
                      borderColor: player.color,
                      ...(isCurrent && !isWinner ? { boxShadow: `0 0 0 2px ${player.color}` } : {})
                    }}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className="w-10 h-10 rounded-lg flex items-center justify-center text-xl font-bold text-white flex-shrink-0"
                        style={{ backgroundColor: player.color }}
                      >
                        {player.symbol}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="font-medium truncate">
                          {player.name}
                          {player.id === playerId && ' (You)'}
                        </div>
                        <div className="text-sm text-muted-foreground">
                          {isWinner && '🏆 Winner!'}
                          {!isWinner && `Squares: ${player.score}`}
                        </div>
                      </div>
                      {isCurrent && !room.winner && (
                        <div className="text-xs font-semibold px-2 py-1 bg-green-500 text-white rounded">
                          TURN
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          {room?.winner && (
            <Card className="p-4 bg-gradient-to-r from-yellow-400 to-orange-400 text-white">
              <div className="text-center">
                <Trophy className="h-12 w-12 mx-auto mb-2" />
                <h3 className="text-2xl font-bold mb-1">
                  {room.winner.name} Wins!
                </h3>
                <p className="text-sm opacity-90 mb-4">
                  Completed {room.winner.score} square{room.winner.score !== 1 ? 's' : ''}!
                </p>
                <Button
                  className="w-full"
                  variant="secondary"
                  onClick={handleReset}
                >
                  <RotateCcw className="h-4 w-4 mr-2" />
                  Play Again
                </Button>
              </div>
            </Card>
          )}

          <div className="flex-1 min-h-0">
            <Chat />
          </div>

          <Button
            className="w-full flex-shrink-0"
            variant="outline"
            onClick={handleBackToMenu}
          >
            Back to Menu
          </Button>
        </div>
      </div>

      {!room?.winner && (
        <Card className="p-4 bg-white/95 backdrop-blur max-w-2xl w-full">
          <div className="text-center">
            {isMyTurn ? (
              <p className="text-lg font-semibold text-green-600">
                Your turn! Click any empty cell to place your symbol.
              </p>
            ) : (
              <p className="text-lg font-semibold text-muted-foreground">
                Waiting for {currentPlayer?.name}'s move...
              </p>
            )}
          </div>
        </Card>
      )}
    </div>
  );
}
