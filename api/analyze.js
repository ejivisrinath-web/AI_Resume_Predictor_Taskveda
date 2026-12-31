// AI Resume Predictor - Vercel serverless API
const STOPWORDS = new Set(`a about above after again against all am an and any are aren't as at be because been before being below between both but by can't cannot could couldn't did didn't do does doesn't doing don't down during each few for from further had hadn't has hasn't have haven't having he he'd he'll he's her here here's hers herself him himself his how how's i i'd i'll i'm i've if in into is isn't it it's its itself let's me more most mustn't my myself no nor not of off on once only or other ought our ours ourselves out over own same shan't she she'd she'll she's should shouldn't so some such than that that's the their theirs them themselves then there there's these they they'd they'll they're they've this those through to too under until up very was wasn't we we'd we'll we're we've were weren't what what's when when's where where's which while who who's whom why why's will with won't would wouldn't you you'd you'll you're you've your yours yourself yourselves`.split(/\s+/));

const SKILL_ALIASES = {
  'js': 'javascript', 'ts': 'typescript', 'py': 'python', 'reactjs': 'react', 'react.js': 'react',
  'node': 'node.js', 'nodejs': 'node.js', 'expressjs': 'express', 'express.js': 'express',
  'nextjs': 'next.js', 'next': 'next.js', 'vuejs': 'vue', 'vue.js': 'vue', 'nuxtjs': 'nuxt',
  'angularjs': 'angular', 'postgres': 'postgresql', 'postgre': 'postgresql', 'mongo': 'mongodb',
  'mysql db': 'mysql', 'sql server': 'mssql', 'ms sql': 'mssql', 'golang': 'go',
  'c sharp': 'c#', 'csharp': 'c#', 'dotnet': '.net', '.net core': '.net', 'asp.net core': 'asp.net',
  'aws cloud': 'aws', 'amazon web services': 'aws', 'gcp': 'google cloud', 'google cloud platform': 'google cloud',
  'k8s': 'kubernetes', 'docker container': 'docker', 'ci cd': 'ci/cd', 'cicd': 'ci/cd',
  'ml': 'machine learning', 'ai': 'artificial intelligence', 'nlp': 'natural language processing',
  'dl': 'deep learning', 'cv': 'computer vision', 'rest': 'rest api', 'restful': 'rest api',
  'restful api': 'rest api', 'apis': 'api', 'graphql api': 'graphql', 'html5': 'html', 'css3': 'css',
  'tailwindcss': 'tailwind', 'tailwind css': 'tailwind', 'scss': 'sass', 'git version control': 'git',
  'github actions': 'ci/cd', 'tf': 'terraform', 'powerbi': 'power bi', 'ms excel': 'excel',
  'communication skills': 'communication', 'problem solving skills': 'problem solving',
  'team work': 'teamwork', 'team-work': 'teamwork'
};

const KNOWN_SKILLS = [
  'javascript','typescript','python','java','c++','c#','go','rust','ruby','php','swift','kotlin','scala','r','matlab','sql','nosql','html','css','sass','tailwind',
  'react','angular','vue','next.js','nuxt','svelte','redux','jquery','bootstrap',
  'node.js','express','django','flask','fastapi','spring','spring boot','asp.net','.net','laravel','rails',
  'rest api','graphql','grpc','microservices','api','websocket',
  'mysql','postgresql','mongodb','redis','sqlite','oracle','mssql','firebase','dynamodb','elasticsearch','cassandra',
  'aws','azure','google cloud','docker','kubernetes','terraform','jenkins','ci/cd','linux','nginx','git','github','gitlab','bitbucket',
  'machine learning','deep learning','natural language processing','computer vision','artificial intelligence','data analysis','data science',
  'pandas','numpy','scikit-learn','tensorflow','pytorch','keras','opencv','spark','hadoop','tableau','power bi','excel',
  'agile','scrum','jira','kanban','devops','testing','unit testing','jest','cypress','selenium','playwright',
  'communication','teamwork','leadership','problem solving','critical thinking','time management','project management',
  'figma','ui/ux','responsive design','accessibility','security','oauth','jwt','system design','oop','data structures','algorithms'
];
const SKILL_SET = new Set(KNOWN_SKILLS);

function normalizeText(text) {
  return (text || '').toLowerCase().replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[^a-z0-9+#.\/\s-]/g, ' ').replace(/\s+/g, ' ').trim();
}
function normalizeSkill(s) {
  let t = normalizeText(s).replace(/\s+/g, ' ').trim();
  t = t.replace(/[^a-z0-9+#.\/ ]/g, '').trim();
  if (SKILL_ALIASES[t]) t = SKILL_ALIASES[t];
  if (t === 'node js') t = 'node.js';
  if (t === 'next js') t = 'next.js';
  if (t === 'vue js') t = 'vue';
  if (t === 'react js') t = 'react';
  return t;
}
function escapeRegExp(str) { return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
function containsPhrase(haystack, phrase) {
  const p = normalizeSkill(phrase);
  if (!p) return false;
  const escaped = escapeRegExp(p).replace(/\s+/g, '\\s+');
  const re = new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, 'i');
  return re.test(haystack);
}
function extractSkills(text) {
  const norm = ' ' + normalizeText(text) + ' ';
  const found = new Set();
  for (const skill of KNOWN_SKILLS) { if (containsPhrase(norm, skill)) found.add(normalizeSkill(skill)); }
  const lines = (text || '').split(/\r?\n/);
  for (const line of lines) {
    const m = line.match(/(?:skills?|technologies|tools|stack|proficient in|experience with|knowledge of|familiar with)\s*[:\-]\s*(.+)/i);
    if (m) {
      m[1].split(/[,|\/\u2022;]+/).map(s => s.trim()).filter(s => s.length > 1 && s.length < 40).forEach(s => {
        const n = normalizeSkill(s);
        if (n && n.length > 1 && (SKILL_SET.has(n) || n.split(' ').length <= 3)) { if (/[a-z]/.test(n)) found.add(n); }
      });
    }
  }
  return [...new Set([...found].map(normalizeSkill))].filter(Boolean).sort();
}
function extractKeywords(text) {
  const norm = normalizeText(text);
  const tokens = norm.split(/\s+/).filter(t => t.length > 2 && !STOPWORDS.has(t) && !/^\d+$/.test(t));
  const freq = new Map();
  for (const t of tokens) freq.set(t, (freq.get(t) || 0) + 1);
  return freq;
}
function topKeywords(freq, n = 25) { return [...freq.entries()].sort((a,b) => b[1]-a[1]).slice(0,n).map(([k]) => k); }
function extractExperienceYears(text) {
  const patterns = [/(\d+)\+?\s*(?:years?|yrs?)(?:\s+of)?\s+(?:experience|exp)/ig, /(?:experience|exp)(?:\s+of)?\s*[:\-]?\s*(\d+)\+?\s*(?:years?|yrs?)/ig, /(\d+)\+?\s*(?:years?|yrs?)/ig];
  let max = 0;
  for (const re of patterns) { let m; while ((m = re.exec(text || '')) !== null) { const v = parseInt(m[1], 10); if (v > 0 && v < 50) max = Math.max(max, v); } if (max > 0 && patterns.indexOf(re) < 2) break; }
  return max;
}
function extractEducation(text) {
  const norm = (text || '').toLowerCase();
  const levels = [];
  if (/\b(ph\.?d|doctorate)\b/.test(norm)) levels.push('PhD');
  if (/\b(master|m\.?s\.?|m\.?tech|mba|mca|m\.e\.)\b/.test(norm)) levels.push("Master's");
  if (/\b(bachelor|b\.?s\.?|b\.?tech|b\.e\.?|bca|bsc|b\.sc)\b/.test(norm)) levels.push("Bachelor's");
  if (/\b(associate|diploma)\b/.test(norm)) levels.push('Diploma/Associate');
  if (/\b(high school|secondary)\b/.test(norm)) levels.push('High School');
  return levels;
}
function educationScore(resumeEdu, jdText) {
  const jdEdu = extractEducation(jdText);
  if (jdEdu.length === 0) return { score: 100, note: 'No specific education requirement detected.', required: [], found: resumeEdu };
  const rank = { 'PhD': 4, "Master's": 3, "Bachelor's": 2, 'Diploma/Associate': 1, 'High School': 0 };
  const jdMax = Math.max(...jdEdu.map(e => rank[e] || 0));
  const resMax = resumeEdu.length ? Math.max(...resumeEdu.map(e => rank[e] || 0)) : -1;
  if (resMax >= jdMax) return { score: 100, note: 'Education requirement met.', required: jdEdu, found: resumeEdu };
  if (resMax === jdMax - 1) return { score: 70, note: 'Education is slightly below the stated requirement.', required: jdEdu, found: resumeEdu };
  if (resMax >= 0) return { score: 40, note: 'Education may be below the stated requirement.', required: jdEdu, found: resumeEdu };
  return { score: 50, note: 'Education not clearly mentioned in resume.', required: jdEdu, found: resumeEdu };
}
function analyze(resumeText, jdText) {
  const resumeNorm = normalizeText(resumeText);
  const jdSkills = extractSkills(jdText);
  const resumeSkills = extractSkills(resumeText);
  let effectiveJdSkills = [...jdSkills];
  if (effectiveJdSkills.length < 5) {
    const jdFreq = extractKeywords(jdText);
    const extra = topKeywords(jdFreq, 15).filter(k => !STOPWORDS.has(k) && k.length > 2);
    for (const k of extra) { if (!effectiveJdSkills.includes(k)) effectiveJdSkills.push(k); }
  }
  const resumeSkillSet = new Set(resumeSkills);
  const matchedSkills = []; const missingSkills = [];
  for (const s of effectiveJdSkills) { const ns = normalizeSkill(s); const matched = resumeSkillSet.has(ns) || containsPhrase(' ' + resumeNorm + ' ', ns); if (matched) matchedSkills.push(ns); else missingSkills.push(ns); }
  const uniq = (arr) => [...new Set(arr)];
  const matchedU = uniq(matchedSkills); const missingU = uniq(missingSkills); const jdU = uniq(effectiveJdSkills.map(normalizeSkill));
  const skillScore = jdU.length === 0 ? 60 : (matchedU.length / jdU.length) * 100;
  const jdFreq = extractKeywords(jdText); const resumeFreq = extractKeywords(resumeText); const jdTop = topKeywords(jdFreq, 30);
  let kwMatched = 0; for (const k of jdTop) { if (resumeFreq.has(k)) kwMatched++; }
  const keywordScore = jdTop.length === 0 ? 60 : (kwMatched / jdTop.length) * 100;
  const jdYears = extractExperienceYears(jdText); const resumeYears = extractExperienceYears(resumeText);
  let experienceScore = 75; let experienceNote = 'Experience requirement not explicitly detected.';
  if (jdYears > 0) {
    if (resumeYears >= jdYears) { experienceScore = 100; experienceNote = `Resume shows ${resumeYears}+ years, which meets the ${jdYears}+ years requirement.`; }
    else if (resumeYears > 0) { experienceScore = Math.max(35, Math.round((resumeYears / jdYears) * 100)); experienceNote = `Resume shows ${resumeYears}+ years, below the requested ${jdYears}+ years.`; }
    else { experienceScore = 50; experienceNote = `Job asks for ${jdYears}+ years, but years of experience were not clearly detected in the resume.`; }
  } else if (resumeYears > 0) { experienceScore = 80; experienceNote = `Resume indicates ${resumeYears}+ years of experience.`; }
  const resumeEdu = extractEducation(resumeText); const edu = educationScore(resumeEdu, jdText);
  const overall = Math.round(skillScore * 0.50 + keywordScore * 0.20 + experienceScore * 0.15 + edu.score * 0.10 + (resumeText.trim().length > 200 ? 100 : 40) * 0.05);
  const score = Math.max(0, Math.min(100, overall));
  let prediction, predictionLabel, predictionColor;
  if (score >= 75) { prediction = 'Shortlisted'; predictionLabel = 'Strong Match'; predictionColor = 'green'; }
  else if (score >= 50) { prediction = 'Borderline'; predictionLabel = 'Potential Match'; predictionColor = 'amber'; }
  else { prediction = 'Not Shortlisted'; predictionLabel = 'Low Match'; predictionColor = 'red'; }
  const suggestions = [];
  if (missingU.length > 0) { const topMissing = missingU.slice(0, 6); suggestions.push(`Add or highlight evidence for these missing job-relevant skills: ${topMissing.join(', ')}${missingU.length > 6 ? ', etc.' : ''}. Include concrete projects or bullets that show how you used them.`); }
  if (skillScore < 60) suggestions.push('Mirror the job description language in your resume (where truthful). Use a dedicated "Skills" section that lists the core tools and technologies the role asks for.');
  if (experienceScore < 70 && jdYears > 0) suggestions.push('Make your relevant experience more explicit: include role durations, years of experience, and quantify impact (e.g., "improved X by Y%") to align with the role\'s seniority expectations.');
  if (keywordScore < 55) suggestions.push('Incorporate more role-specific keywords from the job description into your summary and experience bullets so your resume aligns with ATS screening.');
  if (edu.score < 70) suggestions.push('Clearly state your education (degree, field, institution, year) near the top of the resume so it is easy for recruiters and ATS to detect.');
  if (resumeText.trim().length < 300) suggestions.push('Your resume text appears very short. Add more detail about responsibilities, achievements, and technologies used in each role.');
  if (suggestions.length === 0) suggestions.push('Your resume aligns well with this role. Tailor your summary to this specific position and quantify 2-3 key achievements to make your application stand out.');
  const strengths = [];
  if (matchedU.length > 0) strengths.push(`Matched ${matchedU.length} of ${jdU.length} key job skills.`);
  if (experienceScore >= 85) strengths.push('Experience level appears aligned with the role.');
  if (edu.score >= 85) strengths.push('Education requirement appears satisfied.');
  if (keywordScore >= 65) strengths.push('Good keyword overlap with the job description.');
  if (strengths.length === 0) strengths.push('Resume was parsed successfully. Consider tailoring it more closely to this job description.');
  return { score, prediction, predictionLabel, predictionColor, summary: { matchedSkillsCount: matchedU.length, totalJdSkills: jdU.length, missingSkillsCount: missingU.length, keywordMatch: Math.round(keywordScore), experienceMatch: Math.round(experienceScore), educationMatch: Math.round(edu.score) }, matchedSkills: matchedU, missingSkills: missingU, strengths, improvementSuggestion: suggestions[0], suggestions, experience: { resumeYears, jdYears, note: experienceNote }, education: edu, analyzedAt: new Date().toISOString() };
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method === 'GET') return res.status(200).json({ ok: true, name: 'AI Resume Predictor' });
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const resumeText = (body.resumeText || '').toString();
    const jdText = (body.jobDescription || '').toString();
    if (!resumeText.trim() || !jdText.trim()) return res.status(400).json({ error: 'Both resumeText and jobDescription are required.' });
    if (resumeText.trim().length < 30) return res.status(400).json({ error: 'Resume text is too short. Please upload a fuller resume or paste the text.' });
    if (jdText.trim().length < 20) return res.status(400).json({ error: 'Job description is too short. Please provide a more detailed job description.' });
    return res.status(200).json(analyze(resumeText, jdText));
  } catch (e) {
    return res.status(400).json({ error: e.message || 'Invalid request.' });
  }
};
