import { useEffect, useRef, useState } from 'react';
import { Bot, Mic, MicOff, RotateCcw, Send, Sparkles, User, Volume2, VolumeX } from 'lucide-react';
import { sendChatMessage } from '../api/chat.js';
import ItemCard from './ItemCard.jsx';
import Loading from './Loading.jsx';

const INITIAL_MESSAGES = [
  {
    role: 'assistant',
    text: 'Halo! Ceritakan barang yang kamu cari, misalnya jenis barang, warna, atau lokasi terakhir kamu melihatnya.',
  },
];

const SpeechRecognitionApi =
  typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null;
const speechSynthesisApi = typeof window !== 'undefined' ? window.speechSynthesis : null;

// Helper sederhana untuk render teks markdown ringan (bold, newline, bullet)
function FormattedChatText({ text }) {
  if (!text) return null;
  const lines = text.split('\n');

  return (
    <div className="space-y-1">
      {lines.map((line, lIdx) => {
        // Parse **bold** parts
        const parts = line.split(/(\*\*[^*]+\*\*)/g);
        return (
          <p key={lIdx} className="leading-relaxed">
            {parts.map((part, pIdx) => {
              if (part.startsWith('**') && part.endsWith('**')) {
                return (
                  <strong key={pIdx} className="font-semibold">
                    {part.slice(2, -2)}
                  </strong>
                );
              }
              return part;
            })}
          </p>
        );
      })}
    </div>
  );
}

export default function AiSearchAssistant() {
  const [messages, setMessages] = useState(INITIAL_MESSAGES);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceOut, setVoiceOut] = useState(true);
  const [results, setResults] = useState(null);
  const [notice, setNotice] = useState('');
  const recognitionRef = useRef(null);
  const bottomRef = useRef(null);
  const lastSpokenIndexRef = useRef(0);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages, results, sending]);

  useEffect(() => {
    const lastIndex = messages.length - 1;
    const last = messages[lastIndex];
    if (lastIndex > lastSpokenIndexRef.current && last?.role === 'assistant') {
      if (voiceOut) speak(last.text);
    }
    lastSpokenIndexRef.current = lastIndex;
  }, [messages]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!voiceOut) speechSynthesisApi?.cancel();
  }, [voiceOut]);

  useEffect(() => () => speechSynthesisApi?.cancel(), []);

  function speak(text) {
    if (!speechSynthesisApi || !text) return;
    speechSynthesisApi.cancel();
    const cleanText = text.replaceAll('**', '').replaceAll('*', '');
    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.lang = 'id-ID';
    speechSynthesisApi.speak(utterance);
  }

  function handleReset() {
    speechSynthesisApi?.cancel();
    setMessages(INITIAL_MESSAGES);
    setInput('');
    setResults(null);
    setNotice('');
    lastSpokenIndexRef.current = 0;
  }

  async function handleSend(textOverride) {
    const text = (textOverride ?? input).trim();
    if (!text || sending) return;

    const nextMessages = [...messages, { role: 'user', text }];
    setMessages(nextMessages);
    setInput('');
    setSending(true);
    setNotice('');

    try {
      const history = nextMessages.slice(-6, -1).map((m) => ({ role: m.role, text: m.text }));
      const response = await sendChatMessage(text, history);

      setMessages((prev) => [...prev, { role: 'assistant', text: response.reply }]);

      if (Array.isArray(response.items)) {
        setResults(response.items);
      }

      if (response.mode === 'fallback') {
        setNotice('Asisten AI sedang offline, hasil di atas diambil langsung dari database kampus.');
      } else if (response.relaxed_filters && response.relaxed_filters.length > 0) {
        setNotice(`Filter ${response.relaxed_filters.join(' & ')} dilonggarkan agar tetap ada rekomendasi.`);
      } else {
        setNotice('');
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text:
            'Maaf, asisten sedang mengalami kendala jaringan. Kamu tetap bisa mencari barang secara manual melalui kolom pencarian di bawah.',
        },
      ]);
    } finally {
      setSending(false);
    }
  }

  function toggleVoiceInput() {
    if (!SpeechRecognitionApi) return;
    if (listening) {
      recognitionRef.current?.stop();
      return;
    }
    const recognition = new SpeechRecognitionApi();
    recognition.lang = 'id-ID';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onstart = () => setListening(true);
    recognition.onend = () => setListening(false);
    recognition.onerror = () => setListening(false);
    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript;
      if (transcript) handleSend(transcript);
    };
    recognitionRef.current = recognition;
    recognition.start();
  }

  return (
    <div className="ticket flex flex-col overflow-hidden">
      <div className="flex items-center gap-2 border-b border-ink-100 bg-paper-dim/50 px-4 py-2.5">
        <Sparkles size={16} className="text-amber-700" />
        <span className="text-sm font-semibold text-ink-700">Asisten Pencarian Cerdas</span>

        <div className="ml-auto flex items-center gap-1">
          <button
            type="button"
            onClick={handleReset}
            title="Percakapan baru"
            className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs text-ink-600 hover:bg-ink-100/60 transition-colors"
          >
            <RotateCcw size={12} />
            <span className="hidden sm:inline">Percakapan baru</span>
          </button>

          {speechSynthesisApi && (
            <button
              type="button"
              onClick={() => setVoiceOut((v) => !v)}
              title={voiceOut ? 'Matikan suara asisten' : 'Nyalakan suara asisten'}
              className="inline-flex h-7 w-7 items-center justify-center rounded-full text-ink-400 hover:bg-ink-50 hover:text-ink-700"
            >
              {voiceOut ? <Volume2 size={14} /> : <VolumeX size={14} />}
            </button>
          )}
        </div>
      </div>

      <div className="max-h-80 space-y-3 overflow-y-auto px-4 py-3">
        {messages.map((m, i) => (
          <div key={i} className={`flex gap-2 text-sm ${m.role === 'user' ? 'justify-end' : ''}`}>
            {m.role === 'assistant' && (
              <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber/20 text-amber-700">
                <Bot size={13} />
              </span>
            )}
            <div
              className={`max-w-[85%] rounded-ticket px-3.5 py-2.5 ${
                m.role === 'user' ? 'bg-solid text-white shadow-sm' : 'bg-paper-dim text-ink-700 border border-ink-100/50'
              }`}
            >
              <FormattedChatText text={m.text} />
            </div>
            {m.role === 'user' && (
              <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ink-100 text-ink-600">
                <User size={13} />
              </span>
            )}
          </div>
        ))}

        {sending && (
          <div className="flex items-center gap-2 text-xs text-ink-500 py-1">
            <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber/20 text-amber-700">
              <Bot size={13} />
            </span>
            <div className="flex items-center gap-1.5 rounded-ticket bg-paper-dim px-3 py-2 text-ink-600">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-600 animate-bounce" />
              <span className="h-1.5 w-1.5 rounded-full bg-amber-600 animate-bounce [animation-delay:0.2s]" />
              <span className="h-1.5 w-1.5 rounded-full bg-amber-600 animate-bounce [animation-delay:0.4s]" />
              <span className="ml-1 text-xs">Asisten sedang mencari di database & merangkum...</span>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSend();
        }}
        className="flex items-center gap-2 border-t border-ink-100 px-3 py-2.5 bg-paper"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Contoh: dompet kulit hitam ketinggalan di kantin kemarin sore..."
          className="input flex-1 text-sm"
        />
        {SpeechRecognitionApi && (
          <button
            type="button"
            onClick={toggleVoiceInput}
            title={listening ? 'Berhenti merekam' : 'Bicara ke asisten'}
            className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors ${
              listening ? 'border-rust bg-rust/10 text-rust animate-pulse' : 'border-ink-100 text-ink-600 hover:bg-ink-50'
            }`}
          >
            {listening ? <MicOff size={15} /> : <Mic size={15} />}
          </button>
        )}
        <button
          type="submit"
          disabled={sending || !input.trim()}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber text-onaccent hover:bg-amber-600 disabled:opacity-50 transition-colors shadow-sm"
        >
          <Send size={15} />
        </button>
      </form>

      {notice && (
        <div className="border-t border-ink-100 bg-amber/5 px-4 py-2 text-xs text-ink-600">
          💡 {notice}
        </div>
      )}

      {results && (
        <div className="border-t border-ink-100 bg-paper-dim/40 p-4">
          <div className="flex items-center justify-between mb-2.5">
            <p className="text-xs font-semibold text-ink-700">
              Hasil Rekomendasi Barang dari Database:
            </p>
            <span className="text-[11px] text-ink-500 bg-ink-100/60 px-2 py-0.5 rounded-full font-medium">
              {results.length} ditemukan
            </span>
          </div>

          {results.length === 0 ? (
            <p className="text-sm text-ink-500 py-2">
              Belum ada barang di database kampus yang cocok persis. Coba gunakan kata kunci lain atau periksa filter manual di bawah.
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {results.map((item) => (
                <ItemCard key={item.id} item={item} />
              ))}
            </div>
          )}
        </div>
      )}

      {!SpeechRecognitionApi && (
        <p className="border-t border-ink-100 px-4 py-1.5 text-[11px] text-ink-400">
          Input suara tidak didukung browser ini. Gunakan keyboard untuk mengetik.
        </p>
      )}
    </div>
  );
}