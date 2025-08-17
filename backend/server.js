// server.js
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { createClient } = require('@supabase/supabase-js');
const { GoogleGenerativeAI } = require('@google/generative-ai');

const app = express();
const port = process.env.PORT || 5000;

// Middleware to enable CORS and parse JSON requests
app.use(cors());
app.use(express.json());

// Supabase client setup
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Gemini AI client setup
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" }); // FIX: Updated model name

// Middleware to protect routes and get user ID from auth token
const authMiddleware = async (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1]; // Expects 'Bearer TOKEN'
  if (!token) {
    return res.status(401).json({ error: 'Authentication token missing.' });
  }

  try {
    const { data: { user }, error } = await supabase.auth.getUser(token);
    if (error || !user) {
      return res.status(401).json({ error: 'Invalid or expired token.' });
    }
    req.userId = user.id; // Attach the user ID to the request object
    next();
  } catch (error) {
    console.error('Auth middleware error:', error);
    res.status(500).json({ error: 'Server error during authentication.' });
  }
};

// API endpoint for summarization
app.post('/api/summarize', authMiddleware, async (req, res) => {
  const { text } = req.body;
  const userId = req.userId; // Get user ID from the middleware
  
  if (!text) {
    return res.status(400).json({ error: 'Text is required.' });
  }

  try {
    const prompt = `Summarize the following text into concise, well-structured study points. Use bullet points for clarity:\n\n${text}`;
    const result = await model.generateContent(prompt);
    const summary = result.response.text();

    const { data, error } = await supabase
      .from('summaries')
      .insert([
        { original_text: text, summary: summary, user_id: userId }
      ])
      .select();

    if (error) {
      console.error('Error saving summary to Supabase:', error);
      return res.status(500).json({ error: 'Failed to save summary.' });
    }

    res.json({ summary: summary, savedSummary: data[0] });

  } catch (error) {
    console.error('Error with Gemini API or Supabase:', error);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

// API endpoint to get a user's history
app.get('/api/history', authMiddleware, async (req, res) => {
  const userId = req.userId; // Get user ID from the middleware

  try {
    const { data, error } = await supabase
      .from('summaries')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching history from Supabase:', error);
      return res.status(500).json({ error: 'Failed to fetch history.' });
    }

    res.json(data);

  } catch (error) {
    console.error('Error fetching history:', error);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

app.listen(port, () => {
  console.log(`Server running on http://localhost:${port}`);
});