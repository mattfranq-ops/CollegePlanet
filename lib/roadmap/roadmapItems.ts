import type { RoadmapItem, RoleRoadmap } from "@/types/progress";

/**
 * The checklist behind each career roadmap (Sprint 3 progress tracker).
 *
 * Items come from the Career Roadmap Planner prototype (prototype/index.html): the role's courses,
 * certifications, milestones and suggested clubs. Required items count toward the progress bar.
 * Optional items (recommended certifications and clubs) are listed under "Optional" in the tracker.
 *
 * Item ids are stable strings such as "course:stat-200" or "cert:pl300". They are what is stored in
 * Firestore, so don't rename an id once students have checked it.
 */

type CertLevel = "required" | "recommended";

interface RoadmapSource {
  /** [course code, course name] */
  courses: [string, string][];
  /** [cert key, name, issuer, required or recommended] */
  certifications: [string, string, string, CertLevel][];
  /** [milestone, rough hours] */
  milestones: [string, number][];
  /** [club, what it offers]; always optional */
  clubs: [string, string][];
}

const SOURCES: Record<string, RoadmapSource> = {
  "data-analyst": {
    courses: [["STAT 200", "Intro to Statistics"], ["IS 330", "Database Systems & SQL"], ["CS 171", "Python for Data Analysis"], ["IS 360", "Data Visualization"], ["STAT 310", "Applied Regression"]],
    certifications: [["pl300", "Power BI Data Analyst (PL-300)", "Microsoft", "required"], ["gda", "Google Data Analytics Certificate", "Coursera", "recommended"], ["tds", "Tableau Desktop Specialist", "Tableau", "recommended"]],
    milestones: [["Portfolio: 2 public dashboards or notebooks", 40], ["Analytics internship", 400]],
    clubs: [["Data Science Club", "Kaggle nights and project teams"], ["Analytics & BI Society", "Case competitions with local employers"], ["Women in Data", "Mentoring and speaker series"]],
  },
  "software-developer": {
    courses: [["CS 150", "Intro to Programming"], ["CS 201", "Data Structures"], ["CS 310", "Algorithms"], ["IS 330", "Database Systems & SQL"], ["CS 350", "Software Engineering"], ["CS 360", "Operating Systems"], ["CS 280", "Web Development"]],
    certifications: [["awscp", "AWS Certified Cloud Practitioner", "Amazon Web Services", "recommended"], ["awsdev", "AWS Certified Developer – Associate", "Amazon Web Services", "recommended"]],
    milestones: [["Software engineering internship", 480], ["2 shipped projects on GitHub", 120]],
    clubs: [["ACM Student Chapter", "Tech talks and interview practice"], ["Hackathon Team", "Build something in 36 hours"], ["Open Source Club", "First pull requests with mentors"]],
  },
  "cybersecurity-analyst": {
    courses: [["CS 150", "Intro to Programming"], ["NET 220", "Computer Networks"], ["SEC 300", "Intro to Information Security"], ["SEC 320", "Linux System Administration"], ["SEC 410", "Ethical Hacking & Pen Testing"]],
    certifications: [["secplus", "CompTIA Security+", "CompTIA", "required"], ["netplus", "CompTIA Network+", "CompTIA", "recommended"], ["cc", "Certified in Cybersecurity (CC)", "ISC2", "recommended"]],
    milestones: [["Home lab write-up (SIEM or firewall)", 40], ["SOC or IT internship", 400]],
    clubs: [["Capture the Flag Team", "Weekly CTF challenges"], ["Cyber Defense Club", "Collegiate Cyber Defense Competition"], ["ISSA Student Chapter", "Networking with local security pros"]],
  },
  "registered-nurse": {
    courses: [["BIO 221", "Anatomy & Physiology I"], ["BIO 222", "Anatomy & Physiology II"], ["BIO 250", "Microbiology"], ["PSY 101", "Intro to Psychology"], ["STAT 200", "Intro to Statistics"], ["NUR 330", "Pharmacology"], ["NUR 400", "Clinical Practicum"]],
    certifications: [["nclex", "NCLEX-RN exam + state license", "NCSBN", "required"], ["bls", "BLS Provider (CPR)", "American Heart Association", "required"]],
    milestones: [["Hospital volunteer or CNA hours", 100]],
    clubs: [["Student Nurses Association", "Conferences and NCLEX prep"], ["Pre-Health Society", "Shadowing and application advice"], ["Campus EMS", "Hands-on patient contact"]],
  },
  "financial-analyst": {
    courses: [["ACC 201", "Financial Accounting"], ["ECON 201", "Microeconomics"], ["FIN 300", "Corporate Finance"], ["FIN 340", "Investments"], ["FIN 360", "Financial Modeling in Excel"], ["STAT 200", "Intro to Statistics"]],
    certifications: [["bmc", "Bloomberg Market Concepts", "Bloomberg", "recommended"], ["cfa1", "CFA Level I exam", "CFA Institute", "recommended"]],
    milestones: [["Summer analyst internship", 400], ["Stock pitch or equity research report", 30]],
    clubs: [["Student Investment Fund", "Manage a real portfolio"], ["Finance Club", "Trek to New York and alumni panels"], ["Economics Society", "Fed Challenge team"]],
  },
  accountant: {
    courses: [["ACC 201", "Financial Accounting"], ["ACC 301", "Intermediate Accounting I"], ["ACC 302", "Intermediate Accounting II"], ["ACC 350", "Accounting Information Systems"], ["ACC 410", "Auditing"], ["ACC 420", "Federal Taxation"]],
    certifications: [["cpa", "CPA exam (4 sections)", "AICPA / state board", "required"]],
    milestones: [["Busy-season audit or tax internship", 400], ["VITA free tax prep volunteer", 40]],
    clubs: [["Beta Alpha Psi", "Honor society with Big Four recruiting"], ["Accounting Society", "Meet the Firms night"], ["VITA Program", "Prepare real tax returns"]],
  },
  "ux-designer": {
    courses: [["DES 210", "Visual Design Fundamentals"], ["HCI 300", "Human-Computer Interaction"], ["PSY 310", "Research Methods"], ["DES 320", "Interaction Design Studio"], ["DES 340", "Prototyping in Figma"]],
    certifications: [["gux", "Google UX Design Certificate", "Coursera", "recommended"]],
    milestones: [["Portfolio with 3 case studies", 120], ["UX internship or client project", 300]],
    clubs: [["UX Design Club", "Portfolio reviews"], ["AIGA Student Group", "Design talks and critique"], ["Hackathon Team", "Design on a dev team"]],
  },
  "mechanical-engineer": {
    courses: [["MATH 230", "Differential Equations"], ["PHYS 201", "Physics I"], ["EGR 110", "CAD & Engineering Graphics"], ["EGR 201", "Statics"], ["EGR 202", "Dynamics"], ["ME 310", "Thermodynamics"], ["ME 320", "Fluid Mechanics"], ["ME 410", "Machine Design"]],
    certifications: [["fe", "FE Mechanical exam (EIT)", "NCEES", "recommended"], ["cswa", "SolidWorks Associate (CSWA)", "Dassault Systèmes", "recommended"]],
    milestones: [["Co-op or engineering internship", 480], ["Design team build season", 150]],
    clubs: [["ASME Student Section", "Industry tours"], ["SAE Baja / Formula", "Build a race car"], ["Engineers Without Borders", "Field projects"]],
  },
  "physical-therapist": {
    courses: [["BIO 221", "Anatomy & Physiology I"], ["BIO 222", "Anatomy & Physiology II"], ["CHEM 101", "General Chemistry I"], ["CHEM 102", "General Chemistry II"], ["PHYS 201", "Physics I"], ["PHYS 202", "Physics II"], ["STAT 200", "Intro to Statistics"], ["PSY 101", "Intro to Psychology"], ["KIN 300", "Exercise Physiology"]],
    certifications: [["gre", "GRE General Test", "ETS", "recommended"], ["npte", "NPTE licensure exam", "FSBPT", "required"]],
    milestones: [["100 PT observation hours", 100], ["PTCAS application", 20]],
    clubs: [["Pre-PT Club", "Application workshops"], ["Adaptive Sports Volunteers", "Work with athletes with disabilities"], ["Pre-Health Society", "Shadowing contacts"]],
  },
  "market-research-analyst": {
    courses: [["STAT 200", "Intro to Statistics"], ["PSY 310", "Research Methods"], ["MKT 300", "Marketing Research"], ["MKT 310", "Consumer Behavior"], ["MKT 380", "Digital Analytics"], ["IS 360", "Data Visualization"]],
    certifications: [["gaiq", "Google Analytics Certification", "Google", "recommended"], ["hubspot", "HubSpot Inbound Marketing", "HubSpot", "recommended"]],
    milestones: [["Run a survey study end to end", 40], ["Marketing or insights internship", 400]],
    clubs: [["American Marketing Association", "Case competitions"], ["Consulting Club", "Pro bono client projects"], ["Psychology Research Lab", "Run real studies"]],
  },
};

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function buildItems(source: RoadmapSource): RoadmapItem[] {
  return [
    ...source.courses.map(([code, name]): RoadmapItem => ({
      id: `course:${slugify(code)}`,
      kind: "course",
      label: `${code}: ${name}`,
      optional: false,
    })),
    ...source.certifications.map(([key, name, issuer, level]): RoadmapItem => ({
      id: `cert:${key}`,
      kind: "certification",
      label: name,
      detail: issuer,
      optional: level !== "required",
    })),
    ...source.milestones.map(([name, hours]): RoadmapItem => ({
      id: `milestone:${slugify(name)}`,
      kind: "milestone",
      label: name,
      detail: `about ${hours} hours`,
      optional: false,
    })),
    ...source.clubs.map(([name, about]): RoadmapItem => ({
      id: `club:${slugify(name)}`,
      kind: "club",
      label: `Join ${name}`,
      detail: about,
      optional: true,
    })),
  ];
}

const ROADMAPS: Record<string, RoleRoadmap> = Object.fromEntries(
  Object.entries(SOURCES).map(([roleId, source]) => {
    const items = buildItems(source);
    return [roleId, { roleId, items, required: items.filter((i) => !i.optional), optional: items.filter((i) => i.optional) }];
  }),
);

/** The roadmap checklist for a career role, or null for a role id that isn't in the catalog. */
export function roadmapFor(roleId: string): RoleRoadmap | null {
  return Object.prototype.hasOwnProperty.call(ROADMAPS, roleId) ? ROADMAPS[roleId] : null;
}

/** Every role id that has a roadmap. Matches the seeded role catalog. */
export function roadmapRoleIds(): string[] {
  return Object.keys(ROADMAPS);
}

/** True when itemId belongs to the role's roadmap. */
export function isRoadmapItem(roleId: string, itemId: unknown): itemId is string {
  return typeof itemId === "string" && Boolean(roadmapFor(roleId)?.items.some((i) => i.id === itemId));
}
