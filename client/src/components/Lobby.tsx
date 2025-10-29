import { useEffect } from 'react';
import { useGame } from '@/lib/stores/useGame';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Copy, Users, LogOut } from 'lucide-react';

export function Lobby() {
  const { roomCode, room, ws, playerId, setPhase, setRoom, setError, reset } = useGame();

  useEffect(() => {
    if (!ws) return;

    ws.onmessage = (event) => {
      const message = JSON.parse(event.data);
      
      if (message.type === 'gameState') {
        setRoom(message.room);
        
        if (message.room.started) {
          setPhase('playing');
        }
      } else if (message.type === 'error') {
        setError(message.message);
      }
    };
  }, [ws, setPhase, setRoom, setError]);

  const handleStartGame = () => {
    if (!ws) return;
    
    ws.send(JSON.stringify({
      type: 'startGame'
    }));
  };

  const copyRoomCode = () => {
    if (roomCode) {
      navigator.clipboard.writeText(roomCode);
    }
  };

  const handleLeaveLobby = () => {
    if (ws) {
      ws.close();
    }
    reset();
  };

  const isHost = room?.players[0]?.id === playerId;
  const canStart = room && room.players.length >= 2 && isHost;

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-gradient-to-br from-blue-500 via-purple-500 to-pink-500 p-4">
      <Card className="w-full max-w-2xl">
        <CardHeader className="text-center">
          <CardTitle className="text-3xl font-bold">Game Lobby</CardTitle>
          <CardDescription>
            Waiting for players to join...
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center justify-center gap-2 p-4 bg-muted rounded-lg">
            <span className="text-sm font-medium">Room Code:</span>
            <code className="text-2xl font-bold tracking-wider">{roomCode}</code>
            <Button
              size="icon"
              variant="ghost"
              onClick={copyRoomCode}
              title="Copy room code"
            >
              <Copy className="h-4 w-4" />
            </Button>
          </div>

          <div>
            <div className="flex items-center gap-2 mb-3">
              <Users className="h-5 w-5" />
              <h3 className="font-semibold">Players ({room?.players.length || 0}/6)</h3>
            </div>
            <div className="space-y-2">
              {room?.players.map((player, index) => (
                <div
                  key={player.id}
                  className="flex items-center gap-3 p-3 rounded-lg bg-muted"
                >
                  <div
                    className="w-12 h-12 rounded-lg flex items-center justify-center text-2xl font-bold text-white"
                    style={{ backgroundColor: player.color }}
                  >
                    {player.symbol}
                  </div>
                  <div className="flex-1">
                    <div className="font-medium">{player.name}</div>
                    <div className="text-sm text-muted-foreground">
                      {index === 0 && '👑 Host'}
                      {player.id === playerId && ' (You)'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {isHost && (
            <div className="pt-4">
              <Button
                className="w-full"
                size="lg"
                onClick={handleStartGame}
                disabled={!canStart}
              >
                {canStart ? 'Start Game' : 'Waiting for more players...'}
              </Button>
              <p className="text-xs text-center text-muted-foreground mt-2">
                Need at least 2 players to start
              </p>
            </div>
          )}

          {!isHost && (
            <div className="text-center text-muted-foreground">
              Waiting for host to start the game...
            </div>
          )}

          <div className="pt-4 border-t">
            <Button
              className="w-full"
              variant="outline"
              onClick={handleLeaveLobby}
            >
              <LogOut className="h-4 w-4 mr-2" />
              Leave Lobby
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
