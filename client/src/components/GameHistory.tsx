import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ChevronLeft, ChevronRight, SkipBack, SkipForward } from 'lucide-react';

interface GameMove {
  id: number;
  roomCode: string;
  playerId: string;
  playerName: string;
  row: number;
  col: number;
  moveNumber: number;
  timestamp: Date;
}

interface GameHistoryProps {
  roomCode: string;
  ws: WebSocket | null;
}

const GRID_SIZE = 15;

export function GameHistory({ roomCode, ws }: GameHistoryProps) {
  const [moves, setMoves] = useState<GameMove[]>([]);
  const [currentMoveIndex, setCurrentMoveIndex] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!ws) return;

    const handleMessage = (event: MessageEvent) => {
      const data = JSON.parse(event.data);
      
      if (data.type === 'gameHistory') {
        setMoves(data.moves.map((m: any) => ({
          ...m,
          timestamp: new Date(m.timestamp)
        })));
        setCurrentMoveIndex(data.moves.length);
        setLoading(false);
      }
    };

    ws.addEventListener('message', handleMessage);

    ws.send(JSON.stringify({
      type: 'requestHistory',
      roomCode
    }));

    return () => ws.removeEventListener('message', handleMessage);
  }, [ws, roomCode]);

  const displayedMoves = moves.slice(0, currentMoveIndex);

  const handleFirst = () => setCurrentMoveIndex(0);
  const handlePrevious = () => setCurrentMoveIndex(Math.max(0, currentMoveIndex - 1));
  const handleNext = () => setCurrentMoveIndex(Math.min(moves.length, currentMoveIndex + 1));
  const handleLast = () => setCurrentMoveIndex(moves.length);

  if (loading) {
    return (
      <div className="min-h-screen w-full bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 p-4 flex items-center justify-center">
        <Card className="p-8 bg-white/95 backdrop-blur">
          <p className="text-lg">Loading game history...</p>
        </Card>
      </div>
    );
  }

  if (moves.length === 0) {
    return (
      <div className="min-h-screen w-full bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 p-4 flex items-center justify-center">
        <Card className="p-8 bg-white/95 backdrop-blur">
          <p className="text-lg">No moves recorded for this game yet.</p>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 p-4 flex flex-col items-center justify-center gap-4">
      <Card className="p-4 bg-white/95 backdrop-blur">
        <div 
          className="grid gap-1 p-2"
          style={{ 
            gridTemplateColumns: `repeat(${GRID_SIZE}, minmax(0, 1fr))`,
            aspectRatio: '1/1',
            maxWidth: '600px'
          }}
        >
          {Array.from({ length: GRID_SIZE }).map((_, row) =>
            Array.from({ length: GRID_SIZE }).map((_, col) => {
              const move = displayedMoves.find(m => m.row === row && m.col === col);
              
              return (
                <div
                  key={`${row}-${col}`}
                  className="aspect-square rounded border-2 border-gray-200 flex items-center justify-center text-xs sm:text-sm font-bold bg-white"
                >
                  {move && move.playerName.charAt(0)}
                </div>
              );
            })
          )}
        </div>
      </Card>

      <Card className="p-4 bg-white/95 backdrop-blur">
        <div className="flex items-center gap-2">
          <Button
            size="icon"
            variant="outline"
            onClick={handleFirst}
            disabled={currentMoveIndex === 0}
          >
            <SkipBack className="h-4 w-4" />
          </Button>
          <Button
            size="icon"
            variant="outline"
            onClick={handlePrevious}
            disabled={currentMoveIndex === 0}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="px-4 font-medium">
            Move {currentMoveIndex} of {moves.length}
          </span>
          <Button
            size="icon"
            variant="outline"
            onClick={handleNext}
            disabled={currentMoveIndex === moves.length}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button
            size="icon"
            variant="outline"
            onClick={handleLast}
            disabled={currentMoveIndex === moves.length}
          >
            <SkipForward className="h-4 w-4" />
          </Button>
        </div>
      </Card>

      {currentMoveIndex > 0 && (
        <Card className="p-4 bg-white/95 backdrop-blur max-w-md">
          <div className="text-sm">
            <p className="font-semibold">{displayedMoves[currentMoveIndex - 1].playerName}</p>
            <p className="text-muted-foreground">
              Move {currentMoveIndex} at {displayedMoves[currentMoveIndex - 1].timestamp.toLocaleTimeString()}
            </p>
          </div>
        </Card>
      )}
    </div>
  );
}
