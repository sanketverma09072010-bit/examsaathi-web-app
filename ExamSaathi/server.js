const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3000;
const DB_PATH = path.join(__dirname, 'data', 'db.json');

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ================= HELPERS =================
function hashPassword(password) {
  return crypto.createHash('sha256').update(password).digest('hex');
}

function generateToken() {
  return crypto.randomBytes(24).toString('hex');
}

function readDB() {
  if (!fs.existsSync(DB_PATH)) {
    const initial = { users: [], sessions: {}, savedNotes: {}, testHistory: [], doubts: [] };
    fs.writeFileSync(DB_PATH, JSON.stringify(initial, null, 2));
    return initial;
  }
  const db = JSON.parse(fs.readFileSync(DB_PATH, 'utf-8'));
  if (!db.sessions) db.sessions = {};
  if (!db.savedNotes) db.savedNotes = {};
  if (!db.testHistory) db.testHistory = [];
  if (!db.doubts) db.doubts = [];
  return db;
}

function writeDB(data) {
  fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2));
}

function sanitizeUser(user) {
  return { name: user.name, email: user.email, exam: user.exam };
}

// ================= AUTH MIDDLEWARE =================
function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
  if (!token) {
    return res.status(401).json({ error: 'Authentication required. Please log in.' });
  }
  const db = readDB();
  const email = db.sessions[token];
  if (!email) {
    return res.status(401).json({ error: 'Session expired or invalid. Please log in again.' });
  }
  const user = db.users.find(u => u.email === email);
  if (!user) {
    return res.status(401).json({ error: 'User not found.' });
  }
  req.user = user;
  req.token = token;
  next();
}

// ================= STATIC EXAM DATA (SERVER-SIDE ONLY) =================
const EXAM_NOTES = [
  {
    id: 'n1',
    exam: 'GATE CSE',
    title: 'Operating Systems: CPU Scheduling & Deadlocks',
    summary: 'Quick revision of FCFS, SJF, Round Robin, Banker’s Algorithm, and Coffman deadlock conditions.',
    readTime: '6 min read',
    content: `
      <h4>1. CPU Scheduling Algorithms</h4>
      <ul>
        <li><strong>FCFS:</strong> Non-preemptive; suffers from the Convoy Effect.</li>
        <li><strong>SJF / SRTF:</strong> Gives minimum average waiting time; may cause starvation.</li>
        <li><strong>Round Robin (RR):</strong> Preemptive with fixed time quantum <em>q</em>; ideal for time-sharing systems.</li>
      </ul>
      <h4>2. Four Necessary Conditions for Deadlock (Coffman)</h4>
      <ul>
        <li>Mutual Exclusion, Hold and Wait, No Preemption, Circular Wait.</li>
        <li><strong>Banker’s Algorithm:</strong> Deadlock avoidance algorithm that checks for a Safe Sequence in O(m × n²) time.</li>
      </ul>
    `
  },
  {
    id: 'n2',
    exam: 'GATE CSE',
    title: 'Algorithms: Master Theorem & Asymptotic Complexity',
    summary: 'Recurrence relations, Time/Space complexities of Sorting, Graphs (BFS/DFS/Dijkstra), and DP.',
    readTime: '7 min read',
    content: `
      <h4>1. Master Theorem for T(n) = aT(n/b) + f(n)</h4>
      <ul>
        <li>Case 1: If f(n) = O(n^(log_b(a) - ε)), then T(n) = Θ(n^(log_b(a))).</li>
        <li>Case 2: If f(n) = Θ(n^(log_b(a)) · log^k(n)), then T(n) = Θ(n^(log_b(a)) · log^(k+1)(n)).</li>
        <li>Case 3: If f(n) = Ω(n^(log_b(a) + ε)) with regularity condition, then T(n) = Θ(f(n)).</li>
      </ul>
      <h4>2. Graph Shortest Path Complexities</h4>
      <ul>
        <li><strong>Dijkstra (Binary Heap):</strong> O((V + E) log V) — non-negative weights only.</li>
        <li><strong>Bellman-Ford:</strong> O(VE) — detects negative weight cycles.</li>
        <li><strong>Floyd-Warshall:</strong> O(V³) — all-pairs shortest path.</li>
      </ul>
    `
  },
  {
    id: 'n3',
    exam: 'SSC CGL',
    title: 'Quantitative Aptitude: Percentage, Profit & Loss Shortcuts',
    summary: 'Fraction-to-percentage table, successive discount formula, and dishonest shopkeeper tricks.',
    readTime: '5 min read',
    content: `
      <h4>1. Must-Know Fraction Values</h4>
      <ul>
        <li>1/6 = 16.66%, 1/7 = 14.28%, 1/8 = 12.5%, 1/9 = 11.11%, 1/11 = 9.09%, 1/12 = 8.33%.</li>
      </ul>
      <h4>2. Key Formulas</h4>
      <ul>
        <li><strong>Successive Change:</strong> Net % = a + b + (ab / 100).</li>
        <li><strong>Profit %:</strong> [(SP − CP) / CP] × 100.</li>
        <li><strong>Marked Price Relation:</strong> CP / MP = (100 − Discount%) / (100 + Profit%).</li>
      </ul>
    `
  },
  {
    id: 'n4',
    exam: 'SSC CGL',
    title: 'Indian Polity: Fundamental Rights & Constitutional Articles',
    summary: 'Articles 12–35, Writ Jurisdiction (Art. 32 & 226), and key Constitutional Amendments.',
    readTime: '6 min read',
    content: `
      <h4>1. Six Fundamental Rights (Part III, Articles 12–35)</h4>
      <ul>
        <li>Right to Equality (Art. 14–18), Right to Freedom (Art. 19–22), Right against Exploitation (Art. 23–24).</li>
        <li>Right to Freedom of Religion (Art. 25–28), Cultural & Educational Rights (Art. 29–30), Constitutional Remedies (Art. 32).</li>
      </ul>
      <h4>2. Five Writs</h4>
      <ul>
        <li>Habeas Corpus, Mandamus, Prohibition, Certiorari, Quo Warranto.</li>
      </ul>
    `
  },
  {
    id: 'n5',
    exam: 'Banking / RBI',
    title: 'Monetary Policy Tools & RBI Functions',
    summary: 'Repo Rate, Reverse Repo, CRR, SLR, SDF, MSF, and Inflation Targeting framework.',
    readTime: '5 min read',
    content: `
      <h4>1. Quantitative Tools of RBI</h4>
      <ul>
        <li><strong>Repo Rate:</strong> Rate at which RBI lends short-term funds to commercial banks against government securities.</li>
        <li><strong>CRR (Cash Reserve Ratio):</strong> % of NDTL banks must keep with RBI in cash (earns no interest).</li>
        <li><strong>SLR (Statutory Liquidity Ratio):</strong> % of NDTL banks maintain with themselves in liquid assets (cash, gold, G-Secs).</li>
      </ul>
      <h4>2. Monetary Policy Committee (MPC)</h4>
      <ul>
        <li>6-member committee (3 RBI + 3 Govt), chaired by RBI Governor; inflation target is 4% (±2%).</li>
      </ul>
    `
  },
  {
    id: 'n6',
    exam: 'Banking / RBI',
    title: 'Data Interpretation & Seating Arrangement Strategy',
    summary: 'Approximation techniques for DI tables/charts and circular/linear puzzle elimination rules.',
    readTime: '4 min read',
    content: `
      <h4>1. Data Interpretation Speed Tips</h4>
      <ul>
        <li>Round numbers to 2 significant digits when options are spaced apart by more than 5%.</li>
        <li>Always scan the table units (in thousands, lakhs, percentages) before computing.</li>
      </ul>
      <h4>2. Seating Arrangement Rules</h4>
      <ul>
        <li>Start with definite clues (e.g., "A sits 2nd to the right of B who faces center").</li>
        <li>Maintain at most 2 parallel case diagrams; eliminate invalid cases immediately.</li>
      </ul>
    `
  },
  {
    id: 'n7',
    exam: 'PSU / ISRO',
    title: 'Computer Networks: TCP/IP, Subnetting & Sliding Window',
    summary: 'CIDR calculation, IPv4 header fields, Go-Back-N vs Selective Repeat, and OSI layers.',
    readTime: '6 min read',
    content: `
      <h4>1. Subnetting Quick Formula</h4>
      <ul>
        <li>Usable hosts per subnet = 2^(32 − CIDR) − 2.</li>
        <li>Class A: /8, Class B: /16, Class C: /24.</li>
      </ul>
      <h4>2. Flow Control Protocols</h4>
      <ul>
        <li><strong>Stop-and-Wait Efficiency:</strong> η = 1 / (1 + 2a), where a = Tp / Tt.</li>
        <li><strong>Go-Back-N:</strong> Sender window = 2^k − 1, Receiver window = 1.</li>
        <li><strong>Selective Repeat:</strong> Sender window = Receiver window = 2^(k−1).</li>
      </ul>
    `
  },
  {
    id: 'n8',
    exam: 'PSU / ISRO',
    title: 'DBMS: Normalization, ACID & Indexing (B+ Trees)',
    summary: '1NF to BCNF decomposition, lossless join check, transaction schedules, and B+ tree order.',
    readTime: '6 min read',
    content: `
      <h4>1. Normal Forms Hierarchy</h4>
      <ul>
        <li><strong>2NF:</strong> No partial dependency of non-prime attributes on candidate key.</li>
        <li><strong>3NF:</strong> For X → Y, either X is superkey OR Y is a prime attribute.</li>
        <li><strong>BCNF:</strong> For every non-trivial FD X → Y, X must be a superkey.</li>
      </ul>
      <h4>2. Indexing</h4>
      <ul>
        <li>B+ Trees store data pointers only at leaf nodes, and leaves are linked for fast range queries.</li>
      </ul>
    `
  }
];

const MOCK_TESTS = {
  'GATE CSE': [
    {
      q: 'What is the worst-case time complexity of inserting an element into a balanced Binary Search Tree (AVL Tree) with n nodes?',
      options: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'],
      answer: 1,
      explanation: 'An AVL tree maintains a height of O(log n), so insertion and rebalancing take O(log n) time in the worst case.'
    },
    {
      q: 'Which scheduling algorithm is guaranteed to give the minimum average waiting time for a given set of processes arriving at t = 0?',
      options: ['FCFS', 'Round Robin', 'Shortest Job First (SJF)', 'Priority Scheduling'],
      answer: 2,
      explanation: 'Shortest Job First (SJF) is provably optimal in minimizing the average waiting time when all processes arrive simultaneously.'
    },
    {
      q: 'In DBMS, a relation is in BCNF if for every non-trivial functional dependency X → Y:',
      options: ['Y is a prime attribute', 'X is a superkey', 'X is a foreign key', 'Y is a superkey'],
      answer: 1,
      explanation: 'Boyce-Codd Normal Form (BCNF) strictly requires the determinant X of every non-trivial FD X → Y to be a superkey.'
    },
    {
      q: 'How many usable host IP addresses are available in a /26 IPv4 subnet?',
      options: ['64', '62', '30', '126'],
      answer: 1,
      explanation: 'A /26 subnet leaves 32 − 26 = 6 host bits. Usable hosts = 2^6 − 2 = 64 − 2 = 62.'
    },
    {
      q: 'Which data structure is primarily used to implement Breadth-First Search (BFS) on a graph?',
      options: ['Stack', 'Queue', 'Priority Queue', 'Disjoint Set'],
      answer: 1,
      explanation: 'BFS explores vertices level by level using a FIFO Queue.'
    }
  ],
  'SSC CGL': [
    {
      q: 'If the price of a commodity increases by 25%, by what percentage must a family reduce its consumption to keep expenditure unchanged?',
      options: ['20%', '25%', '16.67%', '15%'],
      answer: 0,
      explanation: 'Reduction % = [25 / (100 + 25)] × 100 = (25 / 125) × 100 = 20%.'
    },
    {
      q: 'Which Article of the Indian Constitution is referred to by Dr. B.R. Ambedkar as the "Heart and Soul of the Constitution"?',
      options: ['Article 14', 'Article 19', 'Article 21', 'Article 32'],
      answer: 3,
      explanation: 'Article 32 provides the Right to Constitutional Remedies, enabling citizens to approach the Supreme Court directly.'
    },
    {
      q: 'A train 150 m long passes a pole in 15 seconds. What is the speed of the train in km/hr?',
      options: ['30 km/hr', '36 km/hr', '45 km/hr', '54 km/hr'],
      answer: 1,
      explanation: 'Speed = 150 / 15 = 10 m/s. In km/hr: 10 × (18 / 5) = 36 km/hr.'
    },
    {
      q: 'Choose the correct synonym of the word "EPHEMERAL":',
      options: ['Permanent', 'Short-lived', 'Abundant', 'Dangerous'],
      answer: 1,
      explanation: 'Ephemeral means lasting for a very short time (short-lived / transient).'
    },
    {
      q: 'Who was the founder of the Maurya Empire in ancient India?',
      options: ['Ashoka', 'Bindusara', 'Chandragupta Maurya', 'Samudragupta'],
      answer: 2,
      explanation: 'Chandragupta Maurya founded the Maurya Empire in 322 BCE with the guidance of Chanakya.'
    }
  ],
  'Banking / RBI': [
    {
      q: 'Which rate is used by the RBI to lend short-term funds to commercial banks against government securities?',
      options: ['Reverse Repo Rate', 'Repo Rate', 'Bank Rate', 'CRR'],
      answer: 1,
      explanation: 'Repo Rate (Repurchase Rate) is the interest rate at which the RBI lends short-term liquidity to commercial banks.'
    },
    {
      q: 'What is the full form of "NDTL" commonly used in banking regulations?',
      options: [
        'Net Demand and Time Liabilities',
        'National Deposit and Trust Limit',
        'Net Debt and Total Liquidity',
        'National Demand Transfer Ledger'
      ],
      answer: 0,
      explanation: 'NDTL stands for Net Demand and Time Liabilities, which is the base on which CRR and SLR are calculated.'
    },
    {
      q: 'Find the missing number in the series: 5, 11, 23, 47, ?',
      options: ['94', '95', '96', '91'],
      answer: 1,
      explanation: 'Pattern: (previous × 2) + 1. So (47 × 2) + 1 = 95.'
    },
    {
      q: 'The Monetary Policy Committee (MPC) of India consists of how many members?',
      options: ['4', '5', '6', '8'],
      answer: 2,
      explanation: 'The MPC has 6 members: 3 officials from the RBI (including the Governor) and 3 external members appointed by the Government.'
    },
    {
      q: 'If ₹10,000 is invested at 10% per annum compounded annually, what will be the amount after 2 years?',
      options: ['₹12,000', '₹12,100', '₹12,200', '₹11,500'],
      answer: 1,
      explanation: 'A = P(1 + r/100)^n = 10000 × (1.1)^2 = 10000 × 1.21 = ₹12,100.'
    }
  ],
  'PSU / ISRO': [
    {
      q: 'Which layer of the OSI model is responsible for end-to-end reliable delivery and flow control?',
      options: ['Network Layer', 'Data Link Layer', 'Transport Layer', 'Session Layer'],
      answer: 2,
      explanation: 'The Transport Layer (Layer 4, e.g., TCP) provides process-to-process reliable delivery, error recovery, and flow control.'
    },
    {
      q: 'In C programming, what is the output of: printf("%d", 5 / 2);',
      options: ['2.5', '2', '3', 'Compilation Error'],
      answer: 1,
      explanation: 'Both 5 and 2 are integers, so integer division truncates the fractional part and prints 2.'
    },
    {
      q: 'Which page replacement algorithm suffers from Belady’s Anomaly?',
      options: ['LRU', 'Optimal', 'FIFO', 'LFU'],
      answer: 2,
      explanation: 'FIFO (First-In, First-Out) can experience more page faults when the number of allocated frames increases (Belady’s Anomaly).'
    },
    {
      q: 'The minimum number of NAND gates required to implement an XOR gate is:',
      options: ['2', '3', '4', '5'],
      answer: 2,
      explanation: 'An XOR gate can be constructed using a minimum of 4 two-input NAND gates.'
    },
    {
      q: 'Which of the following is NOT an ACID property of database transactions?',
      options: ['Atomicity', 'Consistency', 'Availability', 'Durability'],
      answer: 2,
      explanation: 'ACID stands for Atomicity, Consistency, Isolation, and Durability. Availability is part of the CAP theorem.'
    }
  ]
};

// ================= 1. AUTH ROUTES (TOKEN-BASED) =================
app.post('/api/auth/signup', (req, res) => {
  const { name, email, exam, password } = req.body;
  if (!name || !email || !exam || !password) {
    return res.status(400).json({ error: 'All fields are required.' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  }
  const cleanEmail = email.trim().toLowerCase();
  const db = readDB();
  if (db.users.some(u => u.email === cleanEmail)) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }
  const newUser = {
    name: name.trim(),
    email: cleanEmail,
    exam,
    passwordHash: hashPassword(password)
  };
  const token = generateToken();
  db.users.push(newUser);
  db.sessions[token] = newUser.email;
  writeDB(db);
  res.status(201).json({ token, user: sanitizeUser(newUser) });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;
  const cleanEmail = (email || '').trim().toLowerCase();
  const db = readDB();
  const user = db.users.find(u => u.email === cleanEmail && u.passwordHash === hashPassword(password || ''));
  if (!user) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }
  const token = generateToken();
  db.sessions[token] = user.email;
  writeDB(db);
  res.json({ token, user: sanitizeUser(user) });
});

app.post('/api/auth/demo', (req, res) => {
  const db = readDB();
  const demoEmail = 'demo@examsaathi.in';
  let user = db.users.find(u => u.email === demoEmail);
  if (!user) {
    user = {
      name: 'Demo Aspirant',
      email: demoEmail,
      exam: 'GATE CSE',
      passwordHash: hashPassword('demo123')
    };
    db.users.push(user);
  }
  const token = generateToken();
  db.sessions[token] = user.email;
  writeDB(db);
  res.json({ token, user: sanitizeUser(user) });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({ user: sanitizeUser(req.user) });
});

app.post('/api/auth/logout', requireAuth, (req, res) => {
  const db = readDB();
  delete db.sessions[req.token];
  writeDB(db);
  res.json({ message: 'Logged out successfully.' });
});

// ================= 2. DASHBOARD AGGREGATION ROUTE =================
app.get('/api/dashboard', requireAuth, (req, res) => {
  const db = readDB();
  const email = req.user.email;
  const history = db.testHistory.filter(h => h.userEmail === email);
  const savedCount = (db.savedNotes[email] || []).length;
  const doubtsCount = db.doubts.filter(d => d.authorEmail === email).length;
  const avgScore = history.length
    ? Math.round(history.reduce((sum, h) => sum + h.percent, 0) / history.length)
    : 0;

  res.json({
    stats: {
      testsTaken: history.length,
      averageScore: avgScore,
      savedNotes: savedCount,
      doubtsPosted: doubtsCount
    },
    recentHistory: history.slice().reverse().slice(0, 6)
  });
});

// ================= 3. NOTES ROUTES (SERVER-SIDE FILTER & SEARCH) =================
app.get('/api/notes', requireAuth, (req, res) => {
  const db = readDB();
  const savedIds = db.savedNotes[req.user.email] || [];
  const exam = req.query.exam || 'ALL';
  const q = (req.query.q || '').trim().toLowerCase();
  const savedOnly = req.query.savedOnly === 'true';

  const notes = EXAM_NOTES.filter(note => {
    const matchExam = exam === 'ALL' || note.exam === exam;
    const matchQuery = !q || note.title.toLowerCase().includes(q) || note.summary.toLowerCase().includes(q);
    const matchSaved = !savedOnly || savedIds.includes(note.id);
    return matchExam && matchQuery && matchSaved;
  }).map(note => ({
    ...note,
    isSaved: savedIds.includes(note.id)
  }));

  res.json({ notes });
});

app.post('/api/notes/:id/bookmark', requireAuth, (req, res) => {
  const noteId = req.params.id;
  if (!EXAM_NOTES.some(n => n.id === noteId)) {
    return res.status(404).json({ error: 'Note not found.' });
  }
  const db = readDB();
  const list = db.savedNotes[req.user.email] || [];
  const idx = list.indexOf(noteId);
  const saved = idx === -1;
  if (saved) list.push(noteId);
  else list.splice(idx, 1);
  db.savedNotes[req.user.email] = list;
  writeDB(db);
  res.json({ noteId, saved, savedCount: list.length });
});

// ================= 4. MOCK TEST ROUTES (SERVER-SIDE GRADING) =================
app.get('/api/mock-tests', requireAuth, (req, res) => {
  const exams = Object.keys(MOCK_TESTS).map(exam => ({
    exam,
    questionCount: MOCK_TESTS[exam].length,
    durationSeconds: 300
  }));
  res.json({ exams });
});

app.get('/api/mock-tests/:exam', requireAuth, (req, res) => {
  const exam = decodeURIComponent(req.params.exam);
  const test = MOCK_TESTS[exam];
  if (!test) return res.status(404).json({ error: 'Mock test not found.' });

  // Strip correct answers and explanations before sending to client
  const sanitizedQuestions = test.map((item, index) => ({
    index,
    q: item.q,
    options: item.options
  }));
  res.json({ exam, durationSeconds: 300, questions: sanitizedQuestions });
});

app.post('/api/mock-tests/:exam/submit', requireAuth, (req, res) => {
  const exam = decodeURIComponent(req.params.exam);
  const test = MOCK_TESTS[exam];
  if (!test) return res.status(404).json({ error: 'Mock test not found.' });

  const userAnswers = Array.isArray(req.body.answers) ? req.body.answers : [];
  let correct = 0;

  const review = test.map((q, idx) => {
    const userAns = userAnswers[idx] !== undefined ? userAnswers[idx] : null;
    const isCorrect = userAns === q.answer;
    if (isCorrect) correct++;
    return {
      q: q.q,
      options: q.options,
      userAnswer: userAns,
      correctAnswer: q.answer,
      isCorrect,
      explanation: q.explanation
    };
  });

  const total = test.length;
  const percent = Math.round((correct / total) * 100);

  const db = readDB();
  const entry = {
    id: 't_' + Date.now(),
    userEmail: req.user.email,
    exam,
    score: correct,
    total,
    percent,
    date: new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
  };
  db.testHistory.push(entry);
  writeDB(db);

  res.status(201).json({ score: correct, total, percent, review, entry });
});

// ================= 5. DOUBTS FORUM ROUTES (PER-USER UPVOTES & AUTH) =================
app.get('/api/doubts', requireAuth, (req, res) => {
  const db = readDB();
  const exam = req.query.exam || 'ALL';
  const q = (req.query.q || '').trim().toLowerCase();

  const doubts = db.doubts
    .filter(d => {
      const matchExam = exam === 'ALL' || d.exam === exam;
      const matchQuery = !q || d.title.toLowerCase().includes(q) || d.body.toLowerCase().includes(q);
      return matchExam && matchQuery;
    })
    .map(d => ({
      ...d,
      hasUpvoted: Array.isArray(d.upvotedBy) && d.upvotedBy.includes(req.user.email),
      isOwner: d.authorEmail === req.user.email
    }));

  res.json({ doubts });
});

app.post('/api/doubts', requireAuth, (req, res) => {
  const { exam, title, body } = req.body;
  if (!exam || !title || !body) {
    return res.status(400).json({ error: 'Exam, title, and description are required.' });
  }
  const db = readDB();
  const newDoubt = {
    id: 'd_' + Date.now(),
    authorEmail: req.user.email,
    authorName: req.user.name,
    exam,
    title: title.trim(),
    body: body.trim(),
    createdAt: 'Just now',
    upvotes: 0,
    upvotedBy: [],
    resolved: false,
    replies: []
  };
  db.doubts.unshift(newDoubt);
  writeDB(db);
  res.status(201).json({ doubt: newDoubt });
});

app.post('/api/doubts/:id/upvote', requireAuth, (req, res) => {
  const db = readDB();
  const doubt = db.doubts.find(d => d.id === req.params.id);
  if (!doubt) return res.status(404).json({ error: 'Doubt not found.' });
  if (!Array.isArray(doubt.upvotedBy)) doubt.upvotedBy = [];

  const idx = doubt.upvotedBy.indexOf(req.user.email);
  if (idx >= 0) {
    doubt.upvotedBy.splice(idx, 1);
    doubt.upvotes = Math.max(0, doubt.upvotes - 1);
  } else {
    doubt.upvotedBy.push(req.user.email);
    doubt.upvotes += 1;
  }
  writeDB(db);
  res.json({ upvotes: doubt.upvotes, hasUpvoted: idx === -1 });
});

app.post('/api/doubts/:id/resolve', requireAuth, (req, res) => {
  const db = readDB();
  const doubt = db.doubts.find(d => d.id === req.params.id);
  if (!doubt) return res.status(404).json({ error: 'Doubt not found.' });
  if (doubt.authorEmail !== req.user.email) {
    return res.status(403).json({ error: 'Only the author can toggle resolved status.' });
  }
  doubt.resolved = !doubt.resolved;
  writeDB(db);
  res.json({ resolved: doubt.resolved });
});

app.post('/api/doubts/:id/reply', requireAuth, (req, res) => {
  const { text } = req.body;
  if (!text || !text.trim()) return res.status(400).json({ error: 'Reply text is required.' });
  const db = readDB();
  const doubt = db.doubts.find(d => d.id === req.params.id);
  if (!doubt) return res.status(404).json({ error: 'Doubt not found.' });
  doubt.replies.push({
    authorName: req.user.name,
    text: text.trim(),
    time: 'Just now'
  });
  writeDB(db);
  res.status(201).json({ replies: doubt.replies });
});

app.delete('/api/doubts/:id', requireAuth, (req, res) => {
  const db = readDB();
  const idx = db.doubts.findIndex(d => d.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Doubt not found.' });
  if (db.doubts[idx].authorEmail !== req.user.email) {
    return res.status(403).json({ error: 'Only the author can delete this doubt.' });
  }
  db.doubts.splice(idx, 1);
  writeDB(db);
  res.json({ deleted: true });
});

// ================= START SERVER =================
app.listen(PORT, () => {
  console.log(`ExamSaathi server running at http://localhost:${PORT}`);
});
