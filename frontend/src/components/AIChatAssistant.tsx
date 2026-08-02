import React, { useState, useRef, useEffect } from 'react';
import { Bot, X, Send, Sparkles } from 'lucide-react';
import axios from 'axios';
import ReactMarkdown from 'react-markdown';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  thoughts?: string;
}

export const AIChatAssistant: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      content: 'Hello! I am MaintAI Assistant. Ask me anything about your factory assets, overdue maintenance, or monthly completion reports.',
    },
  ]);
  const [isLoading, setIsLoading] = useState(false);
  const [thinkingText, setThinkingText] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isLoading, thinkingText]);

  // Handle textarea autosize
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 120)}px`;
    }
  }, [input]);

  const handleSend = async (textToSend: string) => {
    const query = textToSend.trim();
    if (!query) return;

    // Add user message
    const userMsg: ChatMessage = { role: 'user', content: query };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsLoading(true);
    setThinkingText('Connecting to database catalog...');

    const simulatedThoughts = [
      'Scanning assets directory...',
      'Comparing due dates with current timestamp...',
      'Compiling statistics...',
      'Synthesizing recommendation summary...'
    ];

    let thoughtIdx = 0;
    const interval = setInterval(() => {
      if (thoughtIdx < simulatedThoughts.length) {
        setThinkingText(simulatedThoughts[thoughtIdx]);
        thoughtIdx++;
      }
    }, 1000);

    try {
      const response = await axios.post('/api/ai/chat', {
        message: query,
        chatHistory: messages.slice(-5) // Send last 5 messages for context
      });

      clearInterval(interval);
      setMessages(prev => [
        ...prev,
        {
          role: 'assistant',
          content: response.data.content,
          thoughts: simulatedThoughts.join('\n')
        }
      ]);
    } catch (error) {
      clearInterval(interval);
      setMessages(prev => [
        ...prev,
        {
          role: 'assistant',
          content: 'Sorry, I encountered an error. Please make sure the backend is active and your API key configuration is verified.'
        }
      ]);
    } finally {
      setIsLoading(false);
      setThinkingText('');
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend(input);
    }
  };

  const suggestions = [
    'Show overdue assets.',
    'How many PM were completed this month?',
    'What assets frequently fail?'
  ];

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end">
      {/* Floating Chat Window */}
      {isOpen && (
        <div className="w-[400px] h-[550px] bg-card border border-border rounded-2xl shadow-2xl flex flex-col overflow-hidden mb-4 transition-all duration-300 transform scale-100 origin-bottom-right">
          {/* Header */}
          <div className="bg-primary text-primary-foreground p-4 flex items-center justify-between shadow-md">
            <div className="flex items-center gap-2">
              <div className="p-1 rounded bg-white/20">
                <Bot className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-semibold text-sm">MaintAI Chat Assistant</h3>
                <span className="text-[10px] text-primary-foreground/75 flex items-center gap-1 font-mono">
                  <Sparkles className="w-2.5 h-2.5 animate-spin" /> ONLINE
                </span>
              </div>
            </div>
            <button 
              onClick={() => setIsOpen(false)}
              className="text-primary-foreground/85 hover:text-primary-foreground p-1 rounded-lg hover:bg-white/10 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Messages Area */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.map((m, idx) => (
              <div key={idx} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
                {/* Thoughts block for assistant if present */}
                {m.thoughts && (
                  <div className="mb-1 text-[10px] text-muted-foreground font-mono bg-secondary px-2 py-1 rounded max-w-[85%] border border-border">
                    <span className="font-semibold">AI Thoughts:</span>
                    <pre className="whitespace-pre-wrap mt-0.5 leading-normal">{m.thoughts}</pre>
                  </div>
                )}
                <div
                  className={`p-3 rounded-2xl text-xs max-w-[85%] leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-primary text-primary-foreground rounded-tr-none'
                      : 'bg-secondary text-foreground rounded-tl-none border border-border'
                  }`}
                >
                  {m.role === 'user' ? (
                    <p className="whitespace-pre-wrap">{m.content}</p>
                  ) : (
                    <div className="prose prose-sm dark:prose-invert [&>p]:mb-2 last:[&>p]:mb-0 [&>ul]:list-disc [&>ul]:pl-4 [&>ol]:list-decimal [&>ol]:pl-4">
                      <ReactMarkdown>{m.content}</ReactMarkdown>
                    </div>
                  )}
                </div>
              </div>
            ))}

            {/* Thinking / Loading Animation */}
            {isLoading && (
              <div className="flex flex-col items-start space-y-2">
                <div className="text-[10px] text-muted-foreground font-mono bg-secondary px-2.5 py-1 rounded flex items-center gap-1.5 border border-border animate-pulse">
                  <span className="w-2 h-2 rounded-full bg-primary animate-ping"></span>
                  <span>{thinkingText}</span>
                </div>
                <div className="p-3 rounded-2xl bg-secondary text-foreground rounded-tl-none border border-border max-w-[85%]">
                  <div className="flex space-x-1 items-center py-1">
                    <div className="w-2 h-2 bg-muted-foreground/50 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                    <div className="w-2 h-2 bg-muted-foreground/50 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                    <div className="w-2 h-2 bg-muted-foreground/50 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Quick Suggestions */}
          {messages.length === 1 && !isLoading && (
            <div className="px-4 py-2 border-t border-border bg-secondary/20 flex flex-wrap gap-1.5">
              {suggestions.map((s, idx) => (
                <button
                  key={idx}
                  onClick={() => handleSend(s)}
                  className="text-[10px] bg-card hover:bg-secondary border border-border px-2 py-1 rounded-full text-muted-foreground hover:text-foreground transition-all"
                >
                  {s}
                </button>
              ))}
            </div>
          )}

          {/* Input Area */}
          <div className="p-3 border-t border-border flex gap-2 items-end">
            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask MaintAI..."
              className="flex-1 resize-none bg-secondary/50 border border-border rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary max-h-24 text-foreground placeholder:text-muted-foreground"
            />
            <button
              onClick={() => handleSend(input)}
              disabled={!input.trim() || isLoading}
              className="p-2.5 rounded-xl bg-primary text-primary-foreground hover:bg-primary/95 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Floating Action Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-14 h-14 bg-primary hover:bg-primary/90 text-primary-foreground rounded-full shadow-2xl flex items-center justify-center transition-all duration-300 hover:scale-105"
        title="Open MaintAI Chatbot"
      >
        {isOpen ? <X className="w-6 h-6 animate-spin" /> : <Bot className="w-6 h-6 animate-pulse" />}
      </button>
    </div>
  );
};
export default AIChatAssistant;
