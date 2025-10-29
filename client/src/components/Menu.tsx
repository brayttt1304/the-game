import { useState } from 'react';
import { useGame } from '@/lib/stores/useGame';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { LogOut, Trophy } from 'lucide-react';

export function Menu() {
  const { playerId, setPhase, setRoomCode, setWs, setError, setRoom, user, stats, logout } = useGame();
  const [playerName, setPlayerName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [isConnecting, setIsConnecting] = useState(false);
  const [turnTimeLimit, setTurnTimeLimit] = useState(60);
  const [joinAsSpectator, setJoinAsSpectator] = useState(false);

  const connectWebSocket = async (onOpen: (ws: WebSocket) => void) => {
    setIsConnecting(true);
    setError(null);

    if (!playerId) {
      setError('No player ID - please refresh the page');
      setIsConnecting(false);
      return;
    }

    try {
      await fetch('/api/auth/validate-player', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
      });
    } catch (error) {
      console.error('Failed to validate player:', error);
      setError('Failed to authenticate');
      setIsConnecting(false);
      return;
    }

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${protocol}//${window.location.host}/game`);

    ws.onopen = () => {
      console.log('WebSocket connected');
      setWs(ws);
      onOpen(ws);
    };

    ws.onerror = (error) => {
      console.error('WebSocket error:', error);
      setError('Failed to connect to server');
      setIsConnecting(false);
    };

    ws.onclose = () => {
      console.log('WebSocket disconnected');
      setIsConnecting(false);
    };

    return ws;
  };

  const handleCreateRoom = () => {
    const name = playerName.trim() || user?.username || 'Player';
    
    connectWebSocket((ws) => {
      ws.onmessage = (event) => {
        const message = JSON.parse(event.data);
        
        if (message.type === 'roomCreated') {
          setRoomCode(message.roomCode);
          if (message.room) {
            setRoom(message.room);
          }
          setPhase('lobby');
          setIsConnecting(false);
        } else if (message.type === 'error') {
          setError(message.message);
          setIsConnecting(false);
        }
      };

      ws.send(JSON.stringify({
        type: 'createRoom',
        playerName: name,
        turnTimeLimit
      }));
    });
  };

  const handleJoinRoom = () => {
    if (!joinCode.trim()) {
      setError('Please enter a room code');
      return;
    }

    const name = playerName.trim() || user?.username || 'Player';
    
    connectWebSocket((ws) => {
      ws.onmessage = (event) => {
        const message = JSON.parse(event.data);
        
        if (message.type === 'roomJoined') {
          setRoomCode(message.roomCode);
          if (message.room) {
            setRoom(message.room);
          }
          setPhase('lobby');
          setIsConnecting(false);
        } else if (message.type === 'spectatorJoined') {
          setRoomCode(message.roomCode);
          if (message.room) {
            setRoom(message.room);
          }
          setPhase('playing');
          setIsConnecting(false);
        } else if (message.type === 'error') {
          setError(message.message);
          setIsConnecting(false);
        }
      };

      ws.send(JSON.stringify({
        type: 'joinRoom',
        roomCode: joinCode,
        playerName: name,
        asSpectator: joinAsSpectator
      }));
    });
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-gradient-to-br from-blue-500 via-purple-500 to-pink-500 p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <CardTitle className="text-3xl font-bold">Square Strategy</CardTitle>
          <CardDescription>
            Form squares with your symbols to win!
          </CardDescription>
          {user && (
            <div className="mt-4 flex items-center justify-between gap-2 p-3 bg-muted rounded-lg">
              <div className="flex items-center gap-2">
                <div className="text-sm font-medium">
                  Welcome, {user.username}!
                </div>
                {stats && (
                  <div className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Trophy className="h-3 w-3" />
                    {stats.wins}W - {stats.losses}L
                  </div>
                )}
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={logout}
              >
                <LogOut className="h-3 w-3 mr-1" />
                Logout
              </Button>
            </div>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="text-sm font-medium mb-2 block">Your Name</label>
            <Input
              type="text"
              placeholder="Enter your name"
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              disabled={isConnecting}
              maxLength={20}
            />
          </div>

          <div>
            <label className="text-sm font-medium mb-2 block">Turn Time Limit (seconds)</label>
            <Input
              type="number"
              min="10"
              max="300"
              value={turnTimeLimit}
              onChange={(e) => setTurnTimeLimit(Number(e.target.value))}
              disabled={isConnecting}
            />
          </div>

          <div className="pt-2">
            <Button 
              className="w-full" 
              size="lg"
              onClick={handleCreateRoom}
              disabled={isConnecting}
            >
              {isConnecting ? 'Creating...' : 'Create New Room'}
            </Button>
          </div>

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t"></div>
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-white px-2 text-muted-foreground">Or</span>
            </div>
          </div>

          <div>
            <label className="text-sm font-medium mb-2 block">Room Code</label>
            <Input
              type="text"
              placeholder="Enter room code"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              disabled={isConnecting}
              maxLength={6}
            />
          </div>

          <div className="flex items-center space-x-2">
            <input
              type="checkbox"
              id="spectator"
              checked={joinAsSpectator}
              onChange={(e) => setJoinAsSpectator(e.target.checked)}
              disabled={isConnecting}
              className="rounded"
            />
            <label htmlFor="spectator" className="text-sm">Join as spectator</label>
          </div>

          <Button 
            className="w-full" 
            size="lg"
            variant="secondary"
            onClick={handleJoinRoom}
            disabled={isConnecting || !joinCode.trim()}
          >
            {isConnecting ? 'Joining...' : 'Join Room'}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
