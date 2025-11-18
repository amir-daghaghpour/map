import React, { useState, useRef, useEffect } from 'react';
import { ChatMessage } from '../types';

interface ChatUIProps {
  onSendMessage: (message: string) => Promise<string | null>;
  isProcessing: boolean;
}

const SendIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg>
);

const Spinner = () => (
    <div className="w-5 h-5 border-2 border-dashed border-white rounded-full animate-spin"></div>
);

export const ChatUI: React.FC<ChatUIProps> = ({ onSendMessage, isProcessing }) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    { role: 'model', content: 'سلام! من راهنمای هوشمند رویداد هستم. چطور میتونم کمکت کنم؟ مثلا بپرس: نزدیکترین محل غذا کجاست؟' }
  ]);
  const [input, setInput] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isProcessing]);

  const handleSend = async () => {
    if (!input.trim() || isProcessing) return;
    const userMessage: ChatMessage = { role: 'user', content: input };
    setMessages(prev => [...prev, userMessage]);
    const currentInput = input;
    setInput('');

    const modelResponseText = await onSendMessage(currentInput);
    
    if(modelResponseText) {
        const modelMessage: ChatMessage = { role: 'model', content: modelResponseText };
        setMessages(prev => [...prev, modelMessage]);
    }
  };
  
  return (
    <div className="h-screen w-screen bg-gray-800 flex flex-col">
        <div className="flex justify-center items-center p-4 border-b border-gray-700 bg-gray-900 shadow-md">
            <h2 className="text-xl font-bold text-white">راهنمای هوشمند رویداد</h2>
        </div>
        
        <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
            {messages.map((msg, index) => (
                <div key={index} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-xs md:max-w-md lg:max-w-lg px-4 py-2 rounded-2xl shadow ${msg.role === 'user' ? 'bg-yellow-500 text-gray-900 rounded-br-none' : 'bg-gray-700 text-white rounded-bl-none'}`}>
                       <p style={{ direction: 'rtl' }}>{msg.content}</p>
                    </div>
                </div>
            ))}
             {isProcessing && (
                <div className="flex justify-start">
                    <div className="max-w-xs md:max-w-md lg:max-w-lg px-4 py-2 rounded-2xl bg-gray-700 text-white rounded-bl-none flex items-center space-x-2">
                       <div className="w-2 h-2 bg-yellow-400 rounded-full animate-pulse delay-0"></div>
                       <div className="w-2 h-2 bg-yellow-400 rounded-full animate-pulse delay-200"></div>
                       <div className="w-2 h-2 bg-yellow-400 rounded-full animate-pulse delay-400"></div>
                    </div>
                </div>
            )}
            <div ref={messagesEndRef} />
        </div>

        <div className="p-4 border-t border-gray-700 flex items-center space-x-2 bg-gray-900">
            <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && handleSend()}
                placeholder="پیام خود را بنویسید..."
                className="flex-1 bg-gray-700 text-white rounded-full py-3 px-5 focus:outline-none focus:ring-2 focus:ring-yellow-500"
                style={{ direction: 'rtl' }}
            />
            <button onClick={handleSend} disabled={isProcessing || !input.trim()} className="bg-yellow-500 text-gray-900 rounded-full p-3 disabled:bg-gray-600 disabled:cursor-not-allowed transition-colors">
                {isProcessing ? <Spinner /> : <SendIcon />}
            </button>
        </div>
    </div>
  );
};