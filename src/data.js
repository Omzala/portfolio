export const email = 'omzala635@gmail.com';
export const phone = '+91 63513 94635';
export const whatsapp = 'https://wa.me/916351394635';
export const resume = '/OM_ZALA_.pdf';
export const github = 'https://github.com/Omzala';
export const linkedin = 'https://www.linkedin.com/in/om-zala/';

export const filters = ['All', 'Full stack', 'AI & automation', 'Web experiences'];

// `color` tints a project's 3D miniature and its page accents. The three `features` match the miniature's three
// props, in order (see src/three/world/miniatures); re-bake its shading if you add a project.
export const projects = [
  { id: 'anvee', name: 'Anvee Interiors', filter: 'Web experiences', type: 'Rooms with a point of view', icon: 'sofa', color: '#DDA568', role: 'Client project', url: 'https://anveeinterior.com/', description: 'A premium website for a residential and commercial interior design studio, where smooth, interactive motion lets the spaces do the talking.', tags: ['Next.js', 'React', 'GSAP', 'Framer Motion'], features: ['Designed and built for a residential and commercial interior studio', 'Interactive animations and page effects with GSAP and Framer Motion', 'Responsive layouts optimised for every screen size'] },
  { id: 'agentvisit', name: 'AgentVisit', filter: 'AI & automation', type: 'AI-powered field operations', icon: 'map', color: '#8FA3E6', role: 'Sole developer', url: 'https://kagentvisit.vercel.app/', description: 'Less paperwork, more possibilities. An intelligent platform that connects field teams, automates visit reports and keeps every visit on track.', tags: ['React', 'Node.js', 'MongoDB', 'Gemini AI'], features: ['AI-generated field visit reports with the Gemini API', 'Google Calendar scheduling and Google Maps integration', 'Multi-tier access for admins, field agents and accounts'] },
  { id: 'junohub', name: 'Junohub', filter: 'Web experiences', type: 'Space for the next big thing', icon: 'rocket', color: '#5FB8B0', role: 'Lead developer', url: 'https://junohub.co/', description: 'A digital home for emerging businesses. Custom interactions and thoughtful design connect entrepreneurs with workspace, mentorship and resources.', tags: ['React', 'Node.js', 'MongoDB', 'UI animation'], features: ['Platform for workspace, mentorship and resources', 'Custom React animations and interactive effects', 'Full-stack development on the MERN stack'] },
  { id: 'events', name: 'AI Skill Events', filter: 'Web experiences', type: 'Where curious minds connect', icon: 'calendar', color: '#EE9A86', role: 'Sole developer', url: 'https://ai-skill-events.vercel.app/', description: 'A fast, responsive registration and information website for an AI hackathon.', tags: ['React', 'Tailwind CSS'], features: ['Hackathon information and registration site', 'Responsive layouts', 'Optimised for fast page loads'] },
  { id: 'travel', name: 'Travel CRM', filter: 'Full stack', type: 'From first hello to takeoff', icon: 'plane', color: '#6FA8DC', role: 'Sole developer', description: 'A unified workspace for travel teams. Manage leads, organise opportunities and bring real-time booking inventory into one connected workflow.', tags: ['React', 'Node.js', 'MongoDB', 'TBO API'], features: ['Kanban-style lead and opportunity pipelines', 'Ticketing and travel package management', 'TBO API integration for live travel inventory'] },
  { id: 'tasks', name: 'Task Manager + MOM', filter: 'Full stack', type: 'Turn conversations into progress', icon: 'tasks', color: '#E9B44C', role: 'Sole developer', url: 'https://task-manager-mom.vercel.app/', description: 'A shared home for tasks, meetings and the decisions that move teams forward.', tags: ['React', 'Express', 'MongoDB'], features: ['Kanban task tracking and role-based access', 'Meeting scheduling, minutes drafting and approvals', 'Real-time notifications'] },
  { id: 'pms', name: 'Performance Management', filter: 'Full stack', type: 'Growth, with a clearer picture', icon: 'trend', color: '#E0708A', role: 'Team project', url: 'https://github.com/Omzala/PMS-Project', description: 'Employee goals, performance reviews and useful reporting in one role-aware platform.', tags: ['React', 'Node.js', 'MongoDB'], features: ['Four-role access hierarchy', 'Goal-setting cycles and performance reviews', 'Reporting dashboards'] },
  { id: 'academy', name: 'AI Skill Academy', filter: 'Web experiences', type: 'A better place to build skills', icon: 'cap', color: '#A99BE0', role: 'Sole developer', url: 'https://aiskillacademy.vercel.app/', description: 'A responsive, design-forward e-learning experience for a design and frontend course.', tags: ['React', 'Express', 'MongoDB'], features: ['Full-stack e-learning application', 'Design and frontend course delivery', 'Responsive, design-forward interface'] },
  { id: 'wealth', name: 'WealthWise', filter: 'Full stack', type: 'Make sense of your money', icon: 'wallet', color: '#6BBF99', role: 'Primary developer', url: 'https://github.com/Omzala/Wealthwise', description: 'A personal finance tracker that brings income, expenses and spending patterns into focus.', tags: ['Python', 'JavaScript', 'MongoDB'], features: ['Income and expense tracking', 'Interactive charts for spending patterns', 'MongoDB-backed financial records'] },
];

// What gets built, from the bottom up. The 3D stack beside these words has the same four layers in the same order
// (see three/world/miniatures/sets.js), and `color` matches each one.
export const layers = [
  { name: 'The schema', color: '#dd5a4e', text: 'It starts with the data: a MongoDB schema that fits the way the product really works.', tools: ['MongoDB', 'MySQL'] },
  { name: 'The APIs', color: '#efb9aa', text: 'REST APIs on top, with roles that settle who can see and do what.', tools: ['Node.js', 'Express', 'REST'] },
  { name: 'The interface', color: '#f4f2f6', text: 'Then the polished, animated React interface, down to the last pixel.', tools: ['React', 'Next.js', 'Tailwind'] },
  { name: 'The AI', color: '#f0b768', text: 'And where a model can save someone an afternoon, I wire one in.', tools: ['Gemini', 'OpenAI', 'Claude'] },
];

// From the resume (OM_ZALA_.pdf). Keep the two in step. `patch` is the badge drawn beside each (components/Patch.jsx).
export const experience = [
  { patch: 'launch', motto: 'KANAN.CO ✦ FULL STACK ✦', role: 'Junior Full Stack Developer', place: 'Kanan.co, Vadodara', from: 'Aug 2025', to: 'Jul 2026', note: 'Built and maintained MERN apps for internal teams, owning features from MongoDB schema to React UI, and developed agentic tools with the Gemini API for repetitive HR and operations work.' },
  { patch: 'studio', motto: 'KANAN.CO ✦ INTERN 2025 ✦', role: 'Junior Developer Intern', place: 'Kanan.co, Vadodara', from: 'May 2025', to: 'Aug 2025', note: 'Built AI-assisted video and audio modules for an English-learning platform, and used AI tooling to curate a bank of 20,000+ practice questions.' },
  { patch: 'cap', motto: 'MSU POLYTECHNIC ✦ 2025 ✦', role: 'Diploma in Computer Engineering', place: 'MSU Polytechnic, Vadodara', to: 'Jan 2025' },
];

export const toolbelt = [
  { label: 'React', tone: 'peri' }, { label: 'Node.js', tone: 'salt' }, { label: 'MongoDB', tone: 'madder' },
  { label: 'Express', tone: 'ink' }, { label: 'Three.js', tone: 'rose' }, { label: 'Gemini AI', tone: 'salt' },
  { label: 'Tailwind', tone: 'peri' }, { label: 'Python', tone: 'rose' }, { label: 'MySQL', tone: 'ink' },
  { label: 'REST APIs', tone: 'salt' }, { label: 'Git', tone: 'madder' },
];

export const banditLines = [
  "Hey! I'm Bandit, Om's co-pilot.",
  'Wheee! Barrel roll!',
  'Go on, spin a letter. Or drag the whole name round.',
  'Om builds MERN apps with a sprinkle of AI.',
  "Psst… there's an arcade out past the Moon.",
  '10+ projects shipped and counting.',
  'Okay okay, I’m dizzy now.',
  'I only steal bugs. Never cookies.',
  'My mothership, the Trash Panda, is parked just past the arcade.',
];
