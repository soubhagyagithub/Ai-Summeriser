import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { supabase } from './supabaseClient'; // Import the Supabase client

const API_URL = 'http://localhost:5000'; // Replace with your backend URL

function App() {
  const [session, setSession] = useState(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [inputText, setInputText] = useState('');
  const [summary, setSummary] = useState('');
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState([]);
  const [isNewUser, setIsNewUser] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
    });

    const { data: authListener } = supabase.auth.onAuthStateChange(
      (event, session) => {
        setSession(session);
      }
    );

    return () => {
      authListener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (session) {
      fetchHistory(session.access_token);
    }
  }, [session]);

  const fetchHistory = async (token) => {
    try {
      const response = await axios.get(`${API_URL}/api/history`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      setHistory(response.data);
    } catch (error) {
      console.error('Failed to fetch history:', error);
    }
  };

  const handleAuth = async (isSignUp) => {
    try {
      if (isSignUp) {
        const { error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;
        alert('Check your email to verify your account!');
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
    } catch (error) {
      alert(error.message);
    }
  };

  const handleSignOut = async () => {
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      setHistory([]);
    } catch (error) {
      alert(error.message);
    }
  };

  const handleSummarize = async () => {
    if (!inputText || !session) return;
    setLoading(true);
    setSummary('');

    try {
      const response = await axios.post(`${API_URL}/api/summarize`, { text: inputText }, {
        headers: {
          Authorization: `Bearer ${session.access_token}`
        }
      });
      setSummary(response.data.summary);
      fetchHistory(session.access_token);
    } catch (error) {
      console.error('Error during summarization:', error);
    } finally {
      setLoading(false);
    }
  };

  if (!session) {
    return (
      <div className="min-h-screen bg-gray-100 p-8 flex flex-col items-center justify-center">
        <div className="w-full max-w-sm bg-white rounded-lg shadow-xl p-6 text-center">
          <h1 className="text-3xl font-bold text-gray-800 mb-4">{isNewUser ? 'Sign Up' : 'Sign In'}</h1>
          <input
            type="email"
            placeholder="Email"
            className="w-full mb-3 p-3 border border-gray-300 rounded-lg"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <input
            type="password"
            placeholder="Password"
            className="w-full mb-4 p-3 border border-gray-300 rounded-lg"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <button
            onClick={() => handleAuth(isNewUser)}
            className="w-full py-3 px-6 text-lg font-semibold text-white bg-blue-600 rounded-lg shadow-md hover:bg-blue-700 transition-colors duration-200"
          >
            {isNewUser ? 'Create Account' : 'Sign In'}
          </button>
          <button
            onClick={() => setIsNewUser(!isNewUser)}
            className="mt-4 text-sm text-blue-600 hover:underline"
          >
            {isNewUser ? 'Already have an account? Sign In' : 'Need an account? Sign Up'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100 p-8 flex flex-col items-center">
      <header className="text-center mb-8 w-full max-w-3xl">
        <h1 className="text-4xl font-bold text-gray-800">AI Study Summarizer ✍️</h1>
        <p className="text-gray-600 mt-2">Paste your notes to get an instant, concise summary.</p>
        <button
          onClick={handleSignOut}
          className="mt-4 py-2 px-4 text-white bg-red-600 rounded-lg shadow-md hover:bg-red-700 transition-colors duration-200"
        >
          Sign Out
        </button>
      </header>

      <div className="w-full max-w-3xl bg-white rounded-lg shadow-xl p-6">
        <textarea
          className="w-full h-48 p-4 text-gray-700 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 transition-colors duration-200 resize-none"
          placeholder="Paste your notes or text here..."
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
        />
        <button
          onClick={handleSummarize}
          disabled={loading}
          className="w-full mt-4 py-3 px-6 text-lg font-semibold text-white bg-blue-600 rounded-lg shadow-md hover:bg-blue-700 transition-colors duration-200 disabled:bg-blue-300 disabled:cursor-not-allowed"
        >
          {loading ? 'Summarizing...' : 'Summarize Notes'}
        </button>
      </div>

      <div className="w-full max-w-3xl mt-8">
        <h2 className="text-2xl font-bold text-gray-800 mb-4">Summary:</h2>
        {loading && <p className="text-gray-500">Generating your summary...</p>}
        {summary && (
          <div className="p-6 bg-green-100 border border-green-300 rounded-lg text-green-800">
            <p className="whitespace-pre-wrap">{summary}</p>
          </div>
        )}
      </div>

      <div className="w-full max-w-3xl mt-12">
        <h2 className="text-2xl font-bold text-gray-800 mb-4">Your Past Summaries 📚</h2>
        {history.length > 0 ? (
          history.map((item) => (
            <div key={item.id} className="p-6 mb-4 bg-gray-50 border border-gray-200 rounded-lg shadow-sm">
              <h3 className="text-lg font-semibold text-gray-700">
                Summary from {new Date(item.created_at).toLocaleString()}
              </h3>
              <p className="text-gray-600 mt-2 whitespace-pre-wrap">{item.summary}</p>
            </div>
          ))
        ) : (
          <p className="text-gray-500">No past summaries found.</p>
        )}
      </div>
    </div>
  );
}

export default App;