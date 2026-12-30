# AI Resume Predictor

A 3D AI-powered resume shortlisting predictor that compares a resume against a job description and provides actionable hiring insights.

## Features

- **3D interactive UI** built with Three.js for a modern visual experience
- **Resume & JD input**: upload `.pdf`, `.docx`, or `.txt` files, or paste text directly
- **AI-style analysis engine** that evaluates:
  - Suitability score (0-100)
  - Shortlisting prediction (Strong / Potential / Low match)
  - Matched and missing skills
  - Keyword, experience, and education alignment
  - Personalized improvement suggestions
- **Responsive, professional interface** (desktop and mobile)

## Tech Stack

- **Frontend:** HTML, CSS, JavaScript, Three.js
- **Backend:** Node.js (built-in `http` module, no external dependencies)
- **Parsing (client-side):** PDF.js, Mammoth.js (CDN)

## Run Locally

1. Make sure you have [Node.js](https://nodejs.org/) installed.
2. Start the server:

   ```bash
   node server.js
   ```

3. Open [http://localhost:3000](http://localhost:3000) in your browser.

## How It Works

1. Upload/paste your resume.
2. Upload/paste the target job description.
3. Click **Analyze Match**.
4. Review your score, prediction, missing skills, and improvement suggestions.

## Project Structure

```
AI_Resume_Predictor_Taskveda/
├── public/
│   ├── index.html    # App UI
│   ├── styles.css    # Styling
│   └── app.js        # Frontend logic + 3D visualization
├── server.js         # Node server + analysis API
└── README.md
```

## Notes

- PDF/DOCX extraction uses CDN libraries, so an internet connection is recommended for file uploads and 3D/fonts.
- The analysis runs locally on the Node.js server.

---
Built as **AI Resume Predictor**.
