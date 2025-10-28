import { useState, useEffect, useRef } from 'react';
import { useGame } from '@/lib/stores/useGame';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { Send } from 'lucide-react';

interface ChatMessage {
  id: number;
  playerName: string;
  message: string;
  timestamp: Date;
}

export function Chat() {
  const { ws, roomCode } = useGame();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputMessage, setInputMessage] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ws) return;

    const handleMessage = (event: MessageEvent) => {
      const data = JSON.parse(event.data);
      
      if (data.type === 'chatMessage') {
        setMessages(prev => [...prev, {
          id: data.message.id,
          playerName: data.message.playerName,
          message: data.message.message,
          timestamp: new Date(data.message.timestamp)
        }]);
      } else if (data.type === 'roomJoined' || data.type === 'spectatorJoined') {
        if (data.chatHistory) {
          setMessages(data.chatHistory.map((msg: any) => ({
            ...msg,
            timestamp: new Date(msg.timestamp)
          })));
        }
      }
    };

    ws.addEventListener('message', handleMessage);
    return () => ws.removeEventListener('message', handleMessage);
  }, [ws]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSendMessage = () => {
    if (!ws || !inputMessage.trim()) return;

    ws.send(JSON.stringify({
      type: 'sendChat',
      message: inputMessage.trim()
    }));

    setInputMessage('');
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  return (
    <Card className="p-4 bg-white/95 backdrop-blur flex flex-col h-full">
      <h3 className="font-semibold mb-3">Chat</h3>
      
      <div className="flex-1 overflow-y-auto space-y-2 mb-3 min-h-0">
        {messages.map((msg) => (
          <div key={`${msg.id}-${msg.timestamp.getTime()}`} className="text-sm">
            <span className="font-medium text-blue-600">{msg.playerName}:</span>{' '}
            <span className="text-gray-700">{msg.message}</span>
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      <div className="flex gap-2">
        <Input
          type="text"
          placeholder="Type a message..."
          value={inputMessage}
          onChange={(e) => setInputMessage(e.target.value)}
          onKeyPress={handleKeyPress}
          maxLength={200}
        />
        <Button
          size="icon"
          onClick={handleSendMessage}
          disabled={!inputMessage.trim()}
        >
          <Send className="h-4 w-4" />
        </Button>
      </div>
    </Card>
  );
}
