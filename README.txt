Yoseph portfolio - ready for Vercel (free)

1. Go to vercel.com and sign up (free Hobby plan).
2. Easiest: install GitHub Desktop, put this folder in a new GitHub repo, then in Vercel
   click Add New > Project and import that repo.
3. Before you click Deploy, open Environment Variables and add:
   GEMINI_API_KEY = your free key from https://aistudio.google.com/apikey
4. Deploy. Your site will be live at something like yoseph-portfolio.vercel.app
5. Videos: make a "video" folder, put the MP4s in it, and fill in src in the VIDEOS list
   near the bottom of index.html, e.g. src:'video/07.mp4'.

Contact form -> Telegram: add TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID in Vercel Environment Variables.

The AI assistant's rules are in api/chat.js (the SYSTEM text). Edit them any time.
